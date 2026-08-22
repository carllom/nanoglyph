import { describe, it, expect } from 'vitest'
import { formatUpdatedAt } from '../formatTimestamp'

describe('formatUpdatedAt', () => {
  it('formats a timestamp as a fixed local "YYYY-MM-DD HH:mm"', () => {
    const date = new Date(2026, 0, 5, 9, 3) // Jan 5 2026, 09:03 local time
    expect(formatUpdatedAt(date.getTime())).toBe('2026-01-05 09:03')
  })

  it('zero-pads single-digit month, day, hour, and minute', () => {
    const date = new Date(2026, 8, 2, 3, 7)
    expect(formatUpdatedAt(date.getTime())).toBe('2026-09-02 03:07')
  })

  it('returns an em dash for a project that has never been updated', () => {
    expect(formatUpdatedAt(null)).toBe('—')
  })
})
