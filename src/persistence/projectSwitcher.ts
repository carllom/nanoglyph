import type { Grid } from '@/lib/bitmap'
import { normalizeProjectName } from '@/lib/projectName'
import type { ProjectState } from '@/lib/projectFile'
import { useFontProjectStore } from '@/stores/fontProject'
import {
  deleteProjectMetadata,
  loadProject,
  loadProjectMetadataOrDefault,
  saveProject,
  saveProjectMetadata,
  updateProjectMetadata,
} from './autosave'
import { deleteRecord } from './db'
import { cancelPendingAutosave } from './useAutosave'

// Immediately (not debounced) saves the currently open Font Project, if
// any — the shared first step of every action that's about to point the
// store at a different project, so an edit still waiting on the autosave
// debounce is never lost to the switch. Content-only: this never touches
// sync metadata, since it may be a no-op re-save (e.g. nothing was edited
// since the last write) rather than a real content change.
async function flushCurrentProject(): Promise<void> {
  const fontProject = useFontProjectStore()
  if (!fontProject.hasProject || !fontProject.currentProjectId) return
  await saveProject(fontProject.currentProjectId, fontProject.projectState)
}

// Every switch/create/import/delete bumps this before doing any async work,
// then checks it's still the latest before actually mutating the store.
// Guards against the classic race: two of these fired in quick succession
// (e.g. a double-click on two different projects in the switcher) resolving
// out of order — without this, an earlier request's slower `loadProject`
// could resolve after a later one and clobber it, leaving the store showing
// the wrong project relative to what the user actually clicked last.
let latestRequest = 0

// Saves the currently open Font Project (if any), then opens `id` as
// current. A no-op if `id` is already open. Seeds the store's dirty/
// lastEditedAt from the target project's own persisted sync history —
// restoreProject itself only resets them to fresh defaults, since the
// store has no notion of files or metadata.
export async function switchToProject(id: string): Promise<void> {
  const fontProject = useFontProjectStore()
  if (fontProject.currentProjectId === id) return

  const request = ++latestRequest
  await flushCurrentProject()
  const state = await loadProject(id)
  if (request !== latestRequest || !state) return
  const metadata = await loadProjectMetadataOrDefault(id)
  if (request !== latestRequest) return
  fontProject.restoreProject(id, state)
  fontProject.seedSyncStatus(metadata.dirty, metadata.lastUpdatedAt)
}

// Saves the currently open Font Project (if any), then creates and opens a
// fresh one — added to the saved list, not replacing what was open. Saves
// the new project immediately (rather than leaving it to the debounced
// autosave) so it's durable, and shows up in the saved list, right away.
// createProject's own reset already leaves the store dirty (true) with no
// lastEditedAt (null) — exactly right for a project that's just been
// created and never edited — so there's nothing further to seed here.
export async function createAndOpenProject(name: string, grid: Grid): Promise<boolean> {
  const request = ++latestRequest
  await flushCurrentProject()
  if (request !== latestRequest) return false

  const fontProject = useFontProjectStore()
  const ok = fontProject.createProject(name, grid)
  if (ok) {
    const id = fontProject.currentProjectId!
    await saveProject(id, fontProject.projectState)
    await saveProjectMetadata(id, { lastUpdatedAt: Date.now(), sourceFileName: null, dirty: true })
  }
  return ok
}

// Saves the currently open Font Project (if any), then opens `state` (from
// an imported Project File) as a brand-new project under a fresh id.
// `sourceFileName` is the imported file's own name, recorded so the project
// browser can show where it came from.
export async function importAndOpenProject(
  state: ProjectState,
  sourceFileName: string,
): Promise<void> {
  const request = ++latestRequest
  await flushCurrentProject()
  if (request !== latestRequest) return

  const id = crypto.randomUUID()
  await saveProject(id, state)
  await saveProjectMetadata(id, { lastUpdatedAt: Date.now(), sourceFileName, dirty: false })
  if (request !== latestRequest) return
  const fontProject = useFontProjectStore()
  fontProject.restoreProject(id, state)
  // Just synced from a file: not dirty, and nothing's been edited yet.
  fontProject.seedSyncStatus(false, null)
}

// Renames a saved Font Project by id — whether or not it's the one
// currently open. Returns false and makes no change for a blank/whitespace-
// only name. Persists the rename immediately (like create/import) rather
// than leaving it to the debounced autosave, since it's a discrete action.
export async function renameProject(id: string, rawName: string): Promise<boolean> {
  const normalized = normalizeProjectName(rawName)
  if (normalized === null) return false

  const fontProject = useFontProjectStore()
  if (id === fontProject.currentProjectId) {
    fontProject.renameProject(normalized)
    await saveProject(id, fontProject.projectState)
  } else {
    const state = await loadProject(id)
    if (!state) return false
    await saveProject(id, { ...state, name: normalized })
  }
  await updateProjectMetadata(id, { lastUpdatedAt: Date.now() })
  return true
}

// Permanently deletes a saved Font Project and its sync metadata. If it's
// the currently open one, any autosave write already scheduled for it is
// cancelled first — otherwise that write could land after the delete and
// resurrect the very record just removed — and the store returns to the
// no-project-open state unconditionally (never auto-selecting another
// saved project). Re-checks `latestRequest` (like switch/create/import)
// before that last step: the two deletes below are awaited, so a switch to
// a different project can complete while they're in flight, and closing
// the store unconditionally at that point would silently revert a switch
// that already succeeded.
export async function deleteProject(id: string): Promise<void> {
  const fontProject = useFontProjectStore()
  const isCurrent = id === fontProject.currentProjectId
  const request = isCurrent ? ++latestRequest : latestRequest
  if (isCurrent) cancelPendingAutosave()

  await deleteRecord(id)
  await deleteProjectMetadata(id)

  if (isCurrent && request === latestRequest) fontProject.closeProject()
}
