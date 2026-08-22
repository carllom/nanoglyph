// A fixed "YYYY-MM-DD HH:mm" (local time) format for displaying a saved
// timestamp in the project browser table — deliberately not
// `toLocaleString()`, whose output shape varies by environment/locale and
// would make both the UI and its tests unpredictable. Returns an em dash
// placeholder for a project that's never been updated.
export function formatUpdatedAt(timestamp: number | null): string {
  if (timestamp === null) return '—'
  const date = new Date(timestamp)
  const pad = (n: number): string => String(n).padStart(2, '0')
  const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${datePart} ${timePart}`
}
