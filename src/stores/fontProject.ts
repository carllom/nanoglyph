import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { type Grid, blankGlyph, bitForColumn, isBitSet } from '@/lib/bitmap'
import { CHARACTER_SET_MIN, characterSetCodes } from '@/lib/characterSet'
import { validateGridSize } from '@/lib/gridSize'
import type { ProjectState } from '@/lib/projectFile'

export type { Grid }

// MVP scope: one fixed-size Grid shared by every Glyph.
export const GRID_8X8: Grid = { width: 8, height: 8 }

// One pixel-mutation undo step: a single Glyph row before/after a setPixel
// call that actually changed it. Global (not per-Glyph) undo/redo is just a
// stack of these spanning the whole Font Project — selecting a different
// Glyph to edit is navigation, not an undoable step, so it never pushes one.
interface HistoryEntry {
  code: number
  row: number
  before: number
  after: number
}

// Character Set: the fixed range of code points (CONTEXT.md, fixed at
// project creation), each with its own independent Glyph bitmap in the
// Glyph Set.
const characterSet: number[] = characterSetCodes()

function blankGlyphSet(height: number): Map<number, number[]> {
  return new Map(characterSet.map((code) => [code, blankGlyph(height)]))
}

export const useFontProjectStore = defineStore('fontProject', () => {
  const name = ref<string>('')
  const hasProject = ref<boolean>(false)
  // Stable identity for the open Font Project, independent of its name —
  // this is what the persistence layer keys IndexedDB records by, so
  // multiple Font Projects can be saved (and told apart) at once. Not part
  // of ProjectState/the Project File format itself, which stays identity-
  // agnostic; the persistence layer pairs the two when it needs both.
  const currentProjectId = ref<string | null>(null)
  const grid = ref<Grid>({ ...GRID_8X8 })
  const glyphSet = ref<Map<number, number[]>>(blankGlyphSet(GRID_8X8.height))
  const currentCharCode = ref<number>(characterSet[0] ?? CHARACTER_SET_MIN)

  const undoStack = ref<HistoryEntry[]>([])
  const redoStack = ref<HistoryEntry[]>([])
  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  // Shared by createProject/restoreProject so "start editing this Font
  // Project" is one code path regardless of whether its Glyph Set is fresh
  // or came from an autosave: adopt the id/name/Grid/glyphs, reset history
  // and the current glyph, and mark a project as open.
  function loadState(id: string, newName: string, size: Grid, glyphs: Map<number, number[]>): void {
    currentProjectId.value = id
    name.value = newName
    grid.value = { ...size }
    glyphSet.value = glyphs
    currentCharCode.value = characterSet[0] ?? CHARACTER_SET_MIN
    undoStack.value = []
    redoStack.value = []
    hasProject.value = true
  }

  // Starts a new Font Project: a fresh blank Glyph Set at the chosen Grid
  // size, covering the full printable-ASCII Character Set, under a freshly
  // generated id. Returns false (making no changes) if the name or Grid is
  // invalid — callers get immediate feedback from validateGridSize/name
  // checks before ever reaching here, but the store re-validates rather
  // than trusting any caller blindly, matching setPixel's bounds-checking.
  function createProject(rawName: string, size: Grid): boolean {
    const trimmedName = rawName.trim()
    if (trimmedName.length === 0) return false
    if (validateGridSize(size) !== null) return false

    loadState(crypto.randomUUID(), trimmedName, size, blankGlyphSet(size.height))
    return true
  }

  // Adopts a previously-saved Font Project (from autosave or an imported
  // Project File) under its existing id. Unlike createProject, the caller
  // (persistence layer) has already decoded and validated the shape, so
  // this only needs to fill in a blank bitmap for any Character Set code
  // point the saved data doesn't have — the Character Set is fixed, so it
  // can't itself have grown or shrunk between saving and restoring.
  function restoreProject(id: string, state: ProjectState): void {
    const glyphs = new Map(
      characterSet.map((code) => [code, state.glyphSet.get(code) ?? blankGlyph(state.grid.height)]),
    )
    loadState(id, state.name, state.grid, glyphs)
  }

  const glyph = computed(
    () => glyphSet.value.get(currentCharCode.value) ?? blankGlyph(grid.value.height),
  )

  // The current Font Project as a ProjectState, for anything that needs to
  // encode it (autosave, explicit export) — one definition of "what does the
  // store's state look like as a ProjectState" shared by both.
  const projectState = computed<ProjectState>(() => ({
    name: name.value,
    grid: grid.value,
    characterSet,
    glyphSet: glyphSet.value,
  }))

  function isPixelSet(row: number, col: number): boolean {
    return isBitSet(glyph.value, grid.value, row, col)
  }

  function setPixel(row: number, col: number, on: boolean): void {
    if (row < 0 || row >= grid.value.height || col < 0 || col >= grid.value.width) return
    const bitmap = glyphSet.value.get(currentCharCode.value)
    if (!bitmap) return
    const bit = bitForColumn(grid.value.width, col)
    const before = bitmap[row] ?? 0
    const after = on ? before | bit : before & ~bit
    if (after === before) return
    bitmap[row] = after
    undoStack.value.push({ code: currentCharCode.value, row, before, after })
    redoStack.value = []
  }

  // Shared by undo/redo so the two can't drift into asymmetric behavior:
  // pop an entry off `from`, apply either its before or after value, switch
  // to the Glyph it belongs to, then move it onto `to` for the reverse step.
  function stepHistory(
    from: HistoryEntry[],
    to: HistoryEntry[],
    valueOf: (entry: HistoryEntry) => number,
  ): void {
    const entry = from.pop()
    if (!entry) return
    const bitmap = glyphSet.value.get(entry.code)
    if (bitmap) bitmap[entry.row] = valueOf(entry)
    currentCharCode.value = entry.code
    to.push(entry)
  }

  function undo(): void {
    stepHistory(undoStack.value, redoStack.value, (entry) => entry.before)
  }

  function redo(): void {
    stepHistory(redoStack.value, undoStack.value, (entry) => entry.after)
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
    name,
    hasProject,
    currentProjectId,
    createProject,
    restoreProject,
    grid,
    characterSet,
    glyphSet,
    currentCharCode,
    glyph,
    projectState,
    isPixelSet,
    setPixel,
    paintPixel,
    erasePixel,
    selectGlyph,
    nextGlyph,
    prevGlyph,
    canUndo,
    canRedo,
    undo,
    redo,
  }
})
