import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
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
    vi.spyOn(autosaveModule, 'loadAutosavedProject').mockResolvedValue(null)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('autosaves the up-to-date glyph bitmap after a single pixel edit, once debounced', async () => {
    const store = useFontProjectStore()
    store.createProject('My Font', { width: 8, height: 8 })
    const saveSpy = vi.spyOn(db, 'saveRecord').mockResolvedValue(undefined)
    mount(Host)

    store.paintPixel(0, 0)
    expect(saveSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(500)

    expect(saveSpy).toHaveBeenCalledOnce()
    const saved = saveSpy.mock.calls[0]![0] as { glyphs: Record<string, number[]> }
    expect(saved.glyphs[String(store.currentCharCode)]).toEqual(store.glyph)
  })
})
