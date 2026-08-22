import { decodeProjectFile, encodeProjectFile, type ProjectState } from '@/lib/projectFile'
import { loadRecord, saveRecord } from './db'

export async function saveAutosavedProject(state: ProjectState): Promise<void> {
  await saveRecord(encodeProjectFile(state))
}

// Returns null both when nothing has been saved yet and when the stored
// record fails to decode (corrupt data, or a schema this build doesn't
// support) — either way there's no usable autosave, so the caller falls
// back to the project creation flow rather than crashing on bad data.
export async function loadAutosavedProject(): Promise<ProjectState | null> {
  const record = await loadRecord()
  if (record === undefined) return null

  const result = decodeProjectFile(record)
  return result.ok ? result.value : null
}
