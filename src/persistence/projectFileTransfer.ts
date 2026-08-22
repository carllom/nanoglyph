import {
  parseProjectFile,
  projectFileName,
  serializeProjectFile,
  type DecodeResult,
  type ProjectState,
} from '@/lib/projectFile'

// Triggers a browser download of the current Font Project as a
// `.nanoglyph.json` Project File. Revoking the object URL is deferred to a
// macrotask so the click has a chance to be processed first — revoking
// synchronously can cancel the download in some browsers.
export function downloadProjectFile(state: ProjectState): void {
  const blob = new Blob([serializeProjectFile(state)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = projectFileName(state.name)
  // Some browsers only honor a programmatic click's `download` attribute
  // when the anchor is attached to the document.
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()

  setTimeout(() => URL.revokeObjectURL(url), 0)
}

// Reads a user-selected file (from an <input type="file">) as a Project
// File. Returns a result rather than throwing, matching parseProjectFile —
// a foreign or corrupt file is an expected possibility, not a bug.
export async function readProjectFile(file: File): Promise<DecodeResult> {
  const text = await file.text()
  return parseProjectFile(text)
}
