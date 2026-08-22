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
})
