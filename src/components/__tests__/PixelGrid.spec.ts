import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import PixelGrid from '../PixelGrid.vue'

const grid = { width: 4, height: 4 }
const blank = () => [0, 0, 0, 0]
const pixelSize = 10

function mountGrid(bitmap = blank()) {
  const wrapper = mount(PixelGrid, {
    props: { grid, bitmap, interactive: true, pixelSize },
  })
  // happy-dom doesn't compute real layout, so stub the geometry the
  // component reads to translate pointer position into grid coordinates.
  wrapper.element.getBoundingClientRect = vi.fn(() => ({
    left: 0,
    top: 0,
    right: grid.width * pixelSize,
    bottom: grid.height * pixelSize,
    width: grid.width * pixelSize,
    height: grid.height * pixelSize,
    x: 0,
    y: 0,
    toJSON: () => {},
  }))
  return wrapper
}

function clientPointFor(row: number, col: number) {
  return { clientX: col * pixelSize + pixelSize / 2, clientY: row * pixelSize + pixelSize / 2 }
}

describe('PixelGrid', () => {
  it('renders one pixel per grid cell, reflecting the bitmap', () => {
    // row 0 = 0b1000 -> column 0 on
    const wrapper = mountGrid([0b1000, 0, 0, 0])

    expect(wrapper.findAll('[data-testid="pixel"]')).toHaveLength(16)
    expect(wrapper.get('[data-row="0"][data-col="0"]').classes()).toContain('pixel--on')
    expect(wrapper.get('[data-row="0"][data-col="1"]').classes()).not.toContain('pixel--on')
  })

  it('emits paint on left-click', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(1, 2) })

    expect(wrapper.emitted('paint')).toEqual([[1, 2]])
    expect(wrapper.emitted('erase')).toBeUndefined()
  })

  it('emits strokeStart on mousedown, before the first paint', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(1, 2) })

    expect(wrapper.emitted('strokeStart')).toHaveLength(1)
  })

  it('emits strokeStart exactly once for a multi-cell drag, not once per cell', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.trigger('mousemove', { buttons: 1, ...clientPointFor(0, 1) })
    await wrapper.trigger('mousemove', { buttons: 1, ...clientPointFor(0, 2) })

    expect(wrapper.emitted('strokeStart')).toHaveLength(1)
  })

  it('emits strokeEnd on mouseup after a drag', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.trigger('mouseup')

    expect(wrapper.emitted('strokeEnd')).toHaveLength(1)
  })

  it('emits strokeEnd on mouseleave mid-drag, with no prior mouseup', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    await wrapper.trigger('mouseleave')

    expect(wrapper.emitted('strokeEnd')).toHaveLength(1)
  })

  it('emits neither paint nor strokeEnd on mouseup with no prior mousedown', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mouseup')

    expect(wrapper.emitted('paint')).toBeUndefined()
    expect(wrapper.emitted('strokeEnd')).toBeUndefined()
  })

  it('emits neither paint nor strokeEnd on mouseleave with no prior mousedown', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mouseleave')

    expect(wrapper.emitted('paint')).toBeUndefined()
    expect(wrapper.emitted('strokeEnd')).toBeUndefined()
  })

  it('emits erase on right-click', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 2, buttons: 2, ...clientPointFor(3, 0) })

    expect(wrapper.emitted('erase')).toEqual([[3, 0]])
    expect(wrapper.emitted('paint')).toBeUndefined()
  })

  it('paints every intermediate cell during a left-click-drag, even across a large single move', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    // One large jump straight to (0,3): a real drag would fire mousemove for
    // every pixel in between, but a fast drag can coalesce them into one event.
    await wrapper.trigger('mousemove', { buttons: 1, ...clientPointFor(0, 3) })

    expect(wrapper.emitted('paint')).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ])
  })

  it('stops applying once the button is released, even outside the grid', async () => {
    const wrapper = mountGrid()

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })
    // Button released with no `buttons` bit set (e.g. released outside the
    // element, so no mouseup on it), then the pointer moves back over a cell.
    await wrapper.trigger('mousemove', { buttons: 0, ...clientPointFor(0, 2) })

    expect(wrapper.emitted('paint')).toEqual([[0, 0]])
    expect(wrapper.emitted('strokeEnd')).toHaveLength(1)
  })

  it('does nothing when not interactive', async () => {
    const wrapper = mount(PixelGrid, {
      props: { grid, bitmap: blank(), interactive: false, pixelSize },
    })
    wrapper.element.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      right: grid.width * pixelSize,
      bottom: grid.height * pixelSize,
      width: grid.width * pixelSize,
      height: grid.height * pixelSize,
      x: 0,
      y: 0,
      toJSON: () => {},
    }))

    await wrapper.trigger('mousedown', { button: 0, buttons: 1, ...clientPointFor(0, 0) })

    expect(wrapper.emitted('paint')).toBeUndefined()
    expect(wrapper.emitted('strokeStart')).toBeUndefined()
  })
})
