import { onMounted, watchEffect } from 'vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { encodeProjectFile } from '@/lib/projectFile'
import {
  loadLastOpenedProjectId,
  loadProject,
  loadProjectMetadataOrDefault,
  migrateLegacyAutosave,
  saveLastOpenedProjectId,
  updateProjectMetadata,
  type ProjectMetadata,
} from './autosave'
import { saveRecord } from './db'

const AUTOSAVE_DEBOUNCE_MS = 500

// Module-level, not per-call: useAutosave is only ever called once, from the
// app root (see the doc comment below), so there's only ever one project's
// autosave scheduled at a time. Exposed as cancelable so e.g. deleting the
// currently-open project (projectSwitcher.ts) can guarantee an already-
// scheduled write for it can't land after the delete and resurrect it.
let saveTimeout: ReturnType<typeof setTimeout> | undefined

export function cancelPendingAutosave(): void {
  clearTimeout(saveTimeout)
  saveTimeout = undefined
}

// Wires the Font Project store to IndexedDB: restores the last-open project
// (if any) on mount, then keeps saving it as the user edits. Call once,
// from the app root, so it runs for the lifetime of the app regardless of
// which view is showing. Switching to a different project is a separate,
// explicit action (see projectSwitcher.ts) — this only ever resumes on
// boot and autosaves whatever's currently open.
export function useAutosave(): void {
  const fontProject = useFontProjectStore()
  let lastRememberedId: string | null = null

  // Seeds the store's live dirty/lastEditedAt from a project's persisted
  // sync history right after adopting it — restoreProject itself always
  // resets these to "fresh" defaults (see fontProject.ts), so this store is
  // the only place that knows the project's *real* history.
  async function seedSyncStatus(id: string): Promise<void> {
    const metadata = await loadProjectMetadataOrDefault(id)
    fontProject.seedSyncStatus(metadata.dirty, metadata.lastUpdatedAt)
  }

  onMounted(async () => {
    try {
      const migrated = await migrateLegacyAutosave()
      if (migrated) {
        if (!fontProject.hasProject) {
          fontProject.restoreProject(migrated.id, migrated.state)
          await seedSyncStatus(migrated.id)
        }
        return
      }

      const lastId = await loadLastOpenedProjectId()
      if (!lastId) return
      const state = await loadProject(lastId)
      // The IndexedDB read is async, so the user (or an automated flow) may
      // have already created/opened a project of their own while it was in
      // flight — don't clobber that with a stale restore arriving late.
      if (state && !fontProject.hasProject) {
        fontProject.restoreProject(lastId, state)
        await seedSyncStatus(lastId)
      }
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
    // Captured the same way as `id`/`encoded`, so the metadata write below
    // reflects dirty/lastEditedAt as of the edit that triggered this run —
    // not whatever happens to be live 500ms later when the timer fires.
    const editedAt = fontProject.lastEditedAt
    const isDirty = fontProject.dirty

    clearTimeout(saveTimeout)
    saveTimeout = setTimeout(() => {
      saveTimeout = undefined
      saveRecord(id, encoded).catch((error: unknown) => {
        console.error('Autosave failed:', error)
      })
      // lastUpdatedAt is only included when there's an actual edit to
      // report (editedAt !== null) — this effect also re-runs right after a
      // project is first created/opened (nothing edited yet), and that
      // no-op re-save must not clobber a lastUpdatedAt that create/import
      // already wrote immediately, per how "last updated" is defined.
      const patch: Partial<ProjectMetadata> = { dirty: isDirty }
      if (editedAt !== null) patch.lastUpdatedAt = editedAt
      updateProjectMetadata(id, patch).catch((error: unknown) => {
        console.error('Failed to update Font Project metadata:', error)
      })
    }, AUTOSAVE_DEBOUNCE_MS)
  })
}
