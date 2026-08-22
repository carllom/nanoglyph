import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import HomeView from '../HomeView.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import * as projectSwitcherModule from '@/persistence/projectSwitcher'

describe('HomeView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the project creation form and not the editor when there is no project yet', () => {
    const wrapper = mount(HomeView)

    expect(wrapper.find('[data-testid="create-project-submit"]').exists()).toBe(true)
    expect(wrapper.find('.glyph-canvas').exists()).toBe(false)
  })

  it('completing project creation switches to the editor, sized to the chosen Grid', async () => {
    const wrapper = mount(HomeView)

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    await wrapper.get('[data-testid="grid-preset-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-width-input"]').setValue(5)
    await wrapper.get('[data-testid="custom-height-input"]').setValue(7)
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(useFontProjectStore().hasProject).toBe(true))

    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(false)
    expect(wrapper.find('.glyph-canvas').exists()).toBe(true)
    expect(wrapper.findAll('.glyph-canvas [data-testid="pixel"]')).toHaveLength(5 * 7)
  })

  it('New Project reveals the creation form without disturbing the open project, and Cancel returns to it', async () => {
    const wrapper = mount(HomeView)
    await wrapper.get('[data-testid="project-name-input"]').setValue('First Font')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(useFontProjectStore().hasProject).toBe(true))

    await wrapper.get('[data-testid="new-project-button"]').trigger('click')

    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(true)
    expect(useFontProjectStore().name).toBe('First Font')

    await wrapper.get('[data-testid="cancel-new-project"]').trigger('click')

    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(false)
    expect(wrapper.find('.glyph-canvas').exists()).toBe(true)
  })

  it('creating a second project adds it to the switcher list alongside the first', async () => {
    const wrapper = mount(HomeView)
    await wrapper.get('[data-testid="project-name-input"]').setValue('First Font')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(useFontProjectStore().hasProject).toBe(true))

    await wrapper.get('[data-testid="new-project-button"]').trigger('click')
    await wrapper.get('[data-testid="project-name-input"]').setValue('Second Font')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(useFontProjectStore().name).toBe('Second Font'))

    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-switcher-item"]')).toHaveLength(2),
    )
    const names = wrapper
      .findAll('[data-testid="project-switcher-item"]')
      .map((i) => i.text())
      .sort()
    expect(names).toEqual(['First Font', 'Second Font'])
  })

  it('shows an error and stays on the creation form if creating the project fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(projectSwitcherModule, 'createAndOpenProject').mockRejectedValue(new Error('boom'))
    const wrapper = mount(HomeView)

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="create-project-error"]').exists()).toBe(true),
    )

    expect(useFontProjectStore().hasProject).toBe(false)
    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(true)
    consoleSpy.mockRestore()
  })
})
