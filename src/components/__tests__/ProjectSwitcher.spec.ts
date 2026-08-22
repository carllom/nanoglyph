import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ProjectSwitcher from '../ProjectSwitcher.vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { loadProject, saveProjectMetadata } from '@/persistence/autosave'
import { createAndOpenProject, switchToProject } from '@/persistence/projectSwitcher'

describe('ProjectSwitcher', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
  })

  it('renders no table and just the New Project button when nothing is saved', async () => {
    const wrapper = mount(ProjectSwitcher)
    await flushPromises()

    expect(wrapper.find('[data-testid="project-table"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="new-project-button"]').exists()).toBe(true)
  })

  it('lists every saved project with its name, size, glyph count, and marks the current one', async () => {
    await createAndOpenProject('First', { width: 5, height: 7 })
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    const wrapper = mount(ProjectSwitcher)

    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
    )

    const rows = wrapper.findAll('[data-testid="project-table-row"]')
    const openButtons = wrapper.findAll('[data-testid="project-table-open"]')
    expect(openButtons.map((b) => b.text()).sort()).toEqual(['First', 'Second'])

    const secondRow = rows.find((r) => r.text().includes('Second'))!
    expect(secondRow.text()).toContain('8×8')
    expect(secondRow.text()).toContain('95') // full printable-ASCII glyph count

    const firstRow = rows.find((r) => r.text().includes('First'))!
    expect(firstRow.text()).toContain('5×7')

    const currentButton = openButtons.find((b) => b.text() === 'Second')!
    expect(currentButton.attributes('aria-current')).toBe('true')
    expect(fontProject.name).toBe('Second')
  })

  it("clicking a saved project's open button switches to it", async () => {
    await createAndOpenProject('First', { width: 8, height: 8 })
    const fontProject = useFontProjectStore()
    fontProject.paintPixel(0, 0)
    const firstId = fontProject.currentProjectId!
    await createAndOpenProject('Second', { width: 8, height: 8 })
    const wrapper = mount(ProjectSwitcher)
    await vi.waitFor(() =>
      expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
    )

    const firstOpenButton = wrapper
      .findAll('[data-testid="project-table-open"]')
      .find((b) => b.text() === 'First')!
    await firstOpenButton.trigger('click')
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
    expect(wrapper.find('[data-testid="project-table"]').exists()).toBe(false)

    await createAndOpenProject('New From Elsewhere', { width: 8, height: 8 })

    await vi.waitFor(() => {
      const buttons = wrapper.findAll('[data-testid="project-table-open"]')
      expect(buttons.map((b) => b.text())).toEqual(['New From Elsewhere'])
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
        .findAll('[data-testid="project-table-open"]')
        .find((b) => b.attributes('aria-current') === 'true')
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
      expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
    )

    const item = wrapper
      .findAll('[data-testid="project-table-open"]')
      .find((b) => b.attributes('aria-current') !== 'true')!
    await item.trigger('click')
    await vi.waitFor(() => expect(consoleSpy).toHaveBeenCalled())

    expect(consoleSpy).toHaveBeenCalledWith('Failed to switch Font Project:', expect.any(Error))
    expect(fontProject.name).toBe('Second')
    consoleSpy.mockRestore()
  })

  describe('unexported changes indicator', () => {
    it('shows a dot for a dirty project and none for a synced one', async () => {
      await createAndOpenProject('Dirty', { width: 8, height: 8 })
      const dirtyId = useFontProjectStore().currentProjectId!
      await createAndOpenProject('Synced', { width: 8, height: 8 })
      const syncedId = useFontProjectStore().currentProjectId!
      await saveProjectMetadata(syncedId, {
        lastUpdatedAt: Date.now(),
        sourceFileName: 'synced.nanoglyph.json',
        dirty: false,
      })
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
      )

      const rows = wrapper.findAll('[data-testid="project-table-row"]')
      const dirtyRow = rows.find((r) => r.text().includes('Dirty'))!
      const syncedRow = rows.find((r) => r.text().includes('Synced'))!

      expect(dirtyRow.find('[data-testid="dirty-indicator"]').exists()).toBe(true)
      expect(syncedRow.find('[data-testid="dirty-indicator"]').exists()).toBe(false)
      expect(syncedRow.text()).toContain('synced.nanoglyph.json')
      expect(dirtyId).not.toBe(syncedId)
    })

    it('shows an em dash for a project with no source file yet', async () => {
      await createAndOpenProject('Never Exported', { width: 8, height: 8 })
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(1),
      )

      expect(wrapper.get('[data-testid="project-table-row"]').text()).toContain('—')
    })
  })

  describe('rename', () => {
    it('renames a project via the inline editor on Enter', async () => {
      await createAndOpenProject('Original', { width: 8, height: 8 })
      const id = useFontProjectStore().currentProjectId!
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="project-table-open"]').exists()).toBe(true),
      )

      await wrapper.get('[data-testid="project-table-rename"]').trigger('click')
      const input = wrapper.get('[data-testid="rename-input"]')
      await input.setValue('Renamed')
      await input.trigger('keydown.enter')

      // The inline editor only closes once confirmRename's full async chain
      // (rename + metadata update + refresh) has settled, so waiting on the
      // DOM itself is the reliable signal here — loadProject can resolve
      // "Renamed" earlier, while the metadata update tail is still pending.
      await vi.waitFor(() => {
        expect(wrapper.find('[data-testid="rename-input"]').exists()).toBe(false)
      })
      expect((await loadProject(id))!.name).toBe('Renamed')
      expect(wrapper.get('[data-testid="project-table-open"]').text()).toBe('Renamed')
    })

    it('Escape cancels the rename without saving', async () => {
      await createAndOpenProject('Original', { width: 8, height: 8 })
      const id = useFontProjectStore().currentProjectId!
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="project-table-open"]').exists()).toBe(true),
      )

      await wrapper.get('[data-testid="project-table-rename"]').trigger('click')
      const input = wrapper.get('[data-testid="rename-input"]')
      await input.setValue('Should Not Save')
      await input.trigger('keydown.esc')

      expect(wrapper.find('[data-testid="rename-input"]').exists()).toBe(false)
      expect((await loadProject(id))!.name).toBe('Original')
    })

    it('a blank name shows an error and does not rename', async () => {
      await createAndOpenProject('Original', { width: 8, height: 8 })
      const id = useFontProjectStore().currentProjectId!
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="project-table-open"]').exists()).toBe(true),
      )

      await wrapper.get('[data-testid="project-table-rename"]').trigger('click')
      const input = wrapper.get('[data-testid="rename-input"]')
      await input.setValue('   ')
      await input.trigger('keydown.enter')

      expect(wrapper.find('[data-testid="rename-error"]').exists()).toBe(true)
      expect((await loadProject(id))!.name).toBe('Original')
    })

    it('renaming a project that is not currently open does not disturb the open one', async () => {
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = useFontProjectStore().currentProjectId!
      await createAndOpenProject('Second', { width: 8, height: 8 })
      const fontProject = useFontProjectStore()
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
      )

      const firstRow = wrapper
        .findAll('[data-testid="project-table-row"]')
        .find((r) => r.text().includes('First'))!
      await firstRow.get('[data-testid="project-table-rename"]').trigger('click')
      await firstRow.get('[data-testid="rename-input"]').setValue('Renamed First')
      await firstRow.get('[data-testid="rename-input"]').trigger('keydown.enter')

      await vi.waitFor(async () => {
        expect((await loadProject(firstId))!.name).toBe('Renamed First')
      })
      expect(fontProject.name).toBe('Second')
    })
  })

  describe('delete', () => {
    it('asks for confirmation, then removes the project only after confirming', async () => {
      await createAndOpenProject('First', { width: 8, height: 8 })
      const firstId = useFontProjectStore().currentProjectId!
      await createAndOpenProject('Second', { width: 8, height: 8 })
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(2),
      )

      const firstRow = wrapper
        .findAll('[data-testid="project-table-row"]')
        .find((r) => r.text().includes('First'))!
      await firstRow.get('[data-testid="project-table-delete"]').trigger('click')

      const dialog = wrapper.get('[data-testid="confirm-dialog"]').element as HTMLDialogElement
      expect(dialog.open).toBe(true)
      // Not deleted yet: only the confirmation was requested.
      expect(await loadProject(firstId)).not.toBeNull()

      await wrapper.get('[data-testid="confirm-dialog-confirm"]').trigger('click')

      await vi.waitFor(async () => {
        expect(await loadProject(firstId)).toBeNull()
      })
      await vi.waitFor(() =>
        expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(1),
      )
    })

    it('cancelling the confirmation leaves the project intact', async () => {
      await createAndOpenProject('Only Project', { width: 8, height: 8 })
      const id = useFontProjectStore().currentProjectId!
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="project-table-open"]').exists()).toBe(true),
      )

      await wrapper.get('[data-testid="project-table-delete"]').trigger('click')
      await wrapper.get('[data-testid="confirm-dialog-cancel"]').trigger('click')

      expect(await loadProject(id)).not.toBeNull()
      expect(wrapper.findAll('[data-testid="project-table-row"]')).toHaveLength(1)
    })

    it('deleting the currently open project returns the store to the no-project-open state', async () => {
      await createAndOpenProject('Only Project', { width: 8, height: 8 })
      const fontProject = useFontProjectStore()
      const wrapper = mount(ProjectSwitcher)
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="project-table-open"]').exists()).toBe(true),
      )

      await wrapper.get('[data-testid="project-table-delete"]').trigger('click')
      await wrapper.get('[data-testid="confirm-dialog-confirm"]').trigger('click')

      await vi.waitFor(() => expect(fontProject.hasProject).toBe(false))
      expect(fontProject.currentProjectId).toBeNull()
    })
  })
})
