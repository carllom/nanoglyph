import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ProjectFileControls from '../ProjectFileControls.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { listSavedProjects, loadProjectMetadata } from '@/persistence/autosave'
import * as projectFileTransfer from '@/persistence/projectFileTransfer'
import * as projectSwitcherModule from '@/persistence/projectSwitcher'

function mountControls() {
  return mount(ProjectFileControls)
}

describe('ProjectFileControls', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
    vi.restoreAllMocks()
  })

  it('hides the Export button when there is no project yet', () => {
    const wrapper = mountControls()

    expect(wrapper.find('[data-testid="export-project-button"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="import-project-button"]').exists()).toBe(true)
  })

  it('Export calls downloadProjectFile with the current Font Project state', async () => {
    const downloadSpy = vi
      .spyOn(projectFileTransfer, 'downloadProjectFile')
      .mockReturnValue('My-Font.nanoglyph.json')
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

  it('Export clears the dirty flag and records the exported filename in metadata', async () => {
    vi.spyOn(projectFileTransfer, 'downloadProjectFile').mockReturnValue('My-Font.nanoglyph.json')
    const store = useFontProjectStore()
    store.createProject('My Font', { width: 8, height: 8 })
    store.paintPixel(0, 0)
    const id = store.currentProjectId!
    const wrapper = mountControls()

    await wrapper.get('[data-testid="export-project-button"]').trigger('click')

    expect(store.dirty).toBe(false)
    await vi.waitFor(async () => {
      const metadata = await loadProjectMetadata(id)
      expect(metadata?.sourceFileName).toBe('My-Font.nanoglyph.json')
      expect(metadata?.dirty).toBe(false)
    })
  })

  it('importing a valid file opens it as a new project, alongside whatever was already open', async () => {
    const decoded = {
      name: 'Imported Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    }
    vi.spyOn(projectFileTransfer, 'readProjectFile').mockResolvedValue({ ok: true, value: decoded })
    const store = useFontProjectStore()
    store.createProject('Existing Font', { width: 8, height: 8 })
    const existingId = store.currentProjectId
    const wrapper = mountControls()
    const file = new File(['{}'], 'font.nanoglyph.json', { type: 'application/json' })

    const input = wrapper.get('[data-testid="import-project-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await vi.waitFor(() => expect(store.name).toBe('Imported Font'))

    expect(store.hasProject).toBe(true)
    expect(store.currentProjectId).not.toBe(existingId)

    const names = (await listSavedProjects()).map((p) => p.name).sort()
    expect(names).toEqual(['Existing Font', 'Imported Font'])

    const metadata = await loadProjectMetadata(store.currentProjectId!)
    expect(metadata?.sourceFileName).toBe('font.nanoglyph.json')
    expect(metadata?.dirty).toBe(false)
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
    await flushPromises()

    expect(store.hasProject).toBe(false)
    expect(wrapper.find('[data-testid="import-error"]').text()).toMatch(/JSON/i)
  })

  it('shows an error if the decoded file fails to open as a new project', async () => {
    const decoded = {
      name: 'Imported Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    }
    vi.spyOn(projectFileTransfer, 'readProjectFile').mockResolvedValue({ ok: true, value: decoded })
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(projectSwitcherModule, 'importAndOpenProject').mockRejectedValue(new Error('boom'))
    const wrapper = mountControls()
    const store = useFontProjectStore()
    const file = new File(['{}'], 'font.nanoglyph.json', { type: 'application/json' })

    const input = wrapper.get('[data-testid="import-project-input"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await vi.waitFor(() => expect(wrapper.find('[data-testid="import-error"]').exists()).toBe(true))

    expect(store.hasProject).toBe(false)
    consoleSpy.mockRestore()
  })
})
