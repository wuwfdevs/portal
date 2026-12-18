/**
 * The academic-year label a date belongs to: "2026-27". The year turns on August 1, station time, so a September football game and a January basketball game
 * land in the same year. The import supplies the athletics site's own season where it has one; this is the fallback for a game an editor adds.
 */
const TZ = 'America/Chicago'

export function seasonOf(date: Date | string | number): string | null {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric' }).formatToParts(d)
  const year = Number(parts.find((p) => p.type === 'year')?.value)
  const month = Number(parts.find((p) => p.type === 'month')?.value)
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null
  const start = month >= 8 ? year : year - 1
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}
