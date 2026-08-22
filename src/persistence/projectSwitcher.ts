import type { Grid } from '@/lib/bitmap'
import type { ProjectState } from '@/lib/projectFile'
import { useFontProjectStore } from '@/stores/fontProject'
import { loadProject, saveProject } from './autosave'

// Immediately (not debounced) saves the currently open Font Project, if
// any — the shared first step of every action that's about to point the
// store at a different project, so an edit still waiting on the autosave
// debounce is never lost to the switch.
async function flushCurrentProject(): Promise<void> {
  const fontProject = useFontProjectStore()
  if (!fontProject.hasProject || !fontProject.currentProjectId) return
  await saveProject(fontProject.currentProjectId, fontProject.projectState)
}

// Every switch/create/import bumps this before doing any async work, then
// checks it's still the latest before actually mutating the store. Guards
// against the classic race: two of these fired in quick succession (e.g. a
// double-click on two different projects in the switcher) resolving out of
// order — without this, an earlier request's slower `loadProject` could
// resolve after a later one and clobber it, leaving the store showing the
// wrong project relative to what the user actually clicked last.
let latestRequest = 0

// Saves the currently open Font Project (if any), then opens `id` as
// current. A no-op if `id` is already open.
export async function switchToProject(id: string): Promise<void> {
  const fontProject = useFontProjectStore()
  if (fontProject.currentProjectId === id) return

  const request = ++latestRequest
  await flushCurrentProject()
  const state = await loadProject(id)
  if (request !== latestRequest) return
  if (state) fontProject.restoreProject(id, state)
}

// Saves the currently open Font Project (if any), then creates and opens a
// fresh one — added to the saved list, not replacing what was open. Saves
// the new project immediately (rather than leaving it to the debounced
// autosave) so it's durable, and shows up in the saved list, right away.
export async function createAndOpenProject(name: string, grid: Grid): Promise<boolean> {
  const request = ++latestRequest
  await flushCurrentProject()
  if (request !== latestRequest) return false

  const fontProject = useFontProjectStore()
  const ok = fontProject.createProject(name, grid)
  if (ok) await saveProject(fontProject.currentProjectId!, fontProject.projectState)
  return ok
}

// Saves the currently open Font Project (if any), then opens `state` (from
// an imported Project File) as a brand-new project under a fresh id.
export async function importAndOpenProject(state: ProjectState): Promise<void> {
  const request = ++latestRequest
  await flushCurrentProject()
  if (request !== latestRequest) return

  const id = crypto.randomUUID()
  await saveProject(id, state)
  if (request !== latestRequest) return
  useFontProjectStore().restoreProject(id, state)
}
