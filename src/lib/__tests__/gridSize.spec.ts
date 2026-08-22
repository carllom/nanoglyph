import { describe, it, expect } from 'vitest'
import { GRID_PRESETS, GRID_SIZE_MAX, GRID_SIZE_MIN, validateGridSize } from '../gridSize'

describe('GRID_PRESETS', () => {
  it("offers the four spec'd presets", () => {
    expect(GRID_PRESETS.map((p) => `${p.grid.width}x${p.grid.height}`)).toEqual([
      '5x7',
      '8x8',
      '8x16',
      '16x16',
    ])
  })
})

describe('validateGridSize', () => {
  it('accepts dimensions within the 3x3-32x32 bounds', () => {
    expect(validateGridSize({ width: 3, height: 3 })).toBeNull()
    expect(validateGridSize({ width: 32, height: 32 })).toBeNull()
    expect(validateGridSize({ width: 8, height: 16 })).toBeNull()
  })

  it('rejects a width or height below the 3x3 minimum', () => {
    expect(validateGridSize({ width: 2, height: 8 })).not.toBeNull()
    expect(validateGridSize({ width: 8, height: 2 })).not.toBeNull()
    expect(validateGridSize({ width: 0, height: 8 })).not.toBeNull()
    expect(validateGridSize({ width: 8, height: -1 })).not.toBeNull()
  })

  it('rejects a width or height above the 32x32 maximum', () => {
    expect(validateGridSize({ width: 33, height: 8 })).not.toBeNull()
    expect(validateGridSize({ width: 8, height: 33 })).not.toBeNull()
  })

  it('rejects non-integer dimensions', () => {
    expect(validateGridSize({ width: 8.5, height: 8 })).not.toBeNull()
    expect(validateGridSize({ width: 8, height: Number.NaN })).not.toBeNull()
  })

  it('exposes the bounds it validates against', () => {
    expect(GRID_SIZE_MIN).toBe(3)
    expect(GRID_SIZE_MAX).toBe(32)
  })
})
