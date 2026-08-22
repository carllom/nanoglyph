import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import GlyphCanvas from '../GlyphCanvas.vue'
import { useFontProjectStore } from '@/stores/fontProject'

describe('GlyphCanvas navigation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows the currently-edited code point', () => {
    const wrapper = mount(GlyphCanvas)

    expect(wrapper.get('[data-testid="current-glyph-label"]').text()).toContain('0x20')
  })

  it('steps to the next/prev glyph via on-screen buttons', async () => {
    const wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    await wrapper.get('[aria-label="Next glyph"]').trigger('click')
    expect(store.currentCharCode).toBe(33)

    await wrapper.get('[aria-label="Previous glyph"]').trigger('click')
    expect(store.currentCharCode).toBe(32)
  })

  it('steps to the next/prev glyph via arrow-key shortcuts', async () => {
    mount(GlyphCanvas)
    const store = useFontProjectStore()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(store.currentCharCode).toBe(33)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    expect(store.currentCharCode).toBe(32)
  })
})
