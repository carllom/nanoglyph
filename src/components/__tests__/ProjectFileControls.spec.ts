import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ProjectFileControls from '../ProjectFileControls.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import * as projectFileTransfer from '@/persistence/projectFileTransfer'

function mountControls() {
  return mount(ProjectFileControls)
}

describe('ProjectFileControls', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  // happy-dom doesn't implement window.confirm, so it can't be vi.spyOn'd —
  // it must be assigned directly, and un-assigned again so it doesn't leak
  // into other tests in this file.
  afterEach(() => {
    Reflect.deleteProperty(window, 'confirm')
  })

  it('hides the Export button when there is no project yet', () => {
    const wrapper = mountControls()

    expect(wrapper.find('[data-testid="export-project-button"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="import-project-button"]').exists()).toBe(true)
  })

  it('Export calls downloadProjectFile with the current Font Project state', async () => {
    const downloadSpy = vi
      .spyOn(projectFileTransfer, 'downloadProjectFile')
      .mockImplementation(() => {})
    const store = useFontProjectStore()
    store.createProject('My Font', { width: 8, height: 8 })
    store.paintPixel(0, 0)
    const wrapper = mountControls()

    await wrapper.get('[data-testid="export-project-button"]').trigger('click')

    expect(downloadSpy).toHaveBeenCalledOnce()
    const state = downloadSpy.mock.calls[0]![0]
    expect(state.name).toBe('My Font')
    expect(state.glyphSet).toBe(store.glyphSet)
  })

  it('importing a valid file restores the Font Project from it', async () => {
    const decoded = {
      name: 'Imported Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    }
    vi.spyOn(projectFileTransfer, 'readProjectFile').mockResolvedValue({ ok: true, value: decoded })
    const wrapper = mountControls()
    const store = useFontProjectStore()
    const file = new File(['{}'], 'font.nanoglyph.json', { type: 'application/json' })

    const input = wrapper.get('[data-testid="import-project-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await wrapper.vm.$nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(store.hasProject).toBe(true)
    expect(store.name).toBe('Imported Font')
  })

  it('confirms before replacing an already-open project on import', async () => {
    const decoded = {
      name: 'Imported Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    }
    vi.spyOn(projectFileTransfer, 'readProjectFile').mockResolvedValue({ ok: true, value: decoded })
    const confirmSpy = vi.fn().mockReturnValue(false)
    window.confirm = confirmSpy
    const store = useFontProjectStore()
    store.createProject('Existing Font', { width: 8, height: 8 })
    const wrapper = mountControls()
    const file = new File(['{}'], 'font.nanoglyph.json', { type: 'application/json' })

    const input = wrapper.get('[data-testid="import-project-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await wrapper.vm.$nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(confirmSpy).toHaveBeenCalledOnce()
    expect(store.name).toBe('Existing Font')
  })

  it('shows an error and does not touch the store when the imported file is invalid', async () => {
    vi.spyOn(projectFileTransfer, 'readProjectFile').mockResolvedValue({
      ok: false,
      error: 'Project File is not valid JSON.',
    })
    const wrapper = mountControls()
    const store = useFontProjectStore()
    const file = new File(['garbage'], 'garbage.json', { type: 'application/json' })

    const input = wrapper.get('[data-testid="import-project-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await wrapper.vm.$nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(store.hasProject).toBe(false)
    expect(wrapper.find('[data-testid="import-error"]').text()).toMatch(/JSON/i)
  })
})
