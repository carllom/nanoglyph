import type { Grid } from '@/lib/bitmap'
import { validateGridSize } from '@/lib/gridSize'

// schemaVersion increments on any breaking shape change; a sequential
// migration chain (v1->v2->...) is applied on decode as later versions are
// introduced. Only v1 exists so far, so decode below only accepts it.
export const SCHEMA_VERSION = 1

export interface ProjectFileV1 {
  schemaVersion: 1
  name: string
  characterSet: number[]
  grid: Grid
  glyphs: Record<string, number[]>
}

// The Font Project state this schema encodes/decodes — deliberately not the
// store itself, so this module has no Pinia dependency.
export interface ProjectState {
  name: string
  grid: Grid
  characterSet: number[]
  glyphSet: Map<number, number[]>
}

export function encodeProjectFile(state: ProjectState): ProjectFileV1 {
  const glyphs: Record<string, number[]> = {}
  for (const code of state.characterSet) {
    glyphs[String(code)] = [...(state.glyphSet.get(code) ?? [])]
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    name: state.name,
    characterSet: [...state.characterSet],
    grid: { ...state.grid },
    glyphs,
  }
}

export type DecodeResult = { ok: true; value: ProjectState } | { ok: false; error: string }

function isGrid(value: unknown): value is Grid {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).width === 'number' &&
    typeof (value as Record<string, unknown>).height === 'number'
  )
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((n) => typeof n === 'number')
}

// Parses untrusted data (IndexedDB contents, an imported file) back into a
// ProjectState. Returns a result rather than throwing, since a corrupt or
// foreign JSON blob is an expected possibility for both callers, not a bug.
export function decodeProjectFile(data: unknown): DecodeResult {
  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'Project File is not a valid object.' }
  }
  const raw = data as Record<string, unknown>

  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported schemaVersion: ${String(raw.schemaVersion)}.` }
  }
  if (typeof raw.name !== 'string') {
    return { ok: false, error: 'Project File is missing a valid name.' }
  }
  if (!isGrid(raw.grid)) {
    return { ok: false, error: 'Project File is missing a valid grid.' }
  }
  const gridError = validateGridSize(raw.grid)
  if (gridError !== null) {
    return { ok: false, error: `Project File has an invalid grid: ${gridError}` }
  }
  if (!isNumberArray(raw.characterSet)) {
    return { ok: false, error: 'Project File is missing a valid characterSet.' }
  }
  if (typeof raw.glyphs !== 'object' || raw.glyphs === null) {
    return { ok: false, error: 'Project File is missing valid glyphs.' }
  }

  const glyphsRaw = raw.glyphs as Record<string, unknown>
  const glyphSet = new Map<number, number[]>()
  for (const code of raw.characterSet) {
    const bitmap = glyphsRaw[String(code)]
    if (!isNumberArray(bitmap) || bitmap.length !== raw.grid.height) {
      return { ok: false, error: `Project File is missing a valid glyph for code point ${code}.` }
    }
    glyphSet.set(code, [...bitmap])
  }

  return {
    ok: true,
    value: {
      name: raw.name,
      grid: raw.grid,
      characterSet: [...raw.characterSet],
      glyphSet,
    },
  }
}

// Pretty-printed so an exported Project File is readable/diffable if a user
// opens it directly.
export function serializeProjectFile(state: ProjectState): string {
  return JSON.stringify(encodeProjectFile(state), null, 2)
}

// Parses a raw file's text contents (untrusted: could be foreign JSON, or
// not JSON at all) into a ProjectState, going through the same validation
// decodeProjectFile applies to any other untrusted source.
export function parseProjectFile(text: string): DecodeResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Project File is not valid JSON.' }
  }
  return decodeProjectFile(data)
}

// Derives an export filename from the Font Project's name, e.g. "My Font"
// -> "My-Font.nanoglyph.json". Falls back to a generic stem when the name
// has no filename-safe characters at all (still normally unreachable, since
// createProject already rejects a blank name).
export function projectFileName(name: string): string {
  const stem = name
    .trim()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
  return `${stem.length > 0 ? stem : 'font-project'}.nanoglyph.json`
}
