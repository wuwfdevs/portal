// Station days (America/Chicago), as the rollup and the Analytics screens count them. Pure. A day is `YYYY-MM-DD` and is checked strictly:
// only a real calendar date in that form ever reaches a query.

export const STATION_TIME_ZONE = 'America/Chicago'

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Whether `value` is a real calendar date written `YYYY-MM-DD` (2026-02-30 is not). */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const m = DAY.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (y < 2000 || y > 2100) return false
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

/** The station's date at an instant. */
export function stationDayOf(at: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: STATION_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** The day `n` days after `day` (before, for a negative `n`). Calendar arithmetic: a day is a date, not 24 hours. */
export function addDays(day: string, n: number): string {
  if (!isDay(day)) throw new Error('Not a day')
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Every day from `from` to `to`, both included, oldest first. At most `max` days, so a typo cannot ask for a century. */
export function daysBetween(from: string, to: string, max = 3660): string[] {
  if (!isDay(from) || !isDay(to) || from > to) return []
  const out: string[] = []
  for (let day = from; day <= to && out.length < max; day = addDays(day, 1)) out.push(day)
  return out
}

/** The number of days from `from` to `to`, both included (0 when `to` is before `from`). */
export const dayCount = (from: string, to: string): number => (isDay(from) && isDay(to) && from <= to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1 : 0)

/** Yesterday at the station: the day the nightly rollup closes. */
export const stationYesterday = (now: Date): string => addDays(stationDayOf(now), -1)
