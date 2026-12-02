// The date range of an Analytics screen, read from the address and nothing else. Pure.
//
// The address carries `range` (a preset) or `from` and `to` (a custom range), `compare`, and the screen's own choices. Anything that is not
// exactly one of the known words or a real day is ignored and the default is used, so a query is only ever built from checked values.
// Every preset but Today ends yesterday (station time): a day's figures are final once the nightly rollup has run, as Chartbeat's
// historical view is.

import { addDays, dayCount, isDay } from '@/lib/analytics-rollup/days'

export const PRESETS = ['today', 'yesterday', '7d', '28d', '90d', 'year', '12m', 'all'] as const
export type Preset = (typeof PRESETS)[number]

export const PRESET_LABEL: Record<Preset, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 days',
  '28d': 'Last 28 days',
  '90d': 'Last 90 days',
  year: 'This year',
  '12m': 'Last 12 months',
  all: 'All time',
}

export const COMPARES = ['previous', 'last_year', 'none'] as const
export type Compare = (typeof COMPARES)[number]

export const COMPARE_LABEL: Record<Compare, string> = { previous: 'Previous period', last_year: 'Same period last year', none: 'No comparison' }

export type Grain = 'hour' | 'day' | 'week' | 'month'

export interface ScreenRange {
  preset: Preset | 'custom'
  from: string
  to: string
  /** Days in the range, both ends counted. */
  days: number
  compare: Compare
  /** The range compared with, or null for no comparison. */
  against: { from: string; to: string } | null
  grain: Grain
  /** Whether today is in the range: today is read from PostHog, not the daily tables. */
  includesToday: boolean
}

/** The longest range: ten years, as `daysBetween` allows. */
export const MAX_RANGE_DAYS = 3660

const pick = <T extends string>(value: unknown, list: readonly T[]): T | null =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : null

/** The same day a year earlier (Feb. 29 becomes Feb. 28). */
export function yearBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const candidate = `${y - 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return isDay(candidate) ? candidate : `${y - 1}-${String(m).padStart(2, '0')}-28`
}

/** A chart's grain: hours for one day, days up to about a quarter, weeks up to about a year, months beyond. */
export function grainOf(days: number): Grain {
  if (days <= 1) return 'hour'
  if (days <= 92) return 'day'
  return days <= 400 ? 'week' : 'month'
}

function presetDays(preset: Preset, today: string, earliest: string | null): { from: string; to: string } {
  const yesterday = addDays(today, -1)
  switch (preset) {
    case 'today':
      return { from: today, to: today }
    case 'yesterday':
      return { from: yesterday, to: yesterday }
    case '7d':
      return { from: addDays(yesterday, -6), to: yesterday }
    case '28d':
      return { from: addDays(yesterday, -27), to: yesterday }
    case '90d':
      return { from: addDays(yesterday, -89), to: yesterday }
    case 'year': {
      const first = `${today.slice(0, 4)}-01-01`
      // On Jan. 1 "this year" has no finished day yet: it is today.
      return first > yesterday ? { from: today, to: today } : { from: first, to: yesterday }
    }
    case '12m':
      return { from: yearBefore(today), to: yesterday }
    case 'all': {
      const from = earliest && isDay(earliest) && earliest <= yesterday ? earliest : yesterday
      return { from: dayCount(from, yesterday) > MAX_RANGE_DAYS ? addDays(yesterday, -(MAX_RANGE_DAYS - 1)) : from, to: yesterday }
    }
  }
}

/**
 * The range an address asks for. `today` is the station's today; `earliest` is the first day the tables hold (for All time). A custom range
 * needs two real days, in order, not after today and at most `MAX_RANGE_DAYS` long; otherwise the default (Yesterday) is used.
 */
export function parseRange(params: Record<string, unknown>, today: string, earliest: string | null = null): ScreenRange {
  if (!isDay(today)) throw new Error('Not a day')
  const compare = pick(params.compare, COMPARES) ?? 'previous'
  let preset: Preset | 'custom' = pick(params.range, PRESETS) ?? 'yesterday'
  let { from, to } = presetDays(preset, today, earliest)
  const f = params.from
  const t = params.to
  if (params.range === undefined && isDay(f) && isDay(t) && f <= t && t <= today && f >= '2000-01-01' && dayCount(f, t) <= MAX_RANGE_DAYS) {
    preset = 'custom'
    from = f
    to = t
  }
  const days = dayCount(from, to)
  const against =
    compare === 'none' ? null : compare === 'previous' ? { from: addDays(from, -days), to: addDays(from, -1) } : { from: yearBefore(from), to: yearBefore(to) }
  return { preset, from, to, days, compare, against, grain: grainOf(days), includesToday: to === today }
}

/** The address parameters that give this range back (custom ranges by their days, presets by name). */
export function rangeParams(range: Pick<ScreenRange, 'preset' | 'from' | 'to' | 'compare'>): Record<string, string> {
  const out: Record<string, string> = range.preset === 'custom' ? { from: range.from, to: range.to } : { range: range.preset }
  if (range.compare !== 'previous') out.compare = range.compare
  return out
}

// ── Words ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** AP style: Jan., Feb., Aug., Sept., Oct., Nov., Dec.; March to July in full. */
const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.']
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const parts = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return { y, m, d }
}

/** "Dec. 1, 2026"; without the year when `withYear` is false. */
export function dayLabel(day: string, withYear = true): string {
  const { y, m, d } = parts(day)
  return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`
}

