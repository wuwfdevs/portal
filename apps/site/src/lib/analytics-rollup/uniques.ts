// Uniques over a range of days. Pure.
//
// Daily uniques cannot be added: a reader who comes on Monday and Tuesday is one browser, not two. So for a range the screens ask PostHog
// once, for distinct browsers over the whole range (`rangeUniquesQuery`, cached), when every day of it is still inside PostHog's data
// retention. A range that reaches past the retention (All time, or a year ago on a plan that keeps less) cannot be asked, so the screen shows
// the sum of daily uniques and says so ("sum of daily uniques"), never presenting it as a count of people. A single day is its own row.

import { addDays, dayCount, isDay } from './days'

/** How long PostHog keeps events on WUWF's plan, in days (`POSTHOG_RETENTION_DAYS`; PostHog's free plan keeps a year). */
export const DEFAULT_RETENTION_DAYS = 365

export function retentionDays(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.POSTHOG_RETENTION_DAYS)
  return Number.isInteger(n) && n >= 30 && n <= 3650 ? n : DEFAULT_RETENTION_DAYS
}

export type UniquesPlan =
  /** One day: the day's own row, which is a true count. */
  | { kind: 'day' }
  /** Ask PostHog once for the whole range. */
  | { kind: 'posthog'; from: string; to: string }
  /** Add the daily rows, and label the figure as a sum. */
  | { kind: 'sum'; label: 'Sum of daily uniques' }

/** How to get uniques for `from`–`to`, given today and the retention. A range with Chartbeat days is always a sum (Chartbeat is not in PostHog). */
export function uniquesPlan(from: string, to: string, today: string, retention: number, options: { hasChartbeatDays?: boolean } = {}): UniquesPlan {
  if (!isDay(from) || !isDay(to) || !isDay(today)) throw new Error('Not a day')
  if (from === to) return { kind: 'day' }
  const oldestKept = addDays(today, -(retention - 1))
  if (options.hasChartbeatDays || from < oldestKept || dayCount(from, to) > retention) return { kind: 'sum', label: 'Sum of daily uniques' }
  return { kind: 'posthog', from, to }
}
