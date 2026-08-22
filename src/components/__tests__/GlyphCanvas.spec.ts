import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import GlyphCanvas from '../GlyphCanvas.vue'
import { useFontProjectStore } from '@/stores/fontProject'

// Matches GlyphCanvas's <PixelGrid> usage: the 8x8 GRID_8X8 default grid at
// PixelGrid's own 32px default pixelSize.
const pixelSize = 32

function clientPointFor(row: number, col: number) {
  return { clientX: col * pixelSize + pixelSize / 2, clientY: row * pixelSize + pixelSize / 2 }
}

// happy-dom doesn't compute real layout, so stub the geometry PixelGrid
// reads to translate pointer position into grid coordinates -- same
// approach as PixelGrid.spec.ts, applied to the mounted grid element here.
function stubGridGeometry(wrapper: VueWrapper) {
  const el = wrapper.get('.pixel-grid').element
  el.getBoundingClientRect = vi.fn(() => ({
    left: 0,
    top: 0,
    right: 8 * pixelSize,
    bottom: 8 * pixelSize,
    width: 8 * pixelSize,
    height: 8 * pixelSize,
    x: 0,
    y: 0,
    toJSON: () => {},
  })) as typeof el.getBoundingClientRect
}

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
    fileInput.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }),
    )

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

describe('GlyphCanvas stroke-grouped undo/redo', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('undoes an entire multi-cell drag in a single Undo click', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    stubGridGeometry(wrapper)

    await wrapper
      .get('.pixel-grid')
      .trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.get('.pixel-grid').trigger('mousemove', { buttons: 1, ...clientPointFor(0, 1) })
    await wrapper.get('.pixel-grid').trigger('mousemove', { buttons: 1, ...clientPointFor(0, 2) })
    await wrapper.get('.pixel-grid').trigger('mouseup')

    expect(store.isPixelSet(0, 0)).toBe(true)
    expect(store.isPixelSet(0, 1)).toBe(true)
    expect(store.isPixelSet(0, 2)).toBe(true)

    await wrapper.get('[data-testid="undo-button"]').trigger('click')

    expect(store.isPixelSet(0, 0)).toBe(false)
    expect(store.isPixelSet(0, 1)).toBe(false)
    expect(store.isPixelSet(0, 2)).toBe(false)
    expect(store.canUndo).toBe(false)
  })

  it('redoes an entire dragged stroke in a single Redo click', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    stubGridGeometry(wrapper)

    await wrapper
      .get('.pixel-grid')
      .trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.get('.pixel-grid').trigger('mousemove', { buttons: 1, ...clientPointFor(0, 1) })
    await wrapper.get('.pixel-grid').trigger('mouseup')
    await wrapper.get('[data-testid="undo-button"]').trigger('click')

    await wrapper.get('[data-testid="redo-button"]').trigger('click')

    expect(store.isPixelSet(0, 0)).toBe(true)
    expect(store.isPixelSet(0, 1)).toBe(true)
    expect(store.canRedo).toBe(false)
  })

  it('still undoes a plain single click (no movement) in one step', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    stubGridGeometry(wrapper)

    await wrapper
      .get('.pixel-grid')
      .trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.get('.pixel-grid').trigger('mouseup')

    expect(store.isPixelSet(0, 0)).toBe(true)

    await wrapper.get('[data-testid="undo-button"]').trigger('click')

    expect(store.isPixelSet(0, 0)).toBe(false)
    expect(store.canUndo).toBe(false)
  })

  it('undoes a dragged stroke in one step via the Ctrl+Z shortcut', async () => {
    wrapper = mount(GlyphCanvas)
    const store = useFontProjectStore()
    stubGridGeometry(wrapper)

    await wrapper
      .get('.pixel-grid')
      .trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.get('.pixel-grid').trigger('mousemove', { buttons: 1, ...clientPointFor(0, 1) })
    await wrapper.get('.pixel-grid').trigger('mouseup')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))

    expect(store.isPixelSet(0, 0)).toBe(false)
    expect(store.isPixelSet(0, 1)).toBe(false)
    expect(store.canUndo).toBe(false)
  })
})
