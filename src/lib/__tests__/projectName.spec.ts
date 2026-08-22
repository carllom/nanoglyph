import { describe, it, expect } from 'vitest'
import { normalizeProjectName } from '../projectName'

describe('normalizeProjectName', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeProjectName('  My Font  ')).toBe('My Font')
  })

  it('returns null for a blank or whitespace-only name', () => {
    expect(normalizeProjectName('')).toBeNull()
    expect(normalizeProjectName('   ')).toBeNull()
  })

  it('leaves an already-clean name untouched', () => {
    expect(normalizeProjectName('My Font')).toBe('My Font')
  })
})
