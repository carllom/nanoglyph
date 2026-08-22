import { describe, it, expect } from 'vitest'
import {
  SCHEMA_VERSION,
  encodeProjectFile,
  decodeProjectFile,
  serializeProjectFile,
  parseProjectFile,
  projectFileName,
  type ProjectState,
} from '../projectFile'

const grid = { width: 8, height: 8 }

function sampleState(): ProjectState {
  return {
    name: 'My Font',
    grid,
    characterSet: [32, 33, 65],
    glyphSet: new Map([
      [32, [0, 0, 0, 0, 0, 0, 0, 0]],
      [33, [0b10000000, 0, 0, 0, 0, 0, 0, 0]],
      [65, [24, 36, 66, 126, 66, 66, 66, 0]],
    ]),
  }
}

describe('encodeProjectFile', () => {
  it('produces the versioned flat schema shape', () => {
    const encoded = encodeProjectFile(sampleState())

    expect(encoded).toEqual({
      schemaVersion: 1,
      name: 'My Font',
      characterSet: [32, 33, 65],
      grid: { width: 8, height: 8 },
      glyphs: {
        '32': [0, 0, 0, 0, 0, 0, 0, 0],
        '33': [0b10000000, 0, 0, 0, 0, 0, 0, 0],
        '65': [24, 36, 66, 126, 66, 66, 66, 0],
      },
    })
  })

  it('keys glyphs by code point as a string, not a parallel array', () => {
    const encoded = encodeProjectFile(sampleState())

    expect(Array.isArray(encoded.glyphs)).toBe(false)
    expect(encoded.glyphs['65']).toEqual([24, 36, 66, 126, 66, 66, 66, 0])
  })
})

describe('decodeProjectFile', () => {
  it('round-trips a Project State through encode -> decode losslessly', () => {
    const state = sampleState()
    const encoded = encodeProjectFile(state)
    const result = decodeProjectFile(encoded)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.name).toBe(state.name)
    expect(result.value.grid).toEqual(state.grid)
    expect(result.value.characterSet).toEqual(state.characterSet)
    expect(result.value.glyphSet).toEqual(state.glyphSet)
  })

  it('round-trips through a JSON.stringify/parse cycle too', () => {
    const encoded = encodeProjectFile(sampleState())
    const roundTripped = JSON.parse(JSON.stringify(encoded))
    const result = decodeProjectFile(roundTripped)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.glyphSet.get(65)).toEqual([24, 36, 66, 126, 66, 66, 66, 0])
  })

  it('rejects non-object input', () => {
    expect(decodeProjectFile(null).ok).toBe(false)
    expect(decodeProjectFile(undefined).ok).toBe(false)
    expect(decodeProjectFile('not an object').ok).toBe(false)
    expect(decodeProjectFile(42).ok).toBe(false)
  })

  it('rejects an unsupported schemaVersion', () => {
    const encoded = encodeProjectFile(sampleState())
    const result = decodeProjectFile({ ...encoded, schemaVersion: 2 })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/schemaVersion/i)
  })

  it('rejects a missing or invalid name', () => {
    const encoded = encodeProjectFile(sampleState())
    expect(decodeProjectFile({ ...encoded, name: undefined }).ok).toBe(false)
    expect(decodeProjectFile({ ...encoded, name: 42 }).ok).toBe(false)
  })

  it('rejects a missing or invalid grid', () => {
    const encoded = encodeProjectFile(sampleState())
    expect(decodeProjectFile({ ...encoded, grid: undefined }).ok).toBe(false)
    expect(decodeProjectFile({ ...encoded, grid: { width: 8 } }).ok).toBe(false)
  })

  it('rejects a grid outside the 3x3-32x32 bounds, even though the shape is valid', () => {
    const encoded = encodeProjectFile(sampleState())

    const result = decodeProjectFile({ ...encoded, grid: { width: 0, height: 8 } })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/between 3 and 32/i)
  })

  it('rejects a missing or malformed characterSet', () => {
    const encoded = encodeProjectFile(sampleState())
    expect(decodeProjectFile({ ...encoded, characterSet: undefined }).ok).toBe(false)
    expect(decodeProjectFile({ ...encoded, characterSet: ['a', 'b'] }).ok).toBe(false)
  })

  it('rejects a glyph missing for one of the characterSet code points', () => {
    const encoded = encodeProjectFile(sampleState())
    const { '65': _dropped, ...glyphs } = encoded.glyphs
    void _dropped

    const result = decodeProjectFile({ ...encoded, glyphs })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/65/)
  })

  it('rejects a glyph bitmap that is not an array of numbers', () => {
    const encoded = encodeProjectFile(sampleState())
    const result = decodeProjectFile({
      ...encoded,
      glyphs: { ...encoded.glyphs, '65': 'not-an-array' },
    })

    expect(result.ok).toBe(false)
  })

  it('rejects a glyph bitmap whose row count does not match the grid height', () => {
    const encoded = encodeProjectFile(sampleState())
    const result = decodeProjectFile({
      ...encoded,
      glyphs: { ...encoded.glyphs, '65': [1, 2, 3] },
    })

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/65/)
  })

  it('exposes the current schema version', () => {
    expect(SCHEMA_VERSION).toBe(1)
  })
})

describe('serializeProjectFile / parseProjectFile', () => {
  it('round-trips a Project State through serialize -> parse losslessly', () => {
    const state = sampleState()
    const text = serializeProjectFile(state)
    const result = parseProjectFile(text)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.name).toBe(state.name)
    expect(result.value.grid).toEqual(state.grid)
    expect(result.value.characterSet).toEqual(state.characterSet)
    expect(result.value.glyphSet).toEqual(state.glyphSet)
  })

  it('serializes as pretty-printed JSON', () => {
    const text = serializeProjectFile(sampleState())

    expect(text).toContain('\n')
    expect(JSON.parse(text)).toEqual(encodeProjectFile(sampleState()))
  })

  it('rejects text that is not valid JSON', () => {
    const result = parseProjectFile('not json at all {')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/JSON/i)
  })

  it('rejects valid JSON that is not a valid Project File', () => {
    const result = parseProjectFile(JSON.stringify({ foo: 'bar' }))

    expect(result.ok).toBe(false)
  })
})

describe('projectFileName', () => {
  it('builds a .nanoglyph.json filename from the project name', () => {
    expect(projectFileName('My Font')).toBe('My-Font.nanoglyph.json')
  })

  it('collapses non-filename-safe characters and trims leading/trailing hyphens', () => {
    expect(projectFileName('  Weird!! Name??  ')).toBe('Weird-Name.nanoglyph.json')
  })

  it('falls back to a generic stem when the name has no safe characters', () => {
    expect(projectFileName('!!!')).toBe('font-project.nanoglyph.json')
  })
})
