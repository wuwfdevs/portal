// The small-number rules and the support surge rule, shared by the rollup and the Analytics screens. Pure.

/** A content flag (low or high engagement, social, search, mobile against the site's average) needs this many views in the range. */
export const FLAG_MIN_VIEWS = 25
/** A support rate (appeal click rate, clicks per 1,000 views) needs this many views. */
export const RATE_MIN_VIEWS = 500
/** A count below this is shown as "fewer than 10", never as its number. */
export const SHOW_MIN_COUNT = 10

/** A count as the screens show it: "fewer than 10" under `SHOW_MIN_COUNT`, else the number with thousands separators. */
export function countLabel(n: number): string {
  if (!Number.isFinite(n) || n < SHOW_MIN_COUNT) return 'fewer than 10'
  return Math.round(n).toLocaleString('en-US')
}

/** Whether a count may be shown as a number (and so used in a share or a chart). */
export const showsCount = (n: number): boolean => Number.isFinite(n) && n >= SHOW_MIN_COUNT

/** A flag says high at this many times the baseline (the range's average engagement, or the site's share of social, search or mobile)... */
export const FLAG_HIGH_MULTIPLE = 1.5
/** ...and low at this fraction of it. */
export const FLAG_LOW_MULTIPLE = 0.5

export const flagsAllowed = (views: number): boolean => views >= FLAG_MIN_VIEWS
export const rateAllowed = (views: number): boolean => views >= RATE_MIN_VIEWS

// ── Support surge ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A surge day has at least this many clicks through to the donation form... */
export const SURGE_MIN_CLICKS = 10
/** ...and at least this many times the trailing daily mean. */
export const SURGE_MULTIPLE = 2
/** The trailing window, in days, before the day itself. */
export const SURGE_WINDOW_DAYS = 28
/** Fewer days of history than this and no day is called a surge: a mean of three days says nothing. */
export const SURGE_MIN_HISTORY_DAYS = 7

export interface SurgeInputs {
  clicks: number
  /** The mean daily clicks over the trailing window's days that have a row, or null with too little history. */
  trailingMean: number | null
  historyDays: number
}

/** The trailing mean from the earlier days' clicks (at most the window's last `SURGE_WINDOW_DAYS`), or null with too little history. */
export function trailingMean(earlier: readonly number[]): { mean: number | null; days: number } {
  const window = earlier.slice(-SURGE_WINDOW_DAYS)
  if (window.length < SURGE_MIN_HISTORY_DAYS) return { mean: null, days: window.length }
  return { mean: window.reduce((a, b) => a + b, 0) / window.length, days: window.length }
}

/** A day with at least 10 clicks to the donation form and at least twice the trailing 28-day daily mean. */
export function isSurge({ clicks, trailingMean: mean }: Pick<SurgeInputs, 'clicks' | 'trailingMean'>): boolean {
  if (mean === null || clicks < SURGE_MIN_CLICKS) return false
  return clicks >= SURGE_MULTIPLE * mean
}
