import type { Grid } from '@/lib/bitmap'

export const GRID_SIZE_MIN = 3
export const GRID_SIZE_MAX = 32

export interface GridPreset {
  label: string
  grid: Grid
}

export const GRID_PRESETS: GridPreset[] = [
  { label: '5x7', grid: { width: 5, height: 7 } },
  { label: '8x8', grid: { width: 8, height: 8 } },
  { label: '8x16', grid: { width: 8, height: 16 } },
  { label: '16x16', grid: { width: 16, height: 16 } },
]

function isValidDimension(n: number): boolean {
  return Number.isInteger(n) && n >= GRID_SIZE_MIN && n <= GRID_SIZE_MAX
}

// Returns null when valid, or a human-readable error message otherwise.
export function validateGridSize(grid: Grid): string | null {
  if (!isValidDimension(grid.width) || !isValidDimension(grid.height)) {
    return `Width and height must be whole numbers between ${GRID_SIZE_MIN} and ${GRID_SIZE_MAX}.`
  }
  return null
}