/** "November 2026", for a calendar's heading. */
export const monthLabel = (year: number, month: number): string => `${MONTHS_FULL[month - 1]} ${year}`

/** Two days as a span: "Nov. 4 to Dec. 1, 2026", "Dec. 28, 2025 to Jan. 3, 2026", or one day. */
export function spanLabel(from: string, to: string): string {
  if (from === to) return dayLabel(from)
  const a = parts(from)
  const b = parts(to)
  return a.y === b.y ? `${dayLabel(from, false)} to ${dayLabel(to)}` : `${dayLabel(from)} to ${dayLabel(to)}`
}

/** What the date button says: "Yesterday, Dec. 1, 2026", "Last 28 days, Nov. 4 to Dec. 1, 2026", "Nov. 3 to Nov. 9, 2026". */
export function rangeLabel(range: Pick<ScreenRange, 'preset' | 'from' | 'to'>): string {
  const span = spanLabel(range.from, range.to)
  return range.preset === 'custom' ? span : `${PRESET_LABEL[range.preset]}, ${span}`
}

/** The comparison, short: "vs. Nov. 30", "vs. Oct. 7 to Nov. 3", or null. */
export function compareLabel(range: Pick<ScreenRange, 'against' | 'from'>): string | null {
  if (!range.against) return null
  const sameYear = range.against.to.slice(0, 4) === range.from.slice(0, 4)
  const { from, to } = range.against
  if (from === to) return `vs. ${dayLabel(from, !sameYear)}`
  return `vs. ${dayLabel(from, !sameYear && from.slice(0, 4) !== to.slice(0, 4))} to ${dayLabel(to, !sameYear)}`
}

// ── Chart buckets ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Bucket {
  key: string
  label: string
}

const weekStart = (day: string): string => {
  // Weeks start on Sunday, as the calendar does.
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay()
  return addDays(day, -dow)
}

/** The bucket a day falls in for a grain (`hour` charts are built from hours, not days). */
export function bucketOf(day: string, grain: Grain): string {
  if (grain === 'week') return weekStart(day)
  if (grain === 'month') return day.slice(0, 7)
  return day
}

const HOUR_LABEL = (h: number) => (h === 0 ? '12a' : h === 12 ? 'Noon' : h < 12 ? `${h}a` : `${h - 12}p`)

/** The buckets of a range, in order, with their axis labels. */
export function bucketsOf(from: string, to: string, grain: Grain): Bucket[] {
  if (grain === 'hour') return Array.from({ length: 24 }, (_, h) => ({ key: String(h), label: HOUR_LABEL(h) }))
  const out: Bucket[] = []
  const seen = new Set<string>()
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const key = bucketOf(d, grain)
    if (seen.has(key)) continue
    seen.add(key)
    const { y, m } = parts(d)
    out.push({ key, label: grain === 'month' ? `${MONTHS[m - 1]} ${String(y).slice(2)}` : dayLabel(key, false) })
  }
  return out
}
