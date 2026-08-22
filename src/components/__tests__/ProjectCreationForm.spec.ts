import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ProjectCreationForm from '../ProjectCreationForm.vue'

function mountForm() {
  return mount(ProjectCreationForm)
}

describe('ProjectCreationForm', () => {
  it('renders the four Grid presets and a Custom option', () => {
    const wrapper = mountForm()

    const presets = wrapper.findAll('[data-testid="grid-preset"]')
    expect(presets.map((p) => p.text())).toEqual(['5x7', '8x8', '8x16', '16x16'])
    expect(wrapper.find('[data-testid="grid-preset-custom"]').exists()).toBe(true)
  })

  it('defaults to the 8x8 preset selected', () => {
    const wrapper = mountForm()

    const preset8x8 = wrapper
      .findAll('[data-testid="grid-preset"]')
      .find((p) => p.text() === '8x8')!
    expect(preset8x8.classes()).toContain('selected')
  })

  it('submits the name and the selected preset Grid', async () => {
    const wrapper = mountForm()

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    const preset16x16 = wrapper
      .findAll('[data-testid="grid-preset"]')
      .find((p) => p.text() === '16x16')!
    await preset16x16.trigger('click')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('create')).toEqual([['My Font', { width: 16, height: 16 }]])
  })

  it('switching to Custom reveals width/height inputs and submits that Grid', async () => {
    const wrapper = mountForm()

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    await wrapper.get('[data-testid="grid-preset-custom"]').trigger('click')

    await wrapper.get('[data-testid="custom-width-input"]').setValue(12)
    await wrapper.get('[data-testid="custom-height-input"]').setValue(20)
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('create')).toEqual([['My Font', { width: 12, height: 20 }]])
  })

  it('trims whitespace from the name before submitting', async () => {
    const wrapper = mountForm()

    await wrapper.get('[data-testid="project-name-input"]').setValue('  My Font  ')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('create')![0]![0]).toBe('My Font')
  })

  it('rejects a blank name: shows an error and does not emit create', async () => {
    const wrapper = mountForm()

    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('create')).toBeUndefined()
    expect(wrapper.text()).toMatch(/name/i)
  })

  it('rejects out-of-bounds custom dimensions: shows an error and does not emit create', async () => {
    const wrapper = mountForm()

    await wrapper.get('[data-testid="project-name-input"]').setValue('My Font')
    await wrapper.get('[data-testid="grid-preset-custom"]').trigger('click')
    await wrapper.get('[data-testid="custom-width-input"]').setValue(2)
    await wrapper.get('[data-testid="custom-height-input"]').setValue(8)
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('create')).toBeUndefined()
    expect(wrapper.text()).toMatch(/between 3 and 32/i)
  })
})
