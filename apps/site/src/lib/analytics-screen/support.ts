// Analytics > Support: what leads people toward giving. Pure: the loader (`support-load.ts`) reads the daily tables and today's PostHog rows,
// and everything here turns them into what the screen draws. The site sees a click through to the donation form, never a gift.

import { addDays, dayCount } from '@/lib/analytics-rollup/days'
import type { ContentDayRow, PageDayRow, SupportDayRow } from '@/lib/analytics-rollup/shape'
import type { SupportDay, SupportPage } from '@/lib/analytics-rollup/store'
import { countLabel, isSurge, rateAllowed, RATE_MIN_VIEWS, showsCount, SHOW_MIN_COUNT, SURGE_WINDOW_DAYS, trailingMean } from '@/lib/analytics-rollup/thresholds'

import { bucketOf, bucketsOf, dayLabel, grainOf, type Grain } from './range'
import { changeOf, chipOf, csvCell, keyOf, LABELS, metaOf, pageKeyOf, type ContentInfo, type ContentKey, type PageInfo, type PageKey, type Tile, type TableRow } from './report'

// ── Totals and tiles ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SupportTotals {
  appealsSeen: number
  appealsClicked: number
  giveVisits: number
  formClicks: number
  /** Clicks to the form with a monthly gift chosen, and with any choice recorded. */
  monthly: number
  choices: number
}

/** The range's totals from its summed rows (the `total` row and the `choice` breakdown). */
export function totalsOf(rows: readonly SupportDayRow[]): SupportTotals {
  const total = rows.filter((r) => r.dimension === 'total')
  const sum = (k: 'appealsSeen' | 'appealsClicked' | 'giveVisits' | 'formClicks') => total.reduce((n, r) => n + r[k], 0)
  const choice = rows.filter((r) => r.dimension === 'choice' && r.value !== 'unknown')
  return {
    appealsSeen: sum('appealsSeen'),
    appealsClicked: sum('appealsClicked'),
    giveVisits: sum('giveVisits'),
    formClicks: sum('formClicks'),
    monthly: choice.filter((r) => r.value === 'monthly').reduce((n, r) => n + r.formClicks, 0),
    choices: choice.reduce((n, r) => n + r.formClicks, 0),
  }
}

export type SupportTileKey = 'appealsSeen' | 'appealsClicked' | 'giveVisits' | 'formClicks' | 'monthly'
export const SUPPORT_TILE_LABEL: Record<SupportTileKey, string> = {
  appealsSeen: 'Appeals seen',
  appealsClicked: 'Appeal clicks',
  giveVisits: 'Give page visits',
  formClicks: 'Clicks to donation form',
  monthly: 'Choosing monthly',
}

const pct = (n: number) => `${Math.round(n * 100)}%`
const monthlyShare = (t: SupportTotals): number | null => (showsCount(t.choices) ? t.monthly / t.choices : null)

/**
 * The funnel, left to right. A count under 10 reads "fewer than 10" and is never compared; a rate needs 500 appeals seen; the monthly share
 * needs 10 clicks with a choice, and its change is in points (a share of a share says nothing).
 */
export type SupportTile = Omit<Tile, 'key'> & { key: SupportTileKey }

export function supportTilesOf(now: SupportTotals, before: SupportTotals | null): SupportTile[] {
  const count = (key: Exclude<SupportTileKey, 'monthly'>, note: string | null = null): SupportTile => ({
    key,
    label: SUPPORT_TILE_LABEL[key],
    value: countLabel(now[key]),
    change: before && showsCount(now[key]) && showsCount(before[key]) ? changeOf(now[key], before[key]) : null,
    note,
  })
  const share = monthlyShare(now)
  const shareBefore = before ? monthlyShare(before) : null
  const points = share !== null && shareBefore !== null ? Math.round((share - shareBefore) * 100) : null
  return [
    count('appealsSeen'),
    count('appealsClicked', rateAllowed(now.appealsSeen) ? `${(Math.round((now.appealsClicked / now.appealsSeen) * 1000) / 10).toFixed(1)}% of appeals seen` : null),
    count('giveVisits'),
    count('formClicks', 'From the Give page'),
    {
      key: 'monthly' as const,
      label: SUPPORT_TILE_LABEL.monthly,
      value: share === null ? '—' : pct(share),
      change: points === null ? null : { text: `${Math.abs(points)} ${Math.abs(points) === 1 ? 'pt' : 'pts'}`, direction: points > 0 ? 'up' : points < 0 ? 'down' : 'same' },
      note: share === null ? 'Fewer than 10 clicks with a choice' : 'Of clicks to the form',
    },
  ]
}

