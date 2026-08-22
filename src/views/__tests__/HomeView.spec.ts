import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import HomeView from '../HomeView.vue'
import { useFontProjectStore } from '@/stores/fontProject'

describe('HomeView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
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

    expect(useFontProjectStore().hasProject).toBe(true)
    expect(wrapper.find('[data-testid="project-name-input"]').exists()).toBe(false)
    expect(wrapper.find('.glyph-canvas').exists()).toBe(true)
    expect(wrapper.findAll('.glyph-canvas [data-testid="pixel"]')).toHaveLength(5 * 7)
  })
})
