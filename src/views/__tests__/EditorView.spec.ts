import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import EditorView from '../EditorView.vue'
import { useFontProjectStore } from '@/stores/fontProject'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'projects', component: { template: '<div>projects</div>' } },
      { path: '/editor', name: 'editor', component: EditorView },
    ],
  })
}

async function mountView() {
  const router = makeRouter()
  await router.push('/editor')
  await router.isReady()
  const wrapper = mount(EditorView, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('EditorView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  it('redirects to the project list when no project is open', async () => {
    const { wrapper, router } = await mountView()

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('projects'))
    expect(wrapper.find('.editor').exists()).toBe(false)
  })

  it('renders the canvas, selection grid, and preview for the open project', async () => {
    useFontProjectStore().createProject('My Font', { width: 8, height: 8 })
    const { wrapper } = await mountView()

    expect(wrapper.find('.glyph-canvas').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="glyph-tile"]').length).toBeGreaterThan(0)
    expect(wrapper.findAll('[data-testid="preview-scale"]')).toHaveLength(4)
  })

  it("shows the open project's name and grid size in the header", async () => {
    useFontProjectStore().createProject('My Font', { width: 5, height: 7 })
    const { wrapper } = await mountView()

    expect(wrapper.get('.editor__name').text()).toBe('My Font')
    expect(wrapper.get('.editor__badge').text()).toBe('5x7'.replace('x', '×'))
  })

  it('the Back button navigates to the project list', async () => {
    useFontProjectStore().createProject('My Font', { width: 8, height: 8 })
    const { wrapper, router } = await mountView()

    await wrapper.get('[data-testid="back-to-projects"]').trigger('click')

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('projects'))
  })
})
