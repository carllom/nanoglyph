import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { loadAutosavedProject, saveAutosavedProject } from '../autosave'
import type { ProjectState } from '@/lib/projectFile'

function sampleState(): ProjectState {
  return {
    name: 'My Font',
    grid: { width: 8, height: 8 },
    characterSet: [32, 33, 65],
    glyphSet: new Map([
      [32, [0, 0, 0, 0, 0, 0, 0, 0]],
      [33, [0b10000000, 0, 0, 0, 0, 0, 0, 0]],
      [65, [24, 36, 66, 126, 66, 66, 66, 0]],
    ]),
  }
}

describe('autosave (IndexedDB persistence)', () => {
  beforeEach(async () => {
    // Each test gets a clean slate: overwrite with "nothing saved" rather
    // than relying on IndexedDB database teardown between test files.
    indexedDB = new IDBFactory()
  })

  it('returns null when nothing has been autosaved yet', async () => {
    const loaded = await loadAutosavedProject()

    expect(loaded).toBeNull()
  })

  it('round-trips a saved Project State through real IndexedDB read/write', async () => {
    const state = sampleState()

    await saveAutosavedProject(state)
    const loaded = await loadAutosavedProject()

    expect(loaded).not.toBeNull()
    expect(loaded!.name).toBe(state.name)
    expect(loaded!.grid).toEqual(state.grid)
    expect(loaded!.characterSet).toEqual(state.characterSet)
    expect(loaded!.glyphSet).toEqual(state.glyphSet)
  })

  it('saving again overwrites the previous autosave (single current-project slot)', async () => {
    await saveAutosavedProject(sampleState())
    const second = { ...sampleState(), name: 'Second Font' }
    await saveAutosavedProject(second)

    const loaded = await loadAutosavedProject()

    expect(loaded!.name).toBe('Second Font')
  })

  it('returns null instead of throwing if the stored record is not a valid Project File', async () => {
    const { saveRecord } = await import('../db')
    await saveRecord({ garbage: true })

    const loaded = await loadAutosavedProject()

    expect(loaded).toBeNull()
  })
})
