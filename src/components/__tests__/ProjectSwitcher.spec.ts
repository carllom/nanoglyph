import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ProjectSwitcher from '../ProjectSwitcher.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { createAndOpenProject, switchToProject } from '@/persistence/projectSwitcher'

describe('ProjectSwitcher', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  it('renders nothing in the list and just the New Project button when nothing is saved', async () => {
    const wrapper = mount(ProjectSwitcher)
    await flushPromises()

    expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="new-project-button"]').exists()).toBe(true)
  })

  it('lists every saved project by name and marks the current one', async () => {
    await createAndOpenProject('First', { width: 8, height: 8 })
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    const wrapper = mount(ProjectSwitcher)

    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(2),
    )

    const items = wrapper.findAll('[data-testid="project-switcher-item"]')
    expect(items.map((i) => i.text()).sort()).toEqual(['First', 'Second'])

    const current = items.find((i) => i.text() === 'Second')!
    expect(current.attributes('aria-current')).toBe('true')
    expect(fontProject.name).toBe('Second')
  })

  it('clicking a saved project switches to it', async () => {
    await createAndOpenProject('First', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    fontProject.paintPixel(0, 0)
    const firstId = fontProject.currentProjectId!
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const wrapper = mount(ProjectSwitcher)
    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(2),
    )

    const firstItem = wrapper
      .findAll('[data-testid="project-switcher-item"]')
      .find((i) => i.text() === 'First')!
    await firstItem.trigger('click')
    await vi.waitFor(() => expect(fontProject.name).toBe('First'))

    expect(fontProject.currentProjectId).toBe(firstId)
    expect(fontProject.isPixelSet(0, 0)).toBe(true)
  })

  it('emits newProject when the New Project button is clicked', async () => {
    const wrapper = mount(ProjectSwitcher)
    await flushPromises()

    await wrapper.get('[data-testid="new-project-button"]').trigger('click')

    expect(wrapper.emitted('newProject')).toHaveLength(1)
  })

  it('refreshes the list after a project is created elsewhere', async () => {
    const wrapper = mount(ProjectSwitcher)
    await flushPromises()
    expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(0)

    await createAndOpenProject('New From Elsewhere', { width: 8, height: 8 })

    await vi.waitFor(() => {
      const items = wrapper.findAll('[data-testid="project-switcher-item"]')
      expect(items.map((i) => i.text())).toEqual(['New From Elsewhere'])
    })
  })

  it('refreshes the list after switching projects elsewhere', async () => {
    await createAndOpenProject('First', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    const firstId = fontProject.currentProjectId!
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const wrapper = mount(ProjectSwitcher)
    await flushPromises()

    await switchToProject(firstId)

    await vi.waitFor(() => {
      const current = wrapper
        .findAll('[data-testid="project-switcher-item"]')
        .find((i) => i.attributes('aria-current') === 'true')
      expect(current?.text()).toBe('First')
    })
  })

  it('logs rather than throws if switching fails', async () => {
    await createAndOpenProject('First', { width: 8, height: 8 })
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const projectSwitcherModule = await import('@/persistence/projectSwitcher')
    vi.spyOn(projectSwitcherModule, 'switchToProject').mockRejectedValue(new Error('boom'))
    const wrapper = mount(ProjectSwitcher)
    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(2),
    )

    const item = wrapper
      .findAll('[data-testid="project-switcher-item"]')
      .find((i) => i.attributes('aria-current') !== 'true')!
    await item.trigger('click')
    await vi.waitFor(() => expect(consoleSpy).toHaveBeenCalled())

    expect(consoleSpy).toHaveBeenCalledWith('Failed to switch Font Project:', expect.any(Error))
    expect(fontProject.name).toBe('Second')
    consoleSpy.mockRestore()
  })
})
