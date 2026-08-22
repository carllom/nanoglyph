import { decodeProjectFile, encodeProjectFile, type ProjectState } from '@/lib/projectFile'
import { deleteRecord, loadAllRecords, loadRecord, saveRecord } from './db'

// A reserved key (distinct from any generated project id) pointing at
// whichever Font Project was open last, so a page reload can resume it.
// Lives in the same object store as the projects themselves rather than in
// localStorage, so persistence has one backend and one async model instead
// of two.
const LAST_OPENED_KEY = '__meta:lastOpenedProjectId__'

// The fixed key every autosave used before Font Projects were split into
// independently-saved records (multiple named Font Projects). Checked once
// at boot so a pre-existing single autosave isn't silently orphaned by that
// schema change.
const LEGACY_RECORD_KEY = 'current'

// Reserved keys that share the object store with actual Font Project
// records but aren't themselves one — never list or open them as a project.
const RESERVED_KEYS: ReadonlySet<string> = new Set([LAST_OPENED_KEY, LEGACY_RECORD_KEY])

export async function saveProject(id: string, state: ProjectState): Promise<void> {
  await saveRecord(id, encodeProjectFile(state))
}

// Returns null both when nothing is saved under `id` and when the stored
// record fails to decode (corrupt data, or a schema this build doesn't
// support) — either way there's no usable project, so the caller falls
// back to the project creation flow rather than crashing on bad data.
export async function loadProject(id: string): Promise<ProjectState | null> {
  const record = await loadRecord(id)
  if (record === undefined) return null

  const result = decodeProjectFile(record)
  return result.ok ? result.value : null
}

export interface SavedProjectSummary {
  id: string
  name: string
}

// Every saved Font Project's id and name, for the project switcher list.
// Records that fail to decode are skipped rather than surfaced as an
// error — a corrupt entry shouldn't block seeing/opening the others.
export async function listSavedProjects(): Promise<SavedProjectSummary[]> {
  const records = await loadAllRecords()
  const summaries: SavedProjectSummary[] = []
  for (const { key, value } of records) {
    if (RESERVED_KEYS.has(key)) continue
    const result = decodeProjectFile(value)
    if (result.ok) summaries.push({ id: key, name: result.value.name })
  }
  return summaries
}

export async function saveLastOpenedProjectId(id: string): Promise<void> {
  await saveRecord(LAST_OPENED_KEY, id)
}

export async function loadLastOpenedProjectId(): Promise<string | null> {
  const value = await loadRecord(LAST_OPENED_KEY)
  return typeof value === 'string' ? value : null
}

// One-time upgrade path from the single-project autosave scheme: if a
// record still exists under the old fixed key, adopt it as a new
// independently-keyed project (fresh id) and remove the old key. The new
// record is written — and confirmed — before the old one is deleted, so a
// write failure in between leaves the legacy record intact for a retry on
// the next boot rather than losing it. Returns null if there was nothing to
// migrate, or the old record didn't decode (in which case it's discarded —
// no state to preserve either way).
export async function migrateLegacyAutosave(): Promise<{ id: string; state: ProjectState } | null> {
  const record = await loadRecord(LEGACY_RECORD_KEY)
  if (record === undefined) return null

  const result = decodeProjectFile(record)
  if (!result.ok) {
    await deleteRecord(LEGACY_RECORD_KEY)
    return null
  }

  const id = crypto.randomUUID()
  await saveProject(id, result.value)
  await deleteRecord(LEGACY_RECORD_KEY)
  return { id, state: result.value }
}