// ── The daily chart ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type SupportMeasure = 'form' | 'appeal'
export const SUPPORT_MEASURES: readonly SupportMeasure[] = ['form', 'appeal']
export const SUPPORT_MEASURE_LABEL: Record<SupportMeasure, string> = { form: 'Donation form', appeal: 'Appeal clicks' }

const measureOf = (d: Pick<SupportDay, 'formClicks' | 'appealsClicked'>, m: SupportMeasure) => (m === 'form' ? d.formClicks : d.appealsClicked)

export interface SupportBar {
  key: string
  label: string
  /** The first day of the bucket, and its last (a day's bar: the same). */
  from: string
  to: string
  value: number
  /** The 28-day usual for a day (the mean of the days before it that have a row, at least 7); null for a week or month or too little history. */
  usual: number | null
  /** Surge days in the bucket (a day's bar: 0 or 1). Form clicks only. */
  surges: string[]
}

export interface SupportChart {
  measure: SupportMeasure
  grain: Exclude<Grain, 'hour'>
  bars: SupportBar[]
  max: number
}

/**
 * The chart's bars for the range. `days` holds the range's days and, before it, up to 28 more for the usual line (a day with no row is not
 * counted in the mean, as in the rollup). Daily up to 92 days, then by week or month, which have no usual line.
 */
export function supportChartOf(days: readonly SupportDay[], from: string, to: string, measure: SupportMeasure): SupportChart {
  const g = grainOf(dayCount(from, to))
  const grain: SupportChart['grain'] = g === 'hour' ? 'day' : g
  const byDay = new Map(days.map((d) => [d.day, d]))
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day))
  const usualFor = (day: string): number | null => {
    const earlier = sorted.filter((d) => d.day < day && d.day >= addDays(day, -SURGE_WINDOW_DAYS)).map((d) => measureOf(d, measure))
    return trailingMean(earlier).mean
  }
  const bars: SupportBar[] = bucketsOf(from, to, grain).map((b) => ({ key: b.key, label: b.label, from: '', to: '', value: 0, usual: null, surges: [] }))
  const index = new Map(bars.map((b, i) => [b.key, i]))
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const bar = bars[index.get(bucketOf(d, grain))!]!
    if (!bar.from) bar.from = d
    bar.to = d
    const row = byDay.get(d)
    if (row) {
      bar.value += measureOf(row, measure)
      if (measure === 'form' && row.surge) bar.surges.push(d)
    }
    if (grain === 'day') bar.usual = usualFor(d)
  }
  const max = Math.max(0, ...bars.map((b) => Math.max(b.value, b.usual ?? 0)))
  return { measure, grain, bars, max }
}

/** The surge days of a range, newest first. */
export const surgeDaysOf = (days: readonly SupportDay[], from: string, to: string): SupportDay[] =>
  days.filter((d) => d.surge && d.day >= from && d.day <= to).sort((a, b) => b.day.localeCompare(a.day))

/** Today's surge test, live, from the stored days before it (the rollup stores the same test tonight). */
export function withSurge(today: Omit<SupportDay, 'trailingMean' | 'historyDays' | 'surge'>, earlier: readonly number[]): SupportDay {
  const { mean, days } = trailingMean(earlier)
  return { ...today, trailingMean: mean, historyDays: days, surge: isSurge({ clicks: today.formClicks, trailingMean: mean }) }
}

// ── A surge day ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]!

/** The fewest earlier same weekdays a weekday usual is made from: one Tuesday is not a usual. */
export const WEEKDAY_USUAL_MIN_DAYS = 2

/**
 * What a day of the week usually brings: the mean form clicks of the same weekday in the 28 days before it (up to four), counting only days
 * that have a row; null with fewer than two. It is what the surge panel compares a day with, because giving has a weekly rhythm; whether a day
 * is a surge is still the rollup's rule (`isSurge`: the 28-day mean of every day).
 */
export function weekdayUsualOf(days: readonly Pick<SupportDay, 'day' | 'formClicks'>[], day: string): { mean: number; days: number } | null {
  const byDay = new Map(days.map((d) => [d.day, d.formClicks]))
  const same = [7, 14, 21, 28].map((n) => byDay.get(addDays(day, -n))).filter((v): v is number => v !== undefined)
  if (same.length < WEEKDAY_USUAL_MIN_DAYS) return null
  return { mean: same.reduce((a, b) => a + b, 0) / same.length, days: same.length }
}

const oneDecimal = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '')

