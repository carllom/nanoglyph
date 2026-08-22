import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  loadProject,
  listSavedProjects,
  migrateLegacyAutosave,
  saveLastOpenedProjectId,
  saveProject,
} from '../autosave'
import * as db from '../db'
import { saveRecord } from '../db'
import type { ProjectState } from '@/lib/projectFile'

function sampleState(overrides: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'My Font',
    grid: { width: 8, height: 8 },
    characterSet: [32, 33, 65],
    glyphSet: new Map([
      [32, [0, 0, 0, 0, 0, 0, 0, 0]],
      [33, [0b10000000, 0, 0, 0, 0, 0, 0, 0]],
      [65, [24, 36, 66, 126, 66, 66, 66, 0]],
    ]),
    ...overrides,
  }
}

describe('autosave (IndexedDB persistence)', () => {
  beforeEach(async () => {
    // Each test gets a clean slate: overwrite with "nothing saved" rather
    // than relying on IndexedDB database teardown between test files.
    indexedDB = new IDBFactory()
  })

  describe('saveProject / loadProject', () => {
    it('returns null when nothing is saved under an id', async () => {
      const loaded = await loadProject('project-1')

      expect(loaded).toBeNull()
    })

    it('round-trips a saved Project State through real IndexedDB read/write', async () => {
      const state = sampleState()

      await saveProject('project-1', state)
      const loaded = await loadProject('project-1')

      expect(loaded).not.toBeNull()
      expect(loaded!.name).toBe(state.name)
      expect(loaded!.grid).toEqual(state.grid)
      expect(loaded!.characterSet).toEqual(state.characterSet)
      expect(loaded!.glyphSet).toEqual(state.glyphSet)
    })

    it('saving under the same id again overwrites that project, not others', async () => {
      await saveProject('project-1', sampleState())
      await saveProject('project-2', sampleState({ name: 'Other Font' }))
      await saveProject('project-1', sampleState({ name: 'Updated Font' }))

      expect((await loadProject('project-1'))!.name).toBe('Updated Font')
      expect((await loadProject('project-2'))!.name).toBe('Other Font')
    })

    it('returns null instead of throwing if the stored record is not a valid Project File', async () => {
      await saveRecord('project-1', { garbage: true })

      const loaded = await loadProject('project-1')

      expect(loaded).toBeNull()
    })
  })

  describe('listSavedProjects', () => {
    it('returns an empty list when nothing is saved', async () => {
      expect(await listSavedProjects()).toEqual([])
    })

    it('lists every saved project by id and name', async () => {
      await saveProject('project-1', sampleState({ name: 'First' }))
      await saveProject('project-2', sampleState({ name: 'Second' }))

      const summaries = await listSavedProjects()

      expect(summaries).toHaveLength(2)
      expect(summaries).toEqual(
        expect.arrayContaining([
          { id: 'project-1', name: 'First' },
          { id: 'project-2', name: 'Second' },
        ]),
      )
    })

    it('skips a record that fails to decode rather than failing the whole list', async () => {
      await saveProject('project-1', sampleState({ name: 'Good' }))
      await saveRecord('project-2', { garbage: true })

      const summaries = await listSavedProjects()

      expect(summaries).toEqual([{ id: 'project-1', name: 'Good' }])
    })

    it('never lists the reserved "last opened" pointer or an unmigrated legacy autosave as a project', async () => {
      await saveProject('project-1', sampleState({ name: 'Real Project' }))
      await saveLastOpenedProjectId('project-1')
      await saveRecord('current', {
        schemaVersion: 1,
        name: 'Legacy Font',
        characterSet: [65],
        grid: { width: 8, height: 8 },
        glyphs: { '65': [1, 2, 3, 4, 5, 6, 7, 8] },
      })

      const summaries = await listSavedProjects()

      expect(summaries).toEqual([{ id: 'project-1', name: 'Real Project' }])
    })
  })

  describe('migrateLegacyAutosave', () => {
    it('returns null when there is no legacy autosave', async () => {
      expect(await migrateLegacyAutosave()).toBeNull()
    })

    it('adopts a legacy single-slot autosave as a new independently-keyed project', async () => {
      await saveRecord('current', {
        schemaVersion: 1,
        name: 'Legacy Font',
        characterSet: [65],
        grid: { width: 8, height: 8 },
        glyphs: { '65': [1, 2, 3, 4, 5, 6, 7, 8] },
      })

      const migrated = await migrateLegacyAutosave()

      expect(migrated).not.toBeNull()
      expect(migrated!.state.name).toBe('Legacy Font')
      expect(migrated!.id).toEqual(expect.any(String))
      expect(await loadProject(migrated!.id)).toEqual(migrated!.state)
    })

    it('removes the legacy record so migration only happens once', async () => {
      await saveRecord('current', {
        schemaVersion: 1,
        name: 'Legacy Font',
        characterSet: [65],
        grid: { width: 8, height: 8 },
        glyphs: { '65': [1, 2, 3, 4, 5, 6, 7, 8] },
      })

      await migrateLegacyAutosave()
      const second = await migrateLegacyAutosave()

      expect(second).toBeNull()
    })

    it('cleans up an undecodable legacy record without migrating it', async () => {
      await saveRecord('current', { garbage: true })

      const migrated = await migrateLegacyAutosave()

      expect(migrated).toBeNull()
      expect(await migrateLegacyAutosave()).toBeNull()
      expect(await listSavedProjects()).toEqual([])
    })

    it('keeps the legacy record intact if writing the new project fails, so a retry is still possible', async () => {
      await saveRecord('current', {
        schemaVersion: 1,
        name: 'Legacy Font',
        characterSet: [65],
        grid: { width: 8, height: 8 },
        glyphs: { '65': [1, 2, 3, 4, 5, 6, 7, 8] },
      })
      const saveSpy = vi
        .spyOn(db, 'saveRecord')
        .mockImplementation((key: string, value: unknown) => {
          if (key !== 'current') return Promise.reject(new Error('quota exceeded'))
          return saveRecord(key, value)
        })

      await expect(migrateLegacyAutosave()).rejects.toThrow('quota exceeded')
      saveSpy.mockRestore()

      // The legacy record is still there for a later retry, and nothing was
      // half-migrated into the new scheme.
      expect(await listSavedProjects()).toEqual([])
      const retried = await migrateLegacyAutosave()
      expect(retried!.state.name).toBe('Legacy Font')
    })
  })
})
