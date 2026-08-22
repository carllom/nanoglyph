import {
  parseProjectFile,
  projectFileName,
  serializeProjectFile,
  type DecodeResult,
  type ProjectState,
} from '@/lib/projectFile'

// Triggers a browser download of the current Font Project as a
// `.nanoglyph.json` Project File, and returns the filename used — so a
// caller can record it as this project's most recent file sync. Revoking
// the object URL is deferred to a macrotask so the click has a chance to be
// processed first — revoking synchronously can cancel the download in some
// browsers. The DOM steps are wrapped so the URL still gets revoked (rather
// than leaking for the rest of the session) even if one of them throws.
export function downloadProjectFile(state: ProjectState): string {
  const fileName = projectFileName(state.name)
  const blob = new Blob([serializeProjectFile(state)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)

  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    // Some browsers only honor a programmatic click's `download` attribute
    // when the anchor is attached to the document.
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  return fileName
}

// Reads a user-selected file (from an <input type="file">) as a Project
// File. Returns a result rather than throwing, matching parseProjectFile —
// a foreign/corrupt file, or one that fails to read (e.g. removed from disk
// after selection), is an expected possibility for callers, not a bug.
export async function readProjectFile(file: File): Promise<DecodeResult> {
  let text: string
  try {
    text = await file.text()
  } catch {
    return { ok: false, error: 'Could not read the selected file.' }
  }
  return parseProjectFile(text)
}
