import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { type Grid, blankGlyph, bitForColumn, isBitSet } from '@/lib/bitmap'
import { CHARACTER_SET_MIN, characterSetCodes } from '@/lib/characterSet'
import { validateGridSize } from '@/lib/gridSize'
import type { ProjectState } from '@/lib/projectFile'

export type { Grid }

// MVP scope: one fixed-size Grid shared by every Glyph.
export const GRID_8X8: Grid = { width: 8, height: 8 }

// One pixel-mutation edit: a single Glyph row before/after a setPixel call
// that actually changed it.
interface HistoryEntry {
  code: number
  row: number
  before: number
  after: number
}

// One undo/redo step: every HistoryEntry made during a single Stroke (a
// mouse-down-to-mouse-up paint/erase gesture — see beginStroke/endStroke —
// or, for any edit made outside of one, that edit by itself). Global (not
// per-Glyph) undo/redo is just a stack of these spanning the whole Font
// Project — selecting a different Glyph to edit is navigation, not an
// undoable step, so it never pushes one.
type Stroke = HistoryEntry[]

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

  const undoStack = ref<Stroke[]>([])
  const redoStack = ref<Stroke[]>([])
  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)
  // The Stroke currently being built by beginStroke/setPixel/endStroke, or
  // null when no Stroke is open (every setPixel call is then its own
  // one-entry Stroke). Plain `let`, not a ref: nothing reactive needs to
  // observe "is a Stroke open" — canUndo/canRedo already cover what the UI
  // needs.
  let activeStroke: Stroke | null = null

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
    activeStroke = null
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
    const entry: HistoryEntry = { code: currentCharCode.value, row, before, after }
    if (activeStroke) {
      // Pushed lazily, on the Stroke's first real entry, so a Stroke that
      // never produces a real edit (e.g. a click-drag entirely over
      // already-painted pixels) never leaves a phantom empty group on the
      // stack — which would otherwise make canUndo true with nothing
      // meaningful to undo.
      if (activeStroke.length === 0) undoStack.value.push(activeStroke)
      activeStroke.push(entry)
    } else {
      undoStack.value.push([entry])
    }
    redoStack.value = []
  }

  // Shared by undo/redo so the two can't drift into asymmetric behavior: pop
  // the top Stroke off `from`, apply every entry's value to move the Glyph
  // Set to that point in history, then move the whole Stroke onto `to` for
  // the reverse step. A Stroke's entries are walked in `direction` order:
  // undo (-1) walks backward, so on a row a single Stroke edited more than
  // once, the *earliest* edit's `before` wins, restoring the true
  // pre-Stroke value; redo (1) walks forward, so the *latest* edit's
  // `after` wins, matching how the Stroke was actually painted — getting
  // this backward only breaks a Stroke that touches the same row twice, so
  // it's easy to miss without this note. No-ops while a Stroke is in
  // progress (activeStroke !== null): normal UI usage can't reach undo/redo
  // mid-drag, but a stray call must not be allowed to split an in-progress
  // gesture in two.
  function stepHistory(
    from: Stroke[],
    to: Stroke[],
    direction: 1 | -1,
    valueOf: (entry: HistoryEntry) => number,
  ): void {
    if (activeStroke !== null) return
    const stroke = from.pop()
    if (!stroke) return
    const ordered = direction === 1 ? stroke : [...stroke].reverse()
    for (const entry of ordered) {
      const bitmap = glyphSet.value.get(entry.code)
      if (bitmap) bitmap[entry.row] = valueOf(entry)
      currentCharCode.value = entry.code
    }
    to.push(stroke)
  }

  function undo(): void {
    stepHistory(undoStack.value, redoStack.value, -1, (entry) => entry.before)
  }

  function redo(): void {
    stepHistory(redoStack.value, undoStack.value, 1, (entry) => entry.after)
  }

  // Opens a Stroke: subsequent setPixel edits (until endStroke) are grouped
  // into one undo/redo step instead of one each. Calling it again before
  // endStroke simply starts a fresh group — any entries already pushed
  // under the previous one are unaffected, already sitting on undoStack as
  // a complete group.
  function beginStroke(): void {
    activeStroke = []
  }

  // Closes the currently-open Stroke, if any, so the next setPixel call (if
  // any) starts a new undo/redo step of its own rather than joining this
  // one. Safe to call with no Stroke open.
  function endStroke(): void {
    activeStroke = null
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
    beginStroke,
    endStroke,
  }
})
