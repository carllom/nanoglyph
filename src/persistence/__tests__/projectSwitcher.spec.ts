import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { createAndOpenProject, importAndOpenProject, switchToProject } from '../projectSwitcher'
import { listSavedProjects, loadProject } from '../autosave'
import * as autosaveModule from '../autosave'
import { useFontProjectStore } from '@/stores/fontProject'
import type { ProjectState } from '@/lib/projectFile'

function sampleState(overrides: Partial<ProjectState> = {}): ProjectState {
  return {
    name: 'Imported Font',
    grid: { width: 8, height: 8 },
    characterSet: [65],
    glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    ...overrides,
  }
}

describe('projectSwitcher', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  describe('createAndOpenProject', () => {
    it('saves the currently open project before creating and opening a new one', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = fontProject.currentProjectId!
      fontProject.paintPixel(0, 0)

      const ok = await createAndOpenProject('Second', { width: 8, height: 8 })

      expect(ok).toBe(true)
      expect(fontProject.name).toBe('Second')
      expect(fontProject.currentProjectId).not.toBe(firstId)

      const savedFirst = await loadProject(firstId)
      expect(savedFirst!.glyphSet.get(fontProject.characterSet[0]!)).not.toEqual([
        0, 0, 0, 0, 0, 0, 0, 0,
      ])
    })

    it('adds to the saved list rather than replacing the previous project', async () => {
      await createAndOpenProject('First', { width: 8, height: 8 })
      await createAndOpenProject('Second', { width: 8, height: 8 })

      const names = (await listSavedProjects()).map((p) => p.name).sort()
      expect(names).toEqual(['First', 'Second'])
    })

    it('returns false and makes no changes for an invalid name, without disturbing the open project', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('Valid', { width: 8, height: 8 })
      const id = fontProject.currentProjectId

      const ok = await createAndOpenProject('', { width: 8, height: 8 })

      expect(ok).toBe(false)
      expect(fontProject.currentProjectId).toBe(id)
      expect(fontProject.name).toBe('Valid')
    })
  })

  describe('switchToProject', () => {
    it('flushes the current project, then opens the target with its own independent state', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = fontProject.currentProjectId!
      fontProject.paintPixel(0, 0)

      await createAndOpenProject('Second', { width: 8, height: 8 })
      const secondId = fontProject.currentProjectId!
      fontProject.paintPixel(1, 1)

      await switchToProject(firstId)

      expect(fontProject.currentProjectId).toBe(firstId)
      expect(fontProject.name).toBe('First')
      expect(fontProject.isPixelSet(0, 0)).toBe(true)

      await switchToProject(secondId)

      expect(fontProject.name).toBe('Second')
      expect(fontProject.isPixelSet(1, 1)).toBe(true)
      expect(fontProject.isPixelSet(0, 0)).toBe(false)
    })

    it('is a no-op when switching to the already-open project', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      fontProject.paintPixel(0, 0)

      await switchToProject(fontProject.currentProjectId!)

      expect(fontProject.isPixelSet(0, 0)).toBe(true)
    })

    it('does nothing to the open project when the target id has no saved data', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      const id = fontProject.currentProjectId

      await switchToProject('missing-project')

      expect(fontProject.currentProjectId).toBe(id)
      expect(fontProject.name).toBe('First')
    })

    it('the most recently requested switch wins, even if an earlier one resolves later', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = fontProject.currentProjectId!
      await createAndOpenProject('Second', { width: 8, height: 8 })
      const secondId = fontProject.currentProjectId!
      await createAndOpenProject('Third', { width: 8, height: 8 })
      const thirdId = fontProject.currentProjectId!

      const realLoadProject = loadProject
      // Simulate the first-clicked switch (to `firstId`) being the slower of
      // the two in-flight loads -- it must not win just because it's the
      // one that resolves last.
      vi.spyOn(autosaveModule, 'loadProject').mockImplementation(async (id: string) => {
        if (id === firstId) await new Promise((resolve) => setTimeout(resolve, 20))
        return realLoadProject(id)
      })

      const firstSwitch = switchToProject(firstId)
      const secondSwitch = switchToProject(secondId)
      await Promise.all([firstSwitch, secondSwitch])

      expect(fontProject.currentProjectId).toBe(secondId)
      expect(fontProject.name).toBe('Second')

      vi.restoreAllMocks()
      // A switch requested after both of the above have already settled
      // still behaves normally.
      await switchToProject(thirdId)
      expect(fontProject.name).toBe('Third')
    })
  })

  describe('importAndOpenProject', () => {
    it('saves the currently open project, then opens the imported state as a new project', async () => {
      const fontProject = useFontProjectStore()
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = fontProject.currentProjectId!
      fontProject.paintPixel(0, 0)

      await importAndOpenProject(sampleState())

      expect(fontProject.name).toBe('Imported Font')
      expect(fontProject.currentProjectId).not.toBe(firstId)
      const savedFirst = await loadProject(firstId)
      expect(savedFirst!.glyphSet.get(fontProject.characterSet[0]!)).not.toEqual([
        0, 0, 0, 0, 0, 0, 0, 0,
      ])

      const names = (await listSavedProjects()).map((p) => p.name).sort()
      expect(names).toEqual(['First', 'Imported Font'])
    })
  })
})
