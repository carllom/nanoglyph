import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ProjectListView from '../ProjectListView.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import * as projectSwitcherModule from '@/persistence/projectSwitcher'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'projects', component: ProjectListView },
      { path: '/editor', name: 'editor', component: { template: '<div>editor</div>' } },
    ],
  })
}

async function mountView() {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const wrapper = mount(ProjectListView, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('ProjectListView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the project creation form when there is no project yet', async () => {
    const { wrapper } = await mountView()

    expect(wrapper.find('[data-testid="create-project-submit"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="continue-editing"]').exists()).toBe(false)
  })

  it('completing project creation navigates to the editor', async () => {
    const { wrapper, router } = await mountView()

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    await wrapper.get('[data-testid="grid-preset-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-width-input"]').setValue(5)
    await wrapper.get('[data-testid="custom-height-input"]').setValue(7)
    await wrapper.get('form').trigger('submit')

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('editor'))
    expect(useFontProjectStore().hasProject).toBe(true)
  })

  it('shows "Continue editing" instead of the creation form once a project is open', async () => {
    // Simulates having navigated back from the editor: the store still has
    // a project open even though this fresh view instance never triggered
    // that itself.
    const { wrapper } = await mountView()
    useFontProjectStore().createProject('First Font', { width: 8, height: 8 })
    await nextTick()

    expect(wrapper.find('[data-testid="create-project-submit"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="continue-editing"]').text()).toContain('First Font')
  })

  it('clicking "Continue editing" navigates back to the editor', async () => {
    const { wrapper, router } = await mountView()
    useFontProjectStore().createProject('First Font', { width: 8, height: 8 })
    await nextTick()

    await wrapper.get('[data-testid="continue-editing"]').trigger('click')

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('editor'))
  })

  it('New Project reveals the creation form without disturbing the open project, and Cancel returns to the list', async () => {
    const { wrapper } = await mountView()
    useFontProjectStore().createProject('First Font', { width: 8, height: 8 })
    await nextTick()

    await wrapper.get('[data-testid="new-project-button"]').trigger('click')

    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(true)
    expect(useFontProjectStore().name).toBe('First Font')

    await wrapper.get('[data-testid="cancel-new-project"]').trigger('click')

    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="continue-editing"]').text()).toContain('First Font')
  })

  it('creating a second project adds it to the switcher list alongside the first', async () => {
    const { wrapper, router } = await mountView()

    await wrapper.get('[data-testid="project-name-input"]').setValue('First Font')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('editor'))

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
    const { wrapper } = await mountView()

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
