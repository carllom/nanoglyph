import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  loadProject,
  loadProjectMetadata,
  listSavedProjects,
  migrateLegacyAutosave,
  saveLastOpenedProjectId,
  saveProject,
  saveProjectMetadata,
  deleteProjectMetadata,
  updateProjectMetadata,
  type ProjectMetadata,
} from '../autosave'
import * as db from '../db'
import { saveRecord } from '../db'
import type { ProjectState } from '@/lib/projectFile'

function sampleMetadata(overrides: Partial<ProjectMetadata> = {}): ProjectMetadata {
  return {
    lastUpdatedAt: 1000,
    sourceFileName: null,
    dirty: true,
    ...overrides,
  }
}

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

    it('lists every saved project with its Grid, glyph count, and (default) metadata', async () => {
      await saveProject('project-1', sampleState({ name: 'First' }))
      await saveProject('project-2', sampleState({ name: 'Second', characterSet: [32, 33] }))

      const summaries = await listSavedProjects()

      expect(summaries).toHaveLength(2)
      expect(summaries).toEqual(
        expect.arrayContaining([
          {
            id: 'project-1',
            name: 'First',
            grid: { width: 8, height: 8 },
            glyphCount: 3,
            lastUpdatedAt: null,
            sourceFileName: null,
            dirty: true,
          },
          {
            id: 'project-2',
            name: 'Second',
            grid: { width: 8, height: 8 },
            glyphCount: 2,
            lastUpdatedAt: null,
            sourceFileName: null,
            dirty: true,
          },
        ]),
      )
    })

    it('combines a project with its saved sidecar metadata', async () => {
      await saveProject('project-1', sampleState({ name: 'First' }))
      await saveProjectMetadata(
        'project-1',
        sampleMetadata({
          lastUpdatedAt: 500,
          sourceFileName: 'first.nanoglyph.json',
          dirty: false,
        }),
      )

      const summaries = await listSavedProjects()

      expect(summaries).toEqual([
        expect.objectContaining({
          id: 'project-1',
          lastUpdatedAt: 500,
          sourceFileName: 'first.nanoglyph.json',
          dirty: false,
        }),
      ])
    })

    it('sorts most-recently-updated first, with never-updated projects last', async () => {
      await saveProject('project-1', sampleState({ name: 'Older' }))
      await saveProjectMetadata('project-1', sampleMetadata({ lastUpdatedAt: 100 }))
      await saveProject('project-2', sampleState({ name: 'Newer' }))
      await saveProjectMetadata('project-2', sampleMetadata({ lastUpdatedAt: 500 }))
      await saveProject('project-3', sampleState({ name: 'NeverUpdated' }))

      const summaries = await listSavedProjects()

      expect(summaries.map((s) => s.name)).toEqual(['Newer', 'Older', 'NeverUpdated'])
    })

    it('skips a record that fails to decode rather than failing the whole list', async () => {
      await saveProject('project-1', sampleState({ name: 'Good' }))
      await saveRecord('project-2', { garbage: true })

      const summaries = await listSavedProjects()

      expect(summaries).toEqual([
        {
          id: 'project-1',
          name: 'Good',
          grid: { width: 8, height: 8 },
          glyphCount: 3,
          lastUpdatedAt: null,
          sourceFileName: null,
          dirty: true,
        },
      ])
    })

    it('never lists the reserved "last opened" pointer, an unmigrated legacy autosave, or a project\'s own metadata record as a project', async () => {
      await saveProject('project-1', sampleState({ name: 'Real Project' }))
      await saveProjectMetadata(
        'project-1',
        sampleMetadata({ lastUpdatedAt: 250, sourceFileName: 'real.nanoglyph.json', dirty: false }),
      )
      await saveLastOpenedProjectId('project-1')
      await saveRecord('current', {
        schemaVersion: 1,
        name: 'Legacy Font',
        characterSet: [65],
        grid: { width: 8, height: 8 },
        glyphs: { '65': [1, 2, 3, 4, 5, 6, 7, 8] },
      })

      const summaries = await listSavedProjects()

      expect(summaries).toEqual([
        {
          id: 'project-1',
          name: 'Real Project',
          grid: { width: 8, height: 8 },
          glyphCount: 3,
          lastUpdatedAt: 250,
          sourceFileName: 'real.nanoglyph.json',
          dirty: false,
        },
      ])
    })
  })

  describe('project metadata', () => {
    it('returns null when nothing is saved under an id', async () => {
      expect(await loadProjectMetadata('project-1')).toBeNull()
    })

    it('round-trips saved metadata', async () => {
      await saveProjectMetadata('project-1', sampleMetadata({ sourceFileName: 'my-font.json' }))

      expect(await loadProjectMetadata('project-1')).toEqual(
        sampleMetadata({ sourceFileName: 'my-font.json' }),
      )
    })

    it('returns null instead of throwing if the stored record does not look like metadata', async () => {
      await saveRecord('__meta:project:project-1__', { garbage: true })

      expect(await loadProjectMetadata('project-1')).toBeNull()
    })

    it("deleteProjectMetadata removes only that project's metadata", async () => {
      await saveProjectMetadata('project-1', sampleMetadata())
      await saveProjectMetadata('project-2', sampleMetadata({ lastUpdatedAt: 999 }))

      await deleteProjectMetadata('project-1')

      expect(await loadProjectMetadata('project-1')).toBeNull()
      expect(await loadProjectMetadata('project-2')).toEqual(sampleMetadata({ lastUpdatedAt: 999 }))
    })

    describe('updateProjectMetadata', () => {
      it('merges a patch onto existing metadata, leaving other fields untouched', async () => {
        await saveProjectMetadata(
          'project-1',
          sampleMetadata({ lastUpdatedAt: 100, sourceFileName: 'old.json', dirty: true }),
        )

        await updateProjectMetadata('project-1', { lastUpdatedAt: 200 })

        expect(await loadProjectMetadata('project-1')).toEqual(
          sampleMetadata({ lastUpdatedAt: 200, sourceFileName: 'old.json', dirty: true }),
        )
      })

      it('starts from sensible defaults when no metadata exists yet', async () => {
        await updateProjectMetadata('project-1', { sourceFileName: 'fresh.json', dirty: false })

        expect(await loadProjectMetadata('project-1')).toEqual({
          lastUpdatedAt: null,
          sourceFileName: 'fresh.json',
          dirty: false,
        })
      })

      it("serializes overlapping calls for the same id, so a slower one cannot clobber a faster one's patch with a stale read", async () => {
        await saveProjectMetadata(
          'project-1',
          sampleMetadata({ sourceFileName: null, dirty: true }),
        )
        const metadataKey = '__meta:project:project-1__'
        const realLoadRecord = db.loadRecord
        // Only the *first* read of this project's metadata is delayed — the
        // second must be able to run (and finish its write) well within
        // that window, so this actually exercises "a slower call's stale
        // read landing after a faster call's write" rather than delaying
        // both calls equally (which wouldn't reliably provoke the race).
        let metadataReadCount = 0
        const loadSpy = vi
          .spyOn(db, 'loadRecord')
          .mockImplementation(async (key: string): Promise<unknown> => {
            if (key === metadataKey) {
              metadataReadCount += 1
              if (metadataReadCount === 1) await new Promise((resolve) => setTimeout(resolve, 20))
            }
            return realLoadRecord(key)
          })

        // Simulates a debounced autosave write (no sourceFileName in its
        // patch) racing an explicit export's write (sets sourceFileName) for
        // the same project. Without serialization, the delayed first call's
        // stale read could still win the write and wipe out the export's
        // sourceFileName.
        const autosaveStyleWrite = updateProjectMetadata('project-1', { dirty: true })
        const exportStyleWrite = updateProjectMetadata('project-1', {
          sourceFileName: 'exported.nanoglyph.json',
          dirty: false,
        })
        await Promise.all([autosaveStyleWrite, exportStyleWrite])
        loadSpy.mockRestore()

        expect(await loadProjectMetadata('project-1')).toEqual(
          sampleMetadata({ sourceFileName: 'exported.nanoglyph.json', dirty: false }),
        )
      })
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