export interface SurgePanel {
  day: string
  heading: string
  /** The day against its weekday's usual ("Usual for a Tuesday: 6 · 15 more than expected"); null with too little history. */
  weekday: string | null
  /** The surge rule's own comparison: the 28-day usual of every day. */
  usual: string | null
  /** Content seen before the click in the same visits. */
  content: { key: string; title: string; href: string | null; adminHref: string | null; chip: TableRow['chip']; meta: string | null; visits: string; share: number | null }[]
  /** How the visits that clicked through arrived. */
  arrival: { value: string; label: string; share: number }[]
  /** Visits that clicked through to the form that day. */
  visits: number
}

/** How a visit arrived, as the rollup names it (`arrivalOf`): a network by name, a tagged station email as Newsletter, else the source. */
export const ARRIVAL_LABELS: Record<string, string> = {
  ...LABELS.source,
  newsletter: 'Newsletter',
  facebook: 'Facebook',
  instagram: 'Instagram',
  threads: 'Threads',
  x: 'X',
  linkedin: 'LinkedIn',
  reddit: 'Reddit',
  bluesky: 'Bluesky',
  nextdoor: 'Nextdoor',
  youtube: 'YouTube',
  tiktok: 'TikTok',
}
const ARRIVAL_ORDER = ['internal', 'direct', 'newsletter', 'email', 'search', 'facebook', 'instagram', 'threads', 'x', 'linkedin', 'reddit', 'bluesky', 'nextdoor', 'youtube', 'tiktok', 'social', 'ai', 'links']

/**
 * The panel under the chart for a surge day: the day's clicks against its weekday's usual and the 28-day usual, the content and pages seen
 * earlier in the visits that clicked through, ranked together (visits, and share of those visits: a visit can include more than one item, so
 * the shares add up to more than 100%), and how those visits arrived. A count under 10 reads "fewer than 10" and has no share.
 */
export function surgePanelOf(
  day: SupportDay,
  read: { arrival: readonly SupportDayRow[]; content: readonly { contentType: ContentDayRow['contentType']; contentId: number; visits: number }[]; pages?: readonly SupportPage[] },
  info: ReadonlyMap<ContentKey, ContentInfo>,
  label: (d: string) => string,
  limit = 10,
  extra: { pageInfo?: ReadonlyMap<PageKey, PageInfo>; weekdayUsual?: { mean: number; days: number } | null } = {},
): SurgePanel {
  const visits = read.arrival.reduce((n, r) => n + r.sessions, 0)
  const mean = day.trailingMean
  const usual =
    mean === null
      ? null
      : `28-day usual: ${(Math.round(mean * 10) / 10).toFixed(1)} a day · ${mean > 0 ? `${(Math.round((day.formClicks / mean) * 10) / 10).toFixed(1)}× usual · ` : ''}${Math.max(0, Math.round(day.formClicks - mean))} more than usual`
  // Arrival counts visits from the visit table and this from the path query: held to 100% if the two disagree by a visit or two.
  const shareOf = (n: number) => (showsCount(n) && visits > 0 ? Math.min(1, n / visits) : null)
  const items = [
    ...read.content.map((c) => {
      const key = keyOf(c)
      const i = info.get(key)
      return {
        n: c.visits,
        key,
        title: i?.title ?? `${c.contentType === 'post' ? 'Story' : c.contentType === 'show' ? 'Show' : 'Clip'} ${c.contentId} (no longer found)`,
        href: i?.href ?? null,
        adminHref: i?.adminHref ?? null,
        chip: chipOf(i),
        meta: metaOf(i, label),
      }
    }),
    ...(read.pages ?? []).map((p) => {
      const key = pageKeyOf(p)
      const i = extra.pageInfo?.get(key)
      return { n: p.visits, key, title: i?.title || `Page (${p.pageKind} ${p.pageId})`, href: i?.href ?? null, adminHref: i?.adminHref ?? null, chip: 'Page' as const, meta: i?.label ?? null }
    }),
  ].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
  const content = items.slice(0, limit).map(({ n, ...c }) => ({ ...c, visits: countLabel(n), share: shareOf(n) }))
  const wk = extra.weekdayUsual ?? null
  const expected = wk ? Math.round(wk.mean) : null
  const arrival = showsCount(visits)
    ? read.arrival
        .filter((r) => r.sessions > 0)
        .map((r) => ({ value: r.value, label: ARRIVAL_LABELS[r.value] ?? r.value, share: r.sessions / visits }))
        .sort((a, b) => b.share - a.share || ARRIVAL_ORDER.indexOf(a.value) - ARRIVAL_ORDER.indexOf(b.value))
    : []
  return {
    day: day.day,
    heading: `${weekday(day.day)}, ${dayLabel(day.day, false)}: ${countLabel(day.formClicks)} clicks to the donation form`,
    weekday:
      wk && expected !== null
        ? `Usual for a ${weekday(day.day)}: ${oneDecimal(wk.mean)} · ${day.formClicks >= expected ? `${day.formClicks - expected} more` : `${expected - day.formClicks} fewer`} than expected`
        : null,
    usual,
    content,
    arrival,
    visits,
  }
}

