import type { Grid } from '@/lib/bitmap'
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

// Local-only bookkeeping about a saved Font Project's relationship to a
// file — never written into the Project File schema itself (ProjectFileV1),
// since it's not part of the editable content and shouldn't travel with an
// exported/re-imported file. Kept as a sidecar IndexedDB record per project,
// the same way LAST_OPENED_KEY sits alongside the project records without
// being one.
export interface ProjectMetadata {
  // When this project's record was last meaningfully written: a real
  // bitmap edit or a rename. Deliberately NOT bumped by an administrative
  // re-save (e.g. flushing on project switch) that didn't change content.
  lastUpdatedAt: number | null
  // The most recent file this project was explicitly exported to or
  // imported from, for display only — never used to derive a future export
  // filename. Null if it's never been synced to a file at all.
  sourceFileName: string | null
  // Whether any Glyph bitmap has changed since the last export/import. A
  // brand-new, never-synced project is dirty from the start.
  dirty: boolean
}

const METADATA_KEY_PREFIX = '__meta:project:'
const METADATA_KEY_SUFFIX = '__'

function metadataKey(id: string): string {
  return `${METADATA_KEY_PREFIX}${id}${METADATA_KEY_SUFFIX}`
}

function idFromMetadataKey(key: string): string {
  return key.slice(METADATA_KEY_PREFIX.length, key.length - METADATA_KEY_SUFFIX.length)
}

function isMetadataKey(key: string): boolean {
  return key.startsWith(METADATA_KEY_PREFIX)
}

function isProjectMetadata(value: unknown): value is ProjectMetadata {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    (typeof v.lastUpdatedAt === 'number' || v.lastUpdatedAt === null) &&
    (typeof v.sourceFileName === 'string' || v.sourceFileName === null) &&
    typeof v.dirty === 'boolean'
  )
}

// Used when a project has no metadata record yet — shouldn't normally
// happen once every code path that creates a project record also writes
// one, but keeps reads total rather than throwing on an unexpected gap.
const DEFAULT_METADATA: ProjectMetadata = { lastUpdatedAt: null, sourceFileName: null, dirty: true }

export async function saveProjectMetadata(id: string, metadata: ProjectMetadata): Promise<void> {
  await saveRecord(metadataKey(id), metadata)
}

// Returns null both when no metadata is saved under `id` and when the
// stored record doesn't look like ProjectMetadata — matching loadProject's
// "corrupt or missing is the same as absent" handling.
export async function loadProjectMetadata(id: string): Promise<ProjectMetadata | null> {
  const record = await loadRecord(metadataKey(id))
  if (record === undefined) return null
  return isProjectMetadata(record) ? record : null
}

// loadProjectMetadata, but with DEFAULT_METADATA's "never synced" fallback
// already applied — the one place that policy is expressed, so every caller
// that just wants "this project's sync status, missing-or-not" (switching
// to a project, resuming one on boot) reads it from here rather than each
// repeating its own `metadata?.dirty ?? true` / `?? null` fallback.
export async function loadProjectMetadataOrDefault(id: string): Promise<ProjectMetadata> {
  return (await loadProjectMetadata(id)) ?? DEFAULT_METADATA
}

export async function deleteProjectMetadata(id: string): Promise<void> {
  await deleteRecord(metadataKey(id))
}

// updateProjectMetadata is called from independent, uncoordinated sites —
// the debounced autosave and an explicit export/rename — that can overlap
// for the same id (e.g. exporting moments after an edit). Since it's a
// read-then-write, two overlapping calls could otherwise interleave and the
// second write's merge would be based on a stale read, silently discarding
// whichever field only the first call's patch touched (e.g. export's
// sourceFileName clobbered back to its prior value by a same-tick autosave
// write). Queuing every call for a given id behind the previous one closes
// that window without needing real IndexedDB transactions across the two
// separate records involved.
const metadataWriteQueues = new Map<string, Promise<unknown>>()

function enqueueMetadataWrite(id: string, task: () => Promise<void>): Promise<void> {
  const previous = metadataWriteQueues.get(id) ?? Promise.resolve()
  const result = previous.then(task, task)
  // Chained only for ordering; a failed write must not permanently wedge
  // this id's queue for whatever comes after it. The failure itself still
  // propagates to this call's own caller via the returned `result`.
  metadataWriteQueues.set(
    id,
    result.catch(() => undefined),
  )
  return result
}

// Merges `patch` onto a project's existing metadata (defaulting any that
// doesn't exist yet) and persists the result — for updates that only touch
// a subset of fields, e.g. a rename only bumps lastUpdatedAt and shouldn't
// disturb sourceFileName/dirty.
export function updateProjectMetadata(id: string, patch: Partial<ProjectMetadata>): Promise<void> {
  return enqueueMetadataWrite(id, async () => {
    const existing = await loadProjectMetadataOrDefault(id)
    await saveProjectMetadata(id, { ...existing, ...patch })
  })
}

export interface SavedProjectSummary {
  id: string
  name: string
  grid: Grid
  glyphCount: number
  lastUpdatedAt: number | null
  sourceFileName: string | null
  dirty: boolean
}

// Every saved Font Project, combined with its sidecar metadata, for the
// project browser table. Records that fail to decode are skipped rather
// than surfaced as an error — a corrupt entry shouldn't block seeing/
// opening the others. Sorted most-recently-updated first (a project with no
// recorded update sorts last, treated as the oldest).
export async function listSavedProjects(): Promise<SavedProjectSummary[]> {
  const records = await loadAllRecords()
  const metadataById = new Map<string, ProjectMetadata>()
  const contentRecords: { key: string; value: unknown }[] = []

  for (const record of records) {
    if (isMetadataKey(record.key)) {
      const metadata = isProjectMetadata(record.value) ? record.value : null
      if (metadata) metadataById.set(idFromMetadataKey(record.key), metadata)
      continue
    }
    if (RESERVED_KEYS.has(record.key)) continue
    contentRecords.push(record)
  }

  const summaries: SavedProjectSummary[] = []
  for (const { key: id, value } of contentRecords) {
    const result = decodeProjectFile(value)
    if (!result.ok) continue
    const metadata = metadataById.get(id) ?? DEFAULT_METADATA
    summaries.push({
      id,
      name: result.value.name,
      grid: result.value.grid,
      glyphCount: result.value.characterSet.length,
      lastUpdatedAt: metadata.lastUpdatedAt,
      sourceFileName: metadata.sourceFileName,
      dirty: metadata.dirty,
    })
  }

  summaries.sort((a, b) => (b.lastUpdatedAt ?? 0) - (a.lastUpdatedAt ?? 0))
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
  // Never synced to a file under the new per-project tracking scheme, so it
  // starts dirty like any other never-exported project.
  await saveProjectMetadata(id, { lastUpdatedAt: Date.now(), sourceFileName: null, dirty: true })
  await deleteRecord(LEGACY_RECORD_KEY)
  return { id, state: result.value }
}
