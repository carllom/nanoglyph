import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ConfirmDialog from '../ConfirmDialog.vue'

function mountDialog(open = true) {
  return mount(ConfirmDialog, {
    props: {
      open,
      title: 'Delete Font Project?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
    },
  })
}

describe('ConfirmDialog', () => {
  it('shows the dialog open when the open prop is true', () => {
    const wrapper = mountDialog(true)

    const dialog = wrapper.get('[data-testid="confirm-dialog"]').element as HTMLDialogElement
    expect(dialog.open).toBe(true)
  })

  it('renders the title, message, and confirm label', () => {
    const wrapper = mountDialog(true)

    expect(wrapper.text()).toContain('Delete Font Project?')
    expect(wrapper.text()).toContain('This cannot be undone.')
    expect(wrapper.get('[data-testid="confirm-dialog-confirm"]').text()).toBe('Delete')
  })

  it('emits confirm (and not cancel) when the confirm button is clicked', async () => {
    const wrapper = mountDialog(true)

    await wrapper.get('[data-testid="confirm-dialog-confirm"]').trigger('click')

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('emits cancel (and not confirm) when the cancel button is clicked', async () => {
    const wrapper = mountDialog(true)

    await wrapper.get('[data-testid="confirm-dialog-cancel"]').trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  it('emits cancel when the dialog is dismissed natively (e.g. ESC), without a button click', async () => {
    const wrapper = mountDialog(true)

    const dialog = wrapper.get('[data-testid="confirm-dialog"]').element as HTMLDialogElement
    dialog.close()

    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('emits cancel on a click that lands on the dialog element itself (backdrop)', async () => {
    const wrapper = mountDialog(true)

    await wrapper.get('[data-testid="confirm-dialog"]').trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('does not emit cancel for a click inside the dialog content', async () => {
    const wrapper = mountDialog(true)

    await wrapper.get('.confirm-dialog__content').trigger('click')

    expect(wrapper.emitted('cancel')).toBeUndefined()
  })
})
