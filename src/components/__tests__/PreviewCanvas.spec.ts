import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import PreviewCanvas from '../PreviewCanvas.vue'

const grid = { width: 8, height: 8 }

async function mountCanvas(overrides: Partial<Record<string, unknown>> = {}) {
  const wrapper = mount(PreviewCanvas, {
    props: {
      grid,
      glyphSet: new Map<number, number[]>(),
      text: 'AB',
      spacing: 2,
      scale: 1,
      ...overrides,
    },
  })
  // Sizing/drawing runs in a post-flush effect (it needs the mounted
  // template ref), so the first paint lands a tick after mount.
  await nextTick()
  return wrapper
}

describe('PreviewCanvas', () => {
  it('sizes the backing canvas to exactly one bitmap pixel per canvas pixel', async () => {
    const wrapper = await mountCanvas()
    const canvas = wrapper.get('canvas').element as HTMLCanvasElement

    // "AB" at spacing 2: 8 + 2 + 8 = 18 wide, 8 tall
    expect(canvas.width).toBe(18)
    expect(canvas.height).toBe(8)
  })

  it('at 1x scale, the displayed size in CSS pixels equals the bitmap size exactly', async () => {
    const wrapper = await mountCanvas({ scale: 1 })
    const style = (wrapper.get('canvas').element as HTMLElement).style

    expect(style.width).toBe('18px')
    expect(style.height).toBe('8px')
  })

  it('scales the displayed size proportionally at higher zoom levels', async () => {
    const wrapper = await mountCanvas({ scale: 4 })
    const style = (wrapper.get('canvas').element as HTMLElement).style

    expect(style.width).toBe('72px')
    expect(style.height).toBe('32px')
  })

  it('reacts to spacing changes by resizing the canvas', async () => {
    const wrapper = await mountCanvas({ spacing: 0 })
    expect((wrapper.get('canvas').element as HTMLCanvasElement).width).toBe(16)

    await wrapper.setProps({ spacing: 5 })
    expect((wrapper.get('canvas').element as HTMLCanvasElement).width).toBe(21)
  })

  it('reacts to text changes by resizing the canvas', async () => {
    const wrapper = await mountCanvas({ text: 'A' })
    expect((wrapper.get('canvas').element as HTMLCanvasElement).width).toBe(8)

    await wrapper.setProps({ text: 'ABC' })
    expect((wrapper.get('canvas').element as HTMLCanvasElement).width).toBe(8 * 3 + 2 * 2)
  })

  describe('real canvas 2D context wiring', () => {
    // happy-dom's HTMLCanvasElement.getContext('2d') returns null, so the
    // component's `if (!ctx) return` guard skips drawing in every other
    // test here. Stubbing it in is the only way to prove the component
    // actually paints into the canvas it sizes, with the settled size —
    // not a size from a still-in-flight render — by the time it draws.
    afterEach(() => {
      vi.restoreAllMocks()
    })

    function stubContext() {
      const fillRect = vi.fn()
      const ctx = { fillStyle: '', fillRect }
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        ctx as unknown as CanvasRenderingContext2D,
      )
      return fillRect
    }

    it('paints the glyph pixels through the real canvas 2D context', async () => {
      const fillRect = stubContext()
      const glyphSet = new Map<number, number[]>([[65, [0b10000000, 0, 0, 0, 0, 0, 0, 0]]])

      await mountCanvas({ text: 'A', spacing: 1, glyphSet })

      // background fill sized to the settled canvas, then the one on-pixel
      expect(fillRect).toHaveBeenCalledWith(0, 0, 8, 8)
      expect(fillRect).toHaveBeenCalledWith(0, 0, 1, 1)
    })

    it('draws against the up-to-date size, not a stale one, after a prop change', async () => {
      const fillRect = stubContext()
      const glyphSet = new Map<number, number[]>([[66, [0, 0, 0, 0, 0, 0, 0, 0b00000001]]])

      const wrapper = await mountCanvas({ text: 'B', spacing: 1, glyphSet })
      fillRect.mockClear()

      await wrapper.setProps({ text: 'BB', spacing: 3 })

      // "BB" at spacing 3 -> 8 + 3 + 8 = 19 wide; second B's on-pixel sits
      // at originX = 1 * (8 + 3) = 11, col 7, row 7
      expect(fillRect).toHaveBeenCalledWith(0, 0, 19, 8)
      expect(fillRect).toHaveBeenCalledWith(18, 7, 1, 1)
    })
  })
})
