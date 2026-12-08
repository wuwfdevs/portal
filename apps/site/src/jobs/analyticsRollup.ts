import type { TaskConfig } from 'payload'

import { posthogReadConfig } from '@/lib/audience-report/posthog-api'
import { isDay } from '@/lib/analytics-rollup/days'
import { ROLLUP_ENVIRONMENTS, type RollupEnvironment } from '@/lib/analytics-rollup/queries'
import { POPULAR_TAG } from '@/lib/popular/rank'

/** The queue the rollup runs in, so the cron route runs only these jobs. */
export const ANALYTICS_QUEUE = 'analytics'

type Io = {
  input: { day: string; environment: RollupEnvironment }
  output: { contentRows: number; siteRows: number; supportRows: number; surge: boolean; truncated: string }
}

/**
 * The nightly rollup of one station day for one environment (`lib/analytics-rollup/run.ts`), as a Payload job so each run, its result and a
 * failure are recorded in Payload's job log and a failed day is retried. Queued by `app/api/analytics/rollup` (the Vercel cron); the backfill
 * script calls `rollupDay` directly. Re-running a day replaces it. A finished day revalidates the `popular` tag (the List's Most popular order).
 */
export const analyticsRollupTask: TaskConfig<Io> = {
  slug: 'analyticsRollup',
  label: 'Analytics: roll up one day',
  retries: 2,
  inputSchema: [
    { name: 'day', type: 'text', required: true },
    { name: 'environment', type: 'select', required: true, options: [...ROLLUP_ENVIRONMENTS] },
  ],
  outputSchema: [
    { name: 'contentRows', type: 'number', required: true },
    { name: 'siteRows', type: 'number', required: true },
    { name: 'supportRows', type: 'number', required: true },
    { name: 'surge', type: 'checkbox', required: true },
    { name: 'truncated', type: 'text', required: true },
  ],
  handler: async ({ input, req }) => {
    if (!isDay(input.day) || !(ROLLUP_ENVIRONMENTS as readonly string[]).includes(input.environment)) throw new Error('Unknown day or environment')
    const posthog = posthogReadConfig()
    if (!posthog) throw new Error('PostHog is not set up (POSTHOG_PERSONAL_API_KEY, POSTHOG_PROJECT_ID).')
    // Imported here, not at the top: the Payload CLI loads this file through the config.
    const { rollupDay } = await import('@/lib/analytics-rollup/run')
    const summary = await rollupDay(req.payload, { day: input.day, environment: input.environment, posthog })
    // The day is finished: Most popular lists re-rank on their next draw instead of waiting out their hour (`lib/popular`). Outside a Next request (a
    // script) this is logged and skipped, and the hour does it.
    const { revalidateTag } = await import('@/lib/revalidate')
    revalidateTag(POPULAR_TAG, 'max')
    return {
      output: {
        contentRows: summary.contentRows,
        siteRows: summary.siteRows,
        supportRows: summary.supportRows,
        surge: summary.surge,
        truncated: summary.truncated.join(','),
      },
    }
  },
}
