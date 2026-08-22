import { type Grid, isBitSet } from '@/lib/bitmap'

export interface CanvasSize {
  width: number
  height: number
}

export interface PreviewColors {
  on: string
  off: string
}

export const DEFAULT_COLORS: PreviewColors = { on: '#111111', off: '#ffffff' }

export interface PreviewCtx {
  fillStyle: string | CanvasGradient | CanvasPattern
  fillRect(x: number, y: number, width: number, height: number): void
}

// One slot per Unicode code point, not per UTF-16 code unit, so a character
// outside the Basic Multilingual Plane (a surrogate pair) still reserves
// exactly one glyph-width slot instead of two.
function charsOf(text: string): string[] {
  return Array.from(text)
}

// Native pixel size of the rendered text: one bitmap pixel per canvas
// pixel, so callers scale the canvas element itself for zoom levels.
export function previewCanvasSize(text: string, grid: Grid, spacing: number): CanvasSize {
  const chars = charsOf(text)
  if (chars.length === 0) return { width: 0, height: grid.height }
  const width = chars.length * grid.width + (chars.length - 1) * spacing
  return { width, height: grid.height }
}

export function drawPreviewText(
  ctx: PreviewCtx,
  text: string,
  grid: Grid,
  glyphSet: Map<number, number[]>,
  spacing: number,
  colors: PreviewColors = DEFAULT_COLORS,
): void {
  const chars = charsOf(text)
  const { width, height } = previewCanvasSize(text, grid, spacing)

  ctx.fillStyle = colors.off
  ctx.fillRect(0, 0, width, height)

  ctx.fillStyle = colors.on
  for (let i = 0; i < chars.length; i++) {
    const code = chars[i]!.codePointAt(0) ?? 0
    const bitmap = glyphSet.get(code)
    if (!bitmap) continue

    const originX = i * (grid.width + spacing)
    for (let row = 0; row < grid.height; row++) {
      for (let col = 0; col < grid.width; col++) {
        if (isBitSet(bitmap, grid, row, col)) {
          ctx.fillRect(originX + col, row, 1, 1)
        }
      }
    }
  }
}