// ── Content that led to support ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SupportRow {
  key: string
  title: string
  href: string | null
  adminHref: string | null
  chip: TableRow['chip']
  meta: string | null
  views: number
  seen: number
  clicked: number
  /** Visits in which it came before a click to the donation form. */
  toForm: number
  /** The chosen measure per 1,000 views, only with 500 views or more. */
  perThousand: number | null
}

/**
 * Stories, episodes, shows, clips and pages that led to support, by the chosen measure (visits to the form, or appeal clicks), most first. A
 * page (the home page, a hub) is marked "Page"; its appeals are the ones seen on it.
 */
export function supportTableOf(
  content: readonly ContentDayRow[],
  info: ReadonlyMap<ContentKey, ContentInfo>,
  measure: SupportMeasure,
  label: (d: string) => string,
  pages: { rows: readonly PageDayRow[]; info: ReadonlyMap<PageKey, PageInfo> } | null = null,
): SupportRow[] {
  const value = (r: { supportSessions: number; appealsClicked: number }) => (measure === 'form' ? r.supportSessions : r.appealsClicked)
  const pageRows: (SupportRow & { n: number })[] = (pages?.rows ?? [])
    .filter((p) => p.dimension === 'total' && value(p) > 0)
    .map((p) => {
      const key = pageKeyOf(p)
      const i = pages?.info.get(key)
      return {
        n: value(p),
        key,
        title: i?.title || `Page (${p.pageKind} ${p.pageId})`,
        href: i?.href ?? null,
        adminHref: i?.adminHref ?? null,
        chip: 'Page' as const,
        meta: i?.label ?? null,
        views: p.views,
        seen: p.appealsSeen,
        clicked: p.appealsClicked,
        toForm: p.supportSessions,
        perThousand: rateAllowed(p.views) ? (value(p) / p.views) * 1000 : null,
      }
    })
  const contentRows: (SupportRow & { n: number })[] = content
    .filter((r) => value(r) > 0)
    .sort((a, b) => value(b) - value(a) || b.appealsSeen - a.appealsSeen || a.contentId - b.contentId)
    .map((r) => {
      const key = keyOf(r)
      const i = info.get(key)
      return {
        key,
        title: i?.title ?? `${r.contentType === 'post' ? 'Story' : r.contentType === 'show' ? 'Show' : 'Clip'} ${r.contentId} (no longer found)`,
        href: i?.href ?? null,
        adminHref: i?.adminHref ?? null,
        chip: chipOf(i),
        meta: metaOf(i, label),
        views: r.views,
        seen: r.appealsSeen,
        clicked: r.appealsClicked,
        toForm: r.supportSessions,
        perThousand: rateAllowed(r.views) ? (value(r) / r.views) * 1000 : null,
        n: value(r),
      }
    })
  // Content first on a tie, in the order above; a page with more is ranked above it.
  return [...contentRows.map((r, i) => ({ r, i })), ...pageRows.map((r, i) => ({ r, i: contentRows.length + i }))]
    .sort((a, b) => b.r.n - a.r.n || a.i - b.i)
    .map(({ r: { n: _n, ...row } }) => row)
}

export const fmtPerThousand = (v: number | null): string => (v === null ? '—' : v >= 10 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1))

// ── Appeal click rate by place, format and frequency ─────────────────────────────────────────────────────────────────────────────────────

export interface RateGroup {
  key: 'surface' | 'format' | 'who'
  title: string
  /** `rate`: clicks per appeal seen, bars against the highest; `share`: a share of the whole, bars as the share itself. */
  measure: 'rate' | 'share'
  /** `sub` is the count behind the figure ("2,900 seen", "16 clicks"); `rate` is null when that count is too small, and `held` says why. */
  rows: { value: string; label: string; sub: string; rate: number | null; held: string | null }[]
  empty: string | null
}

const RATE_LABELS: Record<'surface' | 'format', Record<string, string>> = {
  surface: { story: 'In a story', home: 'Home page', section: 'Section pages' },
  format: { text: 'Text stories', audio: 'Audio stories and episodes', video: 'Video stories', live: 'Live coverage', none: 'Not in a story' },
}
const RATE_ORDER: Record<'surface' | 'format', string[]> = {
  surface: ['story', 'home', 'section'],
  format: ['text', 'audio', 'video', 'live', 'none'],
}
const RATE_TITLE: Record<'surface' | 'format', string> = {
  surface: 'Appeal click rate by place',
  format: 'Appeal click rate by format',
}

