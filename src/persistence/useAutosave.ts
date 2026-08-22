import { onMounted, watchEffect } from 'vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { encodeProjectFile } from '@/lib/projectFile'
import {
  loadLastOpenedProjectId,
  loadProject,
  migrateLegacyAutosave,
  saveLastOpenedProjectId,
} from './autosave'
import { saveRecord } from './db'

const AUTOSAVE_DEBOUNCE_MS = 500

// Wires the Font Project store to IndexedDB: restores the last-open project
// (if any) on mount, then keeps saving it as the user edits. Call once,
// from the app root, so it runs for the lifetime of the app regardless of
// which view is showing. Switching to a different project is a separate,
// explicit action (see projectSwitcher.ts) — this only ever resumes on
// boot and autosaves whatever's currently open.
export function useAutosave(): void {
  const fontProject = useFontProjectStore()
  let saveTimeout: ReturnType<typeof setTimeout> | undefined
  let lastRememberedId: string | null = null

  onMounted(async () => {
    try {
      const migrated = await migrateLegacyAutosave()
      if (migrated) {
        if (!fontProject.hasProject) fontProject.restoreProject(migrated.id, migrated.state)
        return
      }

      const lastId = await loadLastOpenedProjectId()
      if (!lastId) return
      const state = await loadProject(lastId)
      // The IndexedDB read is async, so the user (or an automated flow) may
      // have already created/opened a project of their own while it was in
      // flight — don't clobber that with a stale restore arriving late.
      if (state && !fontProject.hasProject) fontProject.restoreProject(lastId, state)
    } catch (error) {
      console.error('Failed to load autosaved Font Project:', error)
    }
  })

  watchEffect(() => {
    if (!fontProject.hasProject || !fontProject.currentProjectId) return
    const id = fontProject.currentProjectId
    // Only write this when the open project actually changes — otherwise a
    // pixel edit (which re-runs this effect on every stroke) would fire a
    // full IndexedDB write cycle every time, for a value that hasn't moved.
    if (id !== lastRememberedId) {
      lastRememberedId = id
      saveLastOpenedProjectId(id).catch((error: unknown) => {
        console.error('Failed to remember the last-opened Font Project:', error)
      })
    }

    // Encoding here (rather than inside the debounced callback) is what
    // makes this effect re-run on a pixel edit anywhere in the Glyph Set:
    // it reads every glyph's bitmap contents, not just the Map reference,
    // so Vue's reactivity tracks the actual mutated array indices. `id` is
    // captured alongside it for the same reason — so a later project switch
    // (which changes `currentProjectId` before this timer fires) can't
    // cause a stale write to land under the wrong project's key.
    const encoded = encodeProjectFile(fontProject.projectState)

    clearTimeout(saveTimeout)
    saveTimeout = setTimeout(() => {
      saveRecord(id, encoded).catch((error: unknown) => {
        console.error('Autosave failed:', error)
      })
    }, AUTOSAVE_DEBOUNCE_MS)
  })
}
