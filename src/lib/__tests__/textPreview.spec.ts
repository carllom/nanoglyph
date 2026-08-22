import { describe, it, expect, vi } from 'vitest'
import { previewCanvasSize, drawPreviewText } from '../textPreview'
import type { Grid } from '../bitmap'

const grid: Grid = { width: 8, height: 8 }

function fakeCtx() {
  return {
    fillStyle: '',
    fillRect: vi.fn(),
  }
}

describe('previewCanvasSize', () => {
  it('is zero-width for empty text, with grid height', () => {
    expect(previewCanvasSize('', grid, 1)).toEqual({ width: 0, height: 8 })
  })

  it('sums glyph widths plus spacing between characters, none after the last', () => {
    expect(previewCanvasSize('AB', grid, 2)).toEqual({ width: 8 + 2 + 8, height: 8 })
  })

  it('has no spacing gaps for a single character', () => {
    expect(previewCanvasSize('A', grid, 5)).toEqual({ width: 8, height: 8 })
  })

  it('scales with spacing across multiple characters', () => {
    expect(previewCanvasSize('ABC', grid, 3)).toEqual({ width: 8 * 3 + 3 * 2, height: 8 })
  })

  it('counts a surrogate-pair character as one slot, not two', () => {
    // U+1F600 GRINNING FACE is a single code point but two UTF-16 units
    expect(previewCanvasSize('A\u{1F600}B', grid, 1)).toEqual({ width: 8 * 3 + 1 * 2, height: 8 })
  })
})

describe('drawPreviewText', () => {
  it('fills the off color across the full canvas before drawing glyphs', () => {
    const ctx = fakeCtx()
    const glyphSet = new Map<number, number[]>([[65, [0, 0, 0, 0, 0, 0, 0, 0]]])

    drawPreviewText(ctx, 'A', grid, glyphSet, 1)

    expect(ctx.fillRect).toHaveBeenNthCalledWith(1, 0, 0, 8, 8)
  })

  it('draws one 1x1 fillRect per set pixel, positioned by character offset', () => {
    const ctx = fakeCtx()
    // row 0 = 0b10000000 -> column 0 on
    const glyphSet = new Map<number, number[]>([
      [65, [0b10000000, 0, 0, 0, 0, 0, 0, 0]],
      [66, [0, 0, 0, 0, 0, 0, 0, 0b00000001]],
    ])

    drawPreviewText(ctx, 'AB', grid, glyphSet, 2)

    // background fill, then A's one on-pixel, then B's one on-pixel
    const rects = ctx.fillRect.mock.calls
    expect(rects).toContainEqual([0, 0, 1, 1])
    // B starts at x = 8 (glyph width) + 2 (spacing) = 10; its on pixel is
    // row 7, col 7 (LSB of the last row) -> x = 10 + 7, y = 7
    expect(rects).toContainEqual([17, 7, 1, 1])
  })

  it('renders unsupported code points as blank instead of throwing', () => {
    const ctx = fakeCtx()
    const glyphSet = new Map<number, number[]>()

    expect(() => drawPreviewText(ctx, '\n', grid, glyphSet, 1)).not.toThrow()
    // only the background fill happened, no glyph pixels
    expect(ctx.fillRect).toHaveBeenCalledTimes(1)
  })

  it('reserves one blank slot (not two) for a surrogate-pair character', () => {
    const ctx = fakeCtx()
    const glyphSet = new Map<number, number[]>([[65, [0b10000000, 0, 0, 0, 0, 0, 0, 0]]])

    // "grinning face" is outside the Character Set -> renders blank, but
    // as one glyph-width slot, so the following 'A' sits right after it.
    drawPreviewText(ctx, '\u{1F600}A', grid, glyphSet, 1)

    const rects = ctx.fillRect.mock.calls
    expect(rects).toContainEqual([0, 0, 17, 8])
    // A's on-pixel starts at originX = 1 * (8 + 1) = 9
    expect(rects).toContainEqual([9, 0, 1, 1])
  })

  it('does nothing but is safe for empty text', () => {
    const ctx = fakeCtx()
    const glyphSet = new Map<number, number[]>()

    drawPreviewText(ctx, '', grid, glyphSet, 1)

    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 0, 8)
  })
})
