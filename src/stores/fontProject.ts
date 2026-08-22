import { defineStore } from 'pinia'
import { ref } from 'vue'
import { type Grid, blankGlyph, bitForColumn, isBitSet } from '@/lib/bitmap'

export type { Grid }

// MVP proof-of-stack scope: one fixed-size Grid, one Glyph. Character Set,
// multi-glyph Glyph Sets, and undo/redo land in later tickets.
export const GRID_8X8: Grid = { width: 8, height: 8 }

export const useFontProjectStore = defineStore('fontProject', () => {
  const grid = ref<Grid>({ ...GRID_8X8 })
  const glyph = ref<number[]>(blankGlyph(GRID_8X8.height))

  function isPixelSet(row: number, col: number): boolean {
    return isBitSet(glyph.value, grid.value, row, col)
  }

  function setPixel(row: number, col: number, on: boolean): void {
    if (row < 0 || row >= grid.value.height || col < 0 || col >= grid.value.width) return
    const bit = bitForColumn(grid.value.width, col)
    glyph.value[row] = on ? (glyph.value[row] ?? 0) | bit : (glyph.value[row] ?? 0) & ~bit
  }

  function paintPixel(row: number, col: number): void {
    setPixel(row, col, true)
  }

  function erasePixel(row: number, col: number): void {
    setPixel(row, col, false)
  }

  return { grid, glyph, isPixelSet, setPixel, paintPixel, erasePixel }
})