/**
 * Who clicks to give: each visitor frequency's share of the clicks to the donation form (loyal, returning, new), from the visits that made
 * them. Shares need 10 clicks in all; below that the counts show and the shares do not.
 */
export function whoClicksOf(rows: readonly SupportDayRow[]): RateGroup {
  const clicks = new Map<string, number>()
  for (const r of rows) if (r.dimension === 'frequency') clicks.set(r.value, (clicks.get(r.value) ?? 0) + r.formClicks)
  const total = [...clicks.values()].reduce((a, b) => a + b, 0)
  const enough = showsCount(total)
  const out = ['loyal', 'returning', 'new']
    .filter((v) => (clicks.get(v) ?? 0) > 0)
    .map((v) => {
      const n = clicks.get(v)!
      return { value: v, label: LABELS.frequency![v] ?? v, sub: `${countLabel(n)} ${n === 1 ? 'click' : 'clicks'}`, rate: enough ? n / total : null, held: enough ? null : 'Fewer than 10 clicks in all' }
    })
  return { key: 'who', title: 'Who clicks to give', measure: 'share', rows: out, empty: out.length ? null : 'No clicks to the donation form in this range.' }
}

/** The appeal click rate (clicks per appeal seen) by place and by the story's format (a rate needs 500 appeals seen), and who clicks to give. */
export function rateGroupsOf(rows: readonly SupportDayRow[]): RateGroup[] {
  const rates = (['surface', 'format'] as const).map((key): RateGroup => {
    const sums = new Map<string, { seen: number; clicked: number }>()
    for (const r of rows) {
      if (r.dimension !== key) continue
      const s = sums.get(r.value) ?? { seen: 0, clicked: 0 }
      s.seen += r.appealsSeen
      s.clicked += r.appealsClicked
      sums.set(r.value, s)
    }
    const order = [...RATE_ORDER[key], ...[...sums.keys()].filter((v) => !RATE_ORDER[key].includes(v)).sort()]
    const out = order
      .filter((v) => (sums.get(v)?.seen ?? 0) > 0)
      .map((v) => {
        const s = sums.get(v)!
        const allowed = rateAllowed(s.seen)
        return { value: v, label: RATE_LABELS[key][v] ?? v, sub: `${countLabel(s.seen)} seen`, rate: allowed ? s.clicked / s.seen : null, held: allowed ? null : `Under ${RATE_MIN_VIEWS} seen` }
      })
    return { key, title: RATE_TITLE[key], measure: 'rate', rows: out, empty: out.length ? null : 'No appeals seen in this range.' }
  })
  return [...rates, whoClicksOf(rows)]
}

// ── Words ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const SURGE_RULE = `A day is marked as a surge when it has at least 10 clicks to the donation form and at least twice the 28-day usual (the mean of the days before it). Select a surge day to see what led to it.`
export const RATE_RULE = `Rates show only for items with ${RATE_MIN_VIEWS.toLocaleString('en-US')} or more views (an appeal rate: appeals seen) in the range; fewer than ${SHOW_MIN_COUNT} shows as "fewer than 10".`
export const ARRIVAL_NOTE = 'On-air mentions and untagged links in emails are not visible here; tag links in station emails so they show up as Newsletter.'
export const SUPPORT_NOTE =
  'The site sees a click to the donation form, not the gift. Completed gifts, amounts and donors stay with the donation form. ' +
  'Gifts that follow an on-air mention, an email or a later visit are not linked to a story here. Counts only visitors who did not decline analytics.'

/** The table as CSV, with the range and the notes under it. Counts under 10 read "fewer than 10", as on the screen. */
export function supportCsv(rows: readonly SupportRow[], measure: SupportMeasure, heading: string): string {
  const head = ['Content', 'Views', 'Appeal seen', 'Appeal clicked', 'Visits to the donation form', `${SUPPORT_MEASURE_LABEL[measure]} per 1,000 views`, 'Address']
  const lines = [head.map(csvCell).join(',')]
  for (const r of rows)
    lines.push([r.title, countLabel(r.views), countLabel(r.seen), countLabel(r.clicked), countLabel(r.toForm), fmtPerThousand(r.perThousand), r.href ?? ''].map(csvCell).join(','))
  lines.push('', csvCell(heading), csvCell(RATE_RULE), csvCell(SUPPORT_NOTE))
  return lines.join('\r\n') + '\r\n'
}
