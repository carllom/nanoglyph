import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useAutosave } from '../useAutosave'
import { useFontProjectStore } from '@/stores/fontProject'
import * as autosaveModule from '../autosave'
import * as db from '../db'

const Host = defineComponent({
  setup() {
    useAutosave()
    return () => h('div')
  },
})

describe('useAutosave', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    indexedDB = new IDBFactory()
    vi.spyOn(autosaveModule, 'migrateLegacyAutosave').mockResolvedValue(null)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('autosaves the up-to-date glyph bitmap, under the current project id, after a single pixel edit, debounced', async () => {
    // Fake timers only for this test: fake-indexeddb's own async resolution
    // doesn't mix well with vi.useFakeTimers() active for the whole file
    // (real IndexedDB test setup below would deadlock waiting on it).
    vi.useFakeTimers()
    const store = useFontProjectStore()
    store.createProject('My Font', { width: 8, height: 8 })
    const id = store.currentProjectId!
    const saveSpy = vi.spyOn(db, 'saveRecord').mockResolvedValue(undefined)
    mount(Host)
    const callsBeforeEdit = saveSpy.mock.calls.length

    store.paintPixel(0, 0)
    expect(saveSpy.mock.calls.length).toBe(callsBeforeEdit)

    await vi.advanceTimersByTimeAsync(500)
    vi.useRealTimers()

    const call = saveSpy.mock.calls.find(([key]) => key === id)
    expect(call).toBeDefined()
    const saved = call![1] as { glyphs: Record<string, number[]> }
    expect(saved.glyphs[String(store.currentCharCode)]).toEqual(store.glyph)
  })

  it('remembers the open project as "last opened" so a reload can resume it', async () => {
    const store = useFontProjectStore()
    store.createProject('My Font', { width: 8, height: 8 })
    mount(Host)

    await vi.waitFor(async () => {
      expect(await autosaveModule.loadLastOpenedProjectId()).toBe(store.currentProjectId)
    })
  })

  it('does nothing on mount when there is no last-opened project and nothing to migrate', async () => {
    const store = useFontProjectStore()
    mount(Host)
    await flushPromises()

    expect(store.hasProject).toBe(false)
  })

  it('restores the last-opened project on mount', async () => {
    const loadSpy = vi.spyOn(autosaveModule, 'loadProject').mockResolvedValue({
      name: 'Resumed Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
    })
    await autosaveModule.saveLastOpenedProjectId('project-1')
    const store = useFontProjectStore()

    mount(Host)
    await vi.waitFor(() => expect(store.hasProject).toBe(true))

    expect(loadSpy).toHaveBeenCalledWith('project-1')
    expect(store.currentProjectId).toBe('project-1')
    expect(store.name).toBe('Resumed Font')
  })

  it('does not clobber a project already opened while the async restore was in flight', async () => {
    const loadSpy = vi.spyOn(autosaveModule, 'loadProject').mockResolvedValue({
      name: 'Stale Font',
      grid: { width: 8, height: 8 },
      characterSet: [65],
      glyphSet: new Map(),
    })
    await autosaveModule.saveLastOpenedProjectId('project-1')
    const store = useFontProjectStore()

    mount(Host)
    store.createProject('Fresh Project', { width: 8, height: 8 })
    await vi.waitFor(() => expect(loadSpy).toHaveBeenCalled())
    await flushPromises()

    expect(store.name).toBe('Fresh Project')
  })

  it('migrating a legacy autosave takes priority and restores it on mount', async () => {
    vi.spyOn(autosaveModule, 'migrateLegacyAutosave').mockResolvedValue({
      id: 'migrated-1',
      state: {
        name: 'Migrated Font',
        grid: { width: 8, height: 8 },
        characterSet: [65],
        glyphSet: new Map([[65, [1, 2, 3, 4, 5, 6, 7, 8]]]),
      },
    })
    const store = useFontProjectStore()

    mount(Host)
    await vi.waitFor(() => expect(store.hasProject).toBe(true))

    expect(store.currentProjectId).toBe('migrated-1')
    expect(store.name).toBe('Migrated Font')
  })
})
