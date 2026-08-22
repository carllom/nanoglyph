export interface Grid {
  width: number
  height: number
}

export function blankGlyph(height: number): number[] {
  return new Array(height).fill(0)
}

export function bitForColumn(width: number, col: number): number {
  return 1 << (width - 1 - col)
}

export function isBitSet(bitmap: number[], grid: Grid, row: number, col: number): boolean {
  if (row < 0 || row >= grid.height || col < 0 || col >= grid.width) return false
  const rowMask = bitmap[row] ?? 0
  return (rowMask & bitForColumn(grid.width, col)) !== 0
}
