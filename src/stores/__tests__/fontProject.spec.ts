import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useFontProjectStore } from '../fontProject'

describe('fontProject store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts with a fixed 8x8 grid and a blank glyph', () => {
    const store = useFontProjectStore()

    expect(store.grid).toEqual({ width: 8, height: 8 })
    expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        expect(store.isPixelSet(row, col)).toBe(false)
      }
    }
  })

  it('paintPixel sets a single pixel without affecting others', () => {
    const store = useFontProjectStore()

    store.paintPixel(2, 3)

    expect(store.isPixelSet(2, 3)).toBe(true)
    expect(store.isPixelSet(2, 4)).toBe(false)
    expect(store.isPixelSet(1, 3)).toBe(false)
  })

  it('encodes columns as bits from the left (MSB = column 0)', () => {
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    expect(store.glyph[0]).toBe(0b10000000)

    store.paintPixel(0, 7)
    expect(store.glyph[0]).toBe(0b10000001)

    store.paintPixel(0, 1)
    expect(store.glyph[0]).toBe(0b11000001)
  })

  it('erasePixel clears a previously painted pixel', () => {
    const store = useFontProjectStore()

    store.paintPixel(4, 4)
    expect(store.isPixelSet(4, 4)).toBe(true)

    store.erasePixel(4, 4)
    expect(store.isPixelSet(4, 4)).toBe(false)
    expect(store.glyph[4]).toBe(0)
  })

  it('is idempotent: painting twice or erasing an unset pixel is a no-op', () => {
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    store.paintPixel(0, 0)
    expect(store.glyph[0]).toBe(0b10000000)

    store.erasePixel(5, 5)
    expect(store.glyph[5]).toBe(0)
  })

  it('leaves other rows untouched when painting', () => {
    const store = useFontProjectStore()

    store.paintPixel(3, 0)

    expect(store.glyph).toEqual([0, 0, 0, 0b10000000, 0, 0, 0, 0])
  })

  it('ignores out-of-bounds coordinates without throwing', () => {
    const store = useFontProjectStore()

    expect(() => store.paintPixel(-1, 0)).not.toThrow()
    expect(() => store.paintPixel(0, -1)).not.toThrow()
    expect(() => store.paintPixel(8, 0)).not.toThrow()
    expect(() => store.paintPixel(0, 8)).not.toThrow()

    expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('isPixelSet returns false for out-of-bounds coordinates without throwing', () => {
    const store = useFontProjectStore()

    expect(store.isPixelSet(-1, 0)).toBe(false)
    expect(store.isPixelSet(0, -1)).toBe(false)
    expect(store.isPixelSet(8, 0)).toBe(false)
    expect(store.isPixelSet(0, 20)).toBe(false)
  })

  describe('Character Set and Glyph Set', () => {
    it('covers printable ASCII 32-126, one code per Glyph', () => {
      const store = useFontProjectStore()

      expect(store.characterSet).toHaveLength(95)
      expect(store.characterSet[0]).toBe(32)
      expect(store.characterSet[store.characterSet.length - 1]).toBe(126)
      expect(store.glyphSet.size).toBe(95)
    })

    it('starts on the first code point in the Character Set', () => {
      const store = useFontProjectStore()

      expect(store.currentCharCode).toBe(32)
    })

    it('gives every code point its own independent blank Glyph', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      store.selectGlyph(65)

      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

      store.selectGlyph(32)
      expect(store.glyph[0]).toBe(0b10000000)
    })

    it('selectGlyph switches the current Glyph and ignores codes outside the Character Set', () => {
      const store = useFontProjectStore()

      store.selectGlyph(65)
      expect(store.currentCharCode).toBe(65)

      store.selectGlyph(9999)
      expect(store.currentCharCode).toBe(65)
    })

    it('nextGlyph/prevGlyph step through the Character Set in order and wrap around', () => {
      const store = useFontProjectStore()

      store.nextGlyph()
      expect(store.currentCharCode).toBe(33)

      store.prevGlyph()
      expect(store.currentCharCode).toBe(32)

      store.prevGlyph()
      expect(store.currentCharCode).toBe(126)

      store.selectGlyph(126)
      store.nextGlyph()
      expect(store.currentCharCode).toBe(32)
    })
  })

  describe('undo/redo', () => {
    it('starts with nothing to undo or redo', () => {
      const store = useFontProjectStore()

      expect(store.canUndo).toBe(false)
      expect(store.canRedo).toBe(false)
    })

    it('undo reverses the last edit and redo re-applies it', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      expect(store.isPixelSet(0, 0)).toBe(true)
      expect(store.canUndo).toBe(true)

      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(false)
      expect(store.canUndo).toBe(false)
      expect(store.canRedo).toBe(true)

      store.redo()
      expect(store.isPixelSet(0, 0)).toBe(true)
      expect(store.canRedo).toBe(false)
    })

    it('undo() and redo() are safe no-ops when there is nothing to undo/redo', () => {
      const store = useFontProjectStore()

      expect(() => store.undo()).not.toThrow()
      expect(() => store.redo()).not.toThrow()
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    })

    it('steps back through multiple edits on one glyph in reverse order', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      store.paintPixel(0, 1)
      store.paintPixel(1, 0)

      store.undo()
      expect(store.glyph).toEqual([0b11000000, 0, 0, 0, 0, 0, 0, 0])

      store.undo()
      expect(store.glyph).toEqual([0b10000000, 0, 0, 0, 0, 0, 0, 0])

      store.undo()
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

      expect(store.canUndo).toBe(false)
    })

    it('an idempotent edit (no actual state change) does not create an undo step', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      store.paintPixel(0, 0) // already on: no-op, per setPixel's existing idempotence
      expect(store.canUndo).toBe(true)

      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(false)
      expect(store.canUndo).toBe(false) // only one real edit happened
    })

    it('a new edit after undo clears the redo history', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      store.undo()
      expect(store.canRedo).toBe(true)

      store.paintPixel(1, 1)
      expect(store.canRedo).toBe(false)
      store.redo() // no-op: redo history was discarded
      expect(store.isPixelSet(0, 0)).toBe(false)
      expect(store.isPixelSet(1, 1)).toBe(true)
    })

    it('history is scoped to the whole Font Project: switching glyphs does not reset it', () => {
      const store = useFontProjectStore()

      store.selectGlyph(65) // 'A'
      store.paintPixel(0, 0)

      store.selectGlyph(66) // 'B' — mere navigation, not an undoable step
      expect(store.canUndo).toBe(true)

      store.undo()
      // undoing across a glyph switch should still find A's edit
      expect(store.currentCharCode).toBe(65)
      expect(store.isPixelSet(0, 0)).toBe(false)
    })

    it('undoing/redoing across glyphs steps back and forward in the correct order, switching the current glyph to match', () => {
      const store = useFontProjectStore()

      store.selectGlyph(65) // 'A'
      store.paintPixel(0, 0) // A: edit 1

      store.selectGlyph(66) // 'B'
      store.paintPixel(0, 0) // B: edit 2

      // undo steps back through B's edit, then A's edit, in that order
      store.undo()
      expect(store.currentCharCode).toBe(66)
      expect(store.glyphSet.get(66)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

      store.undo()
      expect(store.currentCharCode).toBe(65)
      expect(store.glyphSet.get(65)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

      expect(store.canUndo).toBe(false)

      // redo replays them forward, in the same order they were made
      store.redo()
      expect(store.currentCharCode).toBe(65)
      expect(store.glyphSet.get(65)![0]).toBe(0b10000000)

      store.redo()
      expect(store.currentCharCode).toBe(66)
      expect(store.glyphSet.get(66)![0]).toBe(0b10000000)

      expect(store.canRedo).toBe(false)
    })
  })

  describe('Stroke grouping', () => {
    it('groups every edit between beginStroke and endStroke into one undo step', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.paintPixel(0, 1)
      store.paintPixel(1, 0)
      store.endStroke()

      store.undo()
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
      expect(store.canUndo).toBe(false)
    })

    it('redo re-applies a whole Stroke in one step', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.paintPixel(0, 1)
      store.paintPixel(1, 0)
      store.endStroke()

      store.undo()
      store.redo()

      expect(store.glyph).toEqual([0b11000000, 0b10000000, 0, 0, 0, 0, 0, 0])
      expect(store.canRedo).toBe(false)
    })

    it('two back-to-back Strokes undo independently, most recent first', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.endStroke()

      store.beginStroke()
      store.paintPixel(1, 0)
      store.paintPixel(1, 1)
      store.endStroke()

      store.undo()
      expect(store.glyph).toEqual([0b10000000, 0, 0, 0, 0, 0, 0, 0])

      store.undo()
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
      expect(store.canUndo).toBe(false)
    })

    it('undoing a Stroke that touches the same row twice restores the true pre-Stroke value', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0) // row 0: 0 -> 0b10000000
      store.paintPixel(0, 1) // row 0: 0b10000000 -> 0b11000000
      store.endStroke()

      store.undo()
      expect(store.glyph[0]).toBe(0)
    })

    it('redoing a Stroke that touches the same row twice re-applies the final value', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.paintPixel(0, 1)
      store.endStroke()

      store.undo()
      store.redo()
      expect(store.glyph[0]).toBe(0b11000000)
    })

    it('only real edits are grouped: a no-op edit inside a Stroke does not add an extra undo step', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.paintPixel(0, 0) // already on: no-op
      store.endStroke()

      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(false)
      expect(store.canUndo).toBe(false)
    })

    it('an empty Stroke (no real edits) leaves canUndo unchanged', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.endStroke()
      expect(store.canUndo).toBe(false)

      // a Stroke containing only no-op edits behaves the same way
      store.beginStroke()
      store.paintPixel(0, 0) // real edit
      store.paintPixel(0, 0) // no-op: already on
      store.endStroke()
      expect(store.canUndo).toBe(true)

      store.undo()
      expect(store.canUndo).toBe(false)

      // a Stroke of pure no-ops (nothing to undo) leaves the stack untouched
      store.beginStroke()
      store.erasePixel(0, 0) // already off: no-op
      store.endStroke()
      expect(store.canUndo).toBe(false)
    })

    it('undo() and redo() are no-ops while a Stroke is still in progress', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)

      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(true)

      store.endStroke()
      store.undo()
      store.redo()

      store.beginStroke()
      store.paintPixel(1, 1)
      store.redo() // no-op: mid-Stroke
      expect(store.isPixelSet(1, 1)).toBe(true)
      store.endStroke()
    })

    it('endStroke with nothing active is a safe no-op', () => {
      const store = useFontProjectStore()

      expect(() => store.endStroke()).not.toThrow()

      store.paintPixel(0, 0)
      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(false)
    })

    it('re-calling beginStroke without an intervening endStroke closes the prior group', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)
      store.beginStroke() // starts a fresh group; the first edit is already committed
      store.paintPixel(0, 1)
      store.endStroke()

      store.undo()
      expect(store.glyph[0]).toBe(0b10000000)

      store.undo()
      expect(store.glyph[0]).toBe(0)
      expect(store.canUndo).toBe(false)
    })

    it('a Stroke spanning two glyphs undoes both bitmaps correctly in one step', () => {
      const store = useFontProjectStore()

      store.selectGlyph(65) // 'A'
      store.beginStroke()
      store.paintPixel(0, 0)
      store.selectGlyph(66) // 'B' — e.g. a keyboard glyph-switch mid-drag
      store.paintPixel(0, 0)
      store.endStroke()

      store.undo()
      expect(store.glyphSet.get(65)![0]).toBe(0)
      expect(store.glyphSet.get(66)![0]).toBe(0)
      expect(store.canUndo).toBe(false)
    })

    it('starting a new project mid-Stroke resets the active Stroke so the next edit starts fresh', () => {
      const store = useFontProjectStore()

      store.beginStroke()
      store.paintPixel(0, 0)

      store.createProject('Fresh Start', { width: 8, height: 8 })
      store.paintPixel(0, 0)

      store.undo()
      expect(store.isPixelSet(0, 0)).toBe(false)
      expect(store.canUndo).toBe(false)
    })
  })

  describe('createProject', () => {
    it('has no project until createProject succeeds', () => {
      const store = useFontProjectStore()

      expect(store.hasProject).toBe(false)
    })

    it('sets the name, Grid, and a full blank ASCII Character Set on success', () => {
      const store = useFontProjectStore()

      const ok = store.createProject('My Font', { width: 5, height: 7 })

      expect(ok).toBe(true)
      expect(store.hasProject).toBe(true)
      expect(store.name).toBe('My Font')
      expect(store.grid).toEqual({ width: 5, height: 7 })
      expect(store.characterSet).toHaveLength(95)
      expect(store.glyphSet.size).toBe(95)
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0])
      expect(store.currentCharCode).toBe(store.characterSet[0])
    })

    it('generates a fresh id for each new project', () => {
      const store = useFontProjectStore()

      store.createProject('First', { width: 8, height: 8 })
      const firstId = store.currentProjectId
      store.createProject('Second', { width: 8, height: 8 })

      expect(firstId).toEqual(expect.any(String))
      expect(store.currentProjectId).toEqual(expect.any(String))
      expect(store.currentProjectId).not.toBe(firstId)
    })

    it('trims surrounding whitespace from the name', () => {
      const store = useFontProjectStore()

      store.createProject('  My Font  ', { width: 8, height: 8 })

      expect(store.name).toBe('My Font')
    })

    it('rejects a blank or whitespace-only name, leaving hasProject false', () => {
      const store = useFontProjectStore()

      expect(store.createProject('', { width: 8, height: 8 })).toBe(false)
      expect(store.createProject('   ', { width: 8, height: 8 })).toBe(false)
      expect(store.hasProject).toBe(false)
    })

    it('rejects a Grid outside the 3x3-32x32 bounds, leaving hasProject false', () => {
      const store = useFontProjectStore()

      expect(store.createProject('My Font', { width: 2, height: 8 })).toBe(false)
      expect(store.createProject('My Font', { width: 8, height: 33 })).toBe(false)
      expect(store.hasProject).toBe(false)
    })

    it('discards prior edits and undo/redo history', () => {
      const store = useFontProjectStore()

      store.paintPixel(0, 0)
      expect(store.canUndo).toBe(true)

      store.createProject('Fresh Start', { width: 8, height: 8 })

      expect(store.canUndo).toBe(false)
      expect(store.canRedo).toBe(false)
      expect(store.glyph).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    })
  })

  describe('restoreProject', () => {
    it('adopts the given id, name, Grid, and glyph bitmaps, and sets hasProject', () => {
      const store = useFontProjectStore()

      store.restoreProject('project-1', {
        name: 'Restored Font',
        grid: { width: 5, height: 7 },
        characterSet: store.characterSet,
        glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7]]]),
      })

      expect(store.hasProject).toBe(true)
      expect(store.currentProjectId).toBe('project-1')
      expect(store.name).toBe('Restored Font')
      expect(store.grid).toEqual({ width: 5, height: 7 })
      expect(store.glyphSet.get(65)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    it('fills in a blank bitmap for any Character Set code point missing from the restored data', () => {
      const store = useFontProjectStore()

      store.restoreProject('project-1', {
        name: 'Partial',
        grid: { width: 8, height: 8 },
        characterSet: store.characterSet,
        glyphSet: new Map([[65, [1, 0, 0, 0, 0, 0, 0, 0]]]),
      })

      expect(store.glyphSet.size).toBe(95)
      expect(store.glyphSet.get(32)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    })

    it('discards any prior undo/redo history and resets the current glyph', () => {
      const store = useFontProjectStore()

      store.selectGlyph(66)
      store.paintPixel(0, 0)
      expect(store.canUndo).toBe(true)

      store.restoreProject('project-1', {
        name: 'Restored',
        grid: { width: 8, height: 8 },
        characterSet: store.characterSet,
        glyphSet: new Map(),
      })

      expect(store.canUndo).toBe(false)
      expect(store.currentCharCode).toBe(store.characterSet[0])
    })
  })

  describe('dirty / lastEditedAt', () => {
    it('a brand-new project starts dirty (never synced to a file) with no edits yet', () => {
      const store = useFontProjectStore()

      store.createProject('My Font', { width: 8, height: 8 })

      expect(store.dirty).toBe(true)
      expect(store.lastEditedAt).toBeNull()
    })

    it('a real bitmap edit marks dirty and stamps lastEditedAt', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })
      store.markSynced()

      store.paintPixel(0, 0)

      expect(store.dirty).toBe(true)
      expect(store.lastEditedAt).toEqual(expect.any(Number))
    })

    it('a no-op edit does not touch dirty or lastEditedAt', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })
      store.markSynced()

      store.erasePixel(0, 0) // already off: no-op

      expect(store.dirty).toBe(false)
      expect(store.lastEditedAt).toBeNull()
    })

    it('undo and redo both mark dirty, since they mutate real bitmap content', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })
      store.paintPixel(0, 0)
      store.markSynced()

      store.undo()
      expect(store.dirty).toBe(true)

      store.markSynced()
      store.redo()
      expect(store.dirty).toBe(true)
    })

    it('markSynced clears dirty but leaves lastEditedAt untouched', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })
      store.paintPixel(0, 0)
      const editedAt = store.lastEditedAt

      store.markSynced()

      expect(store.dirty).toBe(false)
      expect(store.lastEditedAt).toBe(editedAt)
    })

    it('seedSyncStatus sets both fields directly', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })

      store.seedSyncStatus(false, 12345)

      expect(store.dirty).toBe(false)
      expect(store.lastEditedAt).toBe(12345)
    })

    it('createProject and restoreProject reset dirty/lastEditedAt to fresh defaults', () => {
      const store = useFontProjectStore()
      store.createProject('First', { width: 8, height: 8 })
      store.paintPixel(0, 0)
      store.markSynced()

      store.createProject('Second', { width: 8, height: 8 })
      expect(store.dirty).toBe(true)
      expect(store.lastEditedAt).toBeNull()

      store.paintPixel(0, 0)
      store.restoreProject('project-1', {
        name: 'Restored',
        grid: { width: 8, height: 8 },
        characterSet: store.characterSet,
        glyphSet: new Map(),
      })
      expect(store.dirty).toBe(true)
      expect(store.lastEditedAt).toBeNull()
    })
  })

  describe('renameProject', () => {
    it('renames the currently open project', () => {
      const store = useFontProjectStore()
      store.createProject('Original', { width: 8, height: 8 })

      const ok = store.renameProject('Renamed')

      expect(ok).toBe(true)
      expect(store.name).toBe('Renamed')
    })

    it('trims whitespace and rejects a blank name, leaving the name unchanged', () => {
      const store = useFontProjectStore()
      store.createProject('Original', { width: 8, height: 8 })

      expect(store.renameProject('  Padded  ')).toBe(true)
      expect(store.name).toBe('Padded')

      expect(store.renameProject('   ')).toBe(false)
      expect(store.name).toBe('Padded')
    })
  })

  describe('closeProject', () => {
    it('returns to the no-project-open state', () => {
      const store = useFontProjectStore()
      store.createProject('My Font', { width: 8, height: 8 })
      store.paintPixel(0, 0)

      store.closeProject()

      expect(store.hasProject).toBe(false)
      expect(store.currentProjectId).toBeNull()
      expect(store.canUndo).toBe(false)
    })
  })
})
