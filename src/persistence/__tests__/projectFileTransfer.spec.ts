import { describe, it, expect, vi } from 'vitest'
import { downloadProjectFile, readProjectFile } from '../projectFileTransfer'
import { serializeProjectFile, type ProjectState } from '@/lib/projectFile'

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

describe('downloadProjectFile', () => {
  it('clicks a download anchor named after the project, pointing at a Blob URL, and returns that filename', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url')
    const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    const fileName = downloadProjectFile(sampleState())

    expect(createObjectURLSpy).toHaveBeenCalledOnce()
    const blob = createObjectURLSpy.mock.calls[0]![0] as Blob
    expect(blob.type).toBe('application/json')

    expect(clickSpy).toHaveBeenCalledOnce()
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement
    expect(anchor.download).toBe('My-Font.nanoglyph.json')
    expect(anchor.href).toBe('blob:mock-url')
    expect(fileName).toBe('My-Font.nanoglyph.json')

    clickSpy.mockRestore()
    createObjectURLSpy.mockRestore()
    revokeObjectURLSpy.mockRestore()
  })
})

describe('readProjectFile', () => {
  it('reads and decodes a File containing a valid Project File', async () => {
    const state = sampleState()
    const file = new File([serializeProjectFile(state)], 'My-Font.nanoglyph.json', {
      type: 'application/json',
    })

    const result = await readProjectFile(file)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.name).toBe(state.name)
    expect(result.value.grid).toEqual(state.grid)
    expect(result.value.characterSet).toEqual(state.characterSet)
    expect(result.value.glyphSet).toEqual(state.glyphSet)
  })

  it('returns an error result for a file that is not valid JSON', async () => {
    const file = new File(['not json'], 'garbage.txt', { type: 'text/plain' })

    const result = await readProjectFile(file)

    expect(result.ok).toBe(false)
  })

  it('returns an error result for JSON that is not a valid Project File', async () => {
    const file = new File([JSON.stringify({ foo: 'bar' })], 'garbage.json', {
      type: 'application/json',
    })

    const result = await readProjectFile(file)

    expect(result.ok).toBe(false)
  })
})
