import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import GlyphSelectionGrid from '../GlyphSelectionGrid.vue'
import { blankGlyph } from '@/lib/bitmap'

const grid = { width: 8, height: 8 }
const characterSet = [32, 33, 65, 66]

function glyphSetWithPixel(): Map<number, number[]> {
  const glyphSet = new Map(characterSet.map((code) => [code, blankGlyph(grid.height)]))
  glyphSet.set(65, [0b10000000, 0, 0, 0, 0, 0, 0, 0])
  return glyphSet
}

function mountGrid(currentCharCode = 32) {
  return mount(GlyphSelectionGrid, {
    props: {
      grid,
      characterSet,
      glyphSet: glyphSetWithPixel(),
      currentCharCode,
    },
  })
}

describe('GlyphSelectionGrid', () => {
  it('renders one tile per code point in the Character Set', () => {
    const wrapper = mountGrid()

    expect(wrapper.findAll('[data-testid="glyph-tile"]')).toHaveLength(characterSet.length)
  })

  it('shows the character and hex code for each tile', () => {
    const wrapper = mountGrid()

    const tileA = wrapper.get('[data-code="65"]')
    expect(tileA.text()).toContain('A')
    expect(tileA.text()).toContain('0x41')
  })

  it('highlights the tile matching currentCharCode', () => {
    const wrapper = mountGrid(65)

    expect(wrapper.get('[data-code="65"]').classes()).toContain('glyph-tile--current')
    expect(wrapper.get('[data-code="32"]').classes()).not.toContain('glyph-tile--current')
  })

  it('emits select with the clicked code', async () => {
    const wrapper = mountGrid()

    await wrapper.get('[data-code="66"]').trigger('click')

    expect(wrapper.emitted('select')).toEqual([[66]])
  })

  it('renders each thumbnail without interactive paint/erase handlers', () => {
    const wrapper = mountGrid()

    const tileA = wrapper.get('[data-code="65"]')
    expect(tileA.find('.pixel-grid--interactive').exists()).toBe(false)
  })
})
