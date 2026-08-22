import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { type Grid, blankGlyph, bitForColumn, isBitSet } from '@/lib/bitmap'
import { CHARACTER_SET_MIN, characterSetCodes } from '@/lib/characterSet'

export type { Grid }

// MVP scope: one fixed-size Grid shared by every Glyph. Multi-glyph Glyph
// Sets and undo/redo land in later tickets.
export const GRID_8X8: Grid = { width: 8, height: 8 }

export const useFontProjectStore = defineStore('fontProject', () => {
  const grid = ref<Grid>({ ...GRID_8X8 })

  // Character Set: the fixed range of code points (CONTEXT.md), each with
  // its own independent Glyph bitmap in the Glyph Set.
  const characterSet: number[] = characterSetCodes()
  const glyphSet = ref<Map<number, number[]>>(
    new Map(characterSet.map((code) => [code, blankGlyph(GRID_8X8.height)])),
  )
  const currentCharCode = ref<number>(characterSet[0] ?? CHARACTER_SET_MIN)

  const glyph = computed(
    () => glyphSet.value.get(currentCharCode.value) ?? blankGlyph(grid.value.height),
  )

  function isPixelSet(row: number, col: number): boolean {
    return isBitSet(glyph.value, grid.value, row, col)
  }

  function setPixel(row: number, col: number, on: boolean): void {
    if (row < 0 || row >= grid.value.height || col < 0 || col >= grid.value.width) return
    const bitmap = glyphSet.value.get(currentCharCode.value)
    if (!bitmap) return
    const bit = bitForColumn(grid.value.width, col)
    bitmap[row] = on ? (bitmap[row] ?? 0) | bit : (bitmap[row] ?? 0) & ~bit
  }

  function paintPixel(row: number, col: number): void {
    setPixel(row, col, true)
  }

  function erasePixel(row: number, col: number): void {
    setPixel(row, col, false)
  }

  function selectGlyph(code: number): void {
    if (!glyphSet.value.has(code)) return
    currentCharCode.value = code
  }

  function stepGlyph(delta: number): void {
    const index = characterSet.indexOf(currentCharCode.value)
    const nextIndex = (index + delta + characterSet.length) % characterSet.length
    currentCharCode.value = characterSet[nextIndex] ?? CHARACTER_SET_MIN
  }

  function nextGlyph(): void {
    stepGlyph(1)
  }

  function prevGlyph(): void {
    stepGlyph(-1)
  }

  return {
    grid,
    characterSet,
    glyphSet,
    currentCharCode,
    glyph,
    isPixelSet,
    setPixel,
    paintPixel,
    erasePixel,
    selectGlyph,
    nextGlyph,
    prevGlyph,
  }
})
