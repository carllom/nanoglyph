// Shared validation for a Font Project's name: used at creation and at
// rename, so the two can't drift into accepting different names. Returns the
// trimmed name, or null if that trim is empty (whitespace-only counts as
// blank).
export function normalizeProjectName(raw: string): string | null {
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : null
}
