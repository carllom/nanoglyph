import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import Preview from '../PreviewPanel.vue'
import { useFontProjectStore } from '@/stores/fontProject'

describe('Preview', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders four canvases, one per zoom level 1x-4x', () => {
    const wrapper = mount(Preview)

    const scales = wrapper.findAll('[data-testid="preview-scale"]')
    expect(scales).toHaveLength(4)
    expect(scales.map((s) => s.get('.preview__scale-label').text())).toEqual([
      '1x',
      '2x',
      '3x',
      '4x',
    ])
  })

  it('every zoom level renders the same preview text', async () => {
    const wrapper = mount(Preview)
    await nextTick()

    const canvases = wrapper.findAll('[data-testid="preview-canvas"]')
    const widths = canvases.map((c) => (c.element as HTMLCanvasElement).width)
    // same text/spacing at every scale -> identical native (unscaled) width
    expect(new Set(widths).size).toBe(1)
  })

  it('displayed sizes scale 1x/2x/3x/4x proportionally from the same native size', async () => {
    const wrapper = mount(Preview)
    await nextTick()

    const canvases = wrapper.findAll('[data-testid="preview-canvas"]')
    const nativeWidth = (canvases[0]!.element as HTMLCanvasElement).width
    canvases.forEach((c, i) => {
      const scale = i + 1
      expect((c.element as HTMLElement).style.width).toBe(`${nativeWidth * scale}px`)
    })
  })

  it('typing new preview text updates every canvas live', async () => {
    const wrapper = mount(Preview)

    await wrapper.get('[data-testid="preview-text-input"]').setValue('Hi')

    const canvases = wrapper.findAll('[data-testid="preview-canvas"]')
    const grid = useFontProjectStore().grid
    // "Hi" at the default spacing of 1: 8 + 1 + 8 = 17
    canvases.forEach((c) => {
      expect((c.element as HTMLCanvasElement).width).toBe(grid.width * 2 + 1)
    })
  })

  it('the spacing control changes the gap in bitmap pixels, reflected at every scale', async () => {
    const wrapper = mount(Preview)
    await wrapper.get('[data-testid="preview-text-input"]').setValue('AB')

    await wrapper.get('[data-testid="preview-spacing-input"]').setValue(4)

    const canvases = wrapper.findAll('[data-testid="preview-canvas"]')
    canvases.forEach((c) => {
      expect((c.element as HTMLCanvasElement).width).toBe(8 + 4 + 8)
    })
  })

  it('clamps negative or non-numeric spacing to zero instead of breaking layout', async () => {
    const wrapper = mount(Preview)
    await wrapper.get('[data-testid="preview-text-input"]').setValue('AB')

    await wrapper.get('[data-testid="preview-spacing-input"]').setValue(-3)

    const canvas = wrapper.get('[data-testid="preview-canvas"]')
    expect((canvas.element as HTMLCanvasElement).width).toBe(16)
  })
})
