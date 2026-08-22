import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import GlyphCanvas from '../GlyphCanvas.vue'
import { useFontProjectStore } from '@/stores/fontProject'

describe('GlyphCanvas navigation', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    // Each mount registers a window 'keydown' listener (removed in
    // onUnmounted); without this, later tests' keydown dispatches would
    // also be handled by every earlier test's now-orphaned instance.
    wrapper?.unmount()
  })

  it('shows the currently-edited code point', () => {
    wrapper = mount(GlyphCanvas)

    expect(wrapper.get('[data-testid="current-glyph-label"]').text()).toContain('0x20')
  })

  it('steps to the next/prev glyph via on-screen buttons', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    await wrapper.get('[aria-label="Next glyph"]').trigger('click')
    expect(store.currentCharCode).toBe(33)

    await wrapper.get('[aria-label="Previous glyph"]').trigger('click')
    expect(store.currentCharCode).toBe(32)
  })

  it('steps to the next/prev glyph via arrow-key shortcuts', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(store.currentCharCode).toBe(33)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    expect(store.currentCharCode).toBe(32)
  })

  it('ignores the arrow-key shortcut while a text field has focus, so the text cursor moves instead', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))

    expect(store.currentCharCode).toBe(32)
    document.body.removeChild(input)
  })
})

describe('GlyphCanvas undo/redo', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('disables the Undo/Redo buttons until there is history to step through', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    expect(wrapper.get('[data-testid="undo-button"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-testid="redo-button"]').attributes('disabled')).toBeDefined()

    store.paintPixel(0, 0)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-testid="undo-button"]').attributes('disabled')).toBeUndefined()
  })

  it('steps the store history back/forward via the Undo/Redo buttons', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    await wrapper.vm.$nextTick()

    await wrapper.get('[data-testid="undo-button"]').trigger('click')
    expect(store.isPixelSet(0, 0)).toBe(false)
    expect(wrapper.get('[data-testid="redo-button"]').attributes('disabled')).toBeUndefined()

    await wrapper.get('[data-testid="redo-button"]').trigger('click')
    expect(store.isPixelSet(0, 0)).toBe(true)
  })

  it('ignores an AltGr chord, which several European keyboard layouts report as ctrlKey+altKey', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, altKey: true }))

    expect(store.isPixelSet(0, 0)).toBe(true)
  })

  it('undoes/redoes via Ctrl+Z / Ctrl+Y keyboard shortcuts', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
    expect(store.isPixelSet(0, 0)).toBe(false)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true }))
    expect(store.isPixelSet(0, 0)).toBe(true)
  })

  it('undoes/redoes via the Ctrl+Shift+Z redo shortcut too', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    store.paintPixel(0, 0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
    expect(store.isPixelSet(0, 0)).toBe(false)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))
    expect(store.isPixelSet(0, 0)).toBe(true)
  })

  it('ignores the undo shortcut while a text field has focus, so native text-undo is not hijacked', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    store.paintPixel(0, 0)

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))

    expect(store.isPixelSet(0, 0)).toBe(true)
    document.body.removeChild(input)
  })

  it('does not ignore the undo shortcut just because a non-text input (e.g. a file input) has focus', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    store.paintPixel(0, 0)

    // The hidden file input behind "Import Project File" can hold focus
    // (whether a file is picked or the native dialog is cancelled) without
    // having any text-editing behavior of its own to protect.
    const fileInput = document.createElement('input')
    fileInput.type = 'file'
    document.body.appendChild(fileInput)
    fileInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))

    expect(store.isPixelSet(0, 0)).toBe(false)
    document.body.removeChild(fileInput)
  })

  it('is a safe no-op when the undo/redo shortcut is pressed with no history', () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()

    expect(() =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true })),
    ).not.toThrow()
    expect(() =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true })),
    ).not.toThrow()
    expect(store.canUndo).toBe(false)
    expect(store.canRedo).toBe(false)
  })
})
