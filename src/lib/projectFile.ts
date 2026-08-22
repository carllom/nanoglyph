import type { Grid } from '@/lib/bitmap'
import { validateGridSize } from '@/lib/gridSize'

// schemaVersion increments on any breaking shape change; a sequential
// migration chain (v1->v2->...) is applied on decode as later versions are
// introduced. Only v1 exists so far, so MIGRATIONS is empty — but decode
// still runs every file through the chain-walking machinery below, so that
// machinery is exercised now rather than debuted untested alongside the
// first real migration.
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

// The shared shape for every "this can fail on untrusted input" result in
// this module, so a caller checks `.ok` once and gets a typed `.value`.
export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

export type DecodeResult = Result<ProjectState>

// Upgrades a decoded raw object at one schemaVersion to the shape of the
// next: migrations[N] takes a v{N} record to v{N+1}, including setting the
// schemaVersion field itself. Keyed by *source* version so runMigrationChain
// can look up "what upgrades this" without a switch statement.
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>

// Empty today because v1 is both the oldest and current schema version —
// the first entry (keyed 1) lands here when v2 is introduced.
const MIGRATIONS: Record<number, Migration> = {}

export type MigrationChainResult = Result<Record<string, unknown>>

// Walks `raw` forward through `migrations`, one step at a time, from
// `fromVersion` to `targetVersion`. A no-op (ok:true, unchanged value) when
// already at the target. `migrations` defaults to the app's real MIGRATIONS
// table but is overridable so this chain-walking logic can be unit tested
// with synthetic multi-step migrations independent of how many schema
// versions the app has actually shipped.
export function runMigrationChain(
  raw: Record<string, unknown>,
  fromVersion: number,
  targetVersion: number,
  migrations: Record<number, Migration> = MIGRATIONS,
): MigrationChainResult {
  let version = fromVersion
  let value = raw
  while (version < targetVersion) {
    const migrate = migrations[version]
    if (!migrate) {
      return {
        ok: false,
        error: `No migration available from schemaVersion ${version} to ${version + 1}.`,
      }
    }
    value = migrate(value)
    version += 1
  }
  return { ok: true, value }
}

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

// A glyph bitmap is one row per Grid row — anything else can't represent
// this Grid's Pixels, whether the row is missing entirely or just the wrong
// length.
function isValidGlyphBitmap(value: unknown, grid: Grid): value is number[] {
  return isNumberArray(value) && value.length === grid.height
}

// Parses untrusted data (IndexedDB contents, an imported file) back into a
// ProjectState. Returns a result rather than throwing, since a corrupt or
// foreign JSON blob is an expected possibility for both callers, not a bug.
export function decodeProjectFile(data: unknown): DecodeResult {
  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'Project File is not a valid object.' }
  }
  const inputVersion = (data as Record<string, unknown>).schemaVersion
  if (typeof inputVersion !== 'number' || !Number.isInteger(inputVersion) || inputVersion < 1) {
    return {
      ok: false,
      error: `Project File has a missing or invalid schemaVersion: ${String(inputVersion)}.`,
    }
  }
  if (inputVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      error:
        `Project File has schemaVersion ${inputVersion}, saved by a newer version of ` +
        `NanoGlyph than this one (which supports up to schemaVersion ${SCHEMA_VERSION}). ` +
        `Update the app to open it.`,
    }
  }

  const migrated = runMigrationChain(data as Record<string, unknown>, inputVersion, SCHEMA_VERSION)
  if (!migrated.ok) return migrated
  const raw = migrated.value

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
    if (!isValidGlyphBitmap(bitmap, raw.grid)) {
      return {
        ok: false,
        error: `Project File is missing a valid glyph (one row per Grid row) for code point ${code}.`,
      }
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
// -> "My-Font.nanoglyph.json". Keeps any letter/digit in any script (so
// non-Latin project names stay distinguishable, not all collapsed to the
// same fallback) and only replaces filesystem-unsafe characters. Falls back
// to a generic stem when the name has no such characters at all (still
// normally unreachable, since createProject already rejects a blank name).
export function projectFileName(name: string): string {
  const stem = name
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return `${stem.length > 0 ? stem : 'font-project'}.nanoglyph.json`
}
