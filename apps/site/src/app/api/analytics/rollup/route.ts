import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { ANALYTICS_QUEUE } from '@/jobs/analyticsRollup'
import { stationYesterday } from '@/lib/analytics-rollup/days'
import { rollupEnvironments } from '@/lib/analytics-rollup/run'
import { posthogReadConfig } from '@/lib/audience-report/posthog-api'

// The nightly rollup for the Analytics screens (`ANALYTICS.md`, "Rollup"). Called by the scheduler in `vercel.json` with
// `Authorization: Bearer $CRON_SECRET` (the secret every cron here uses); with no secret set it answers 401 to everyone. It queues one
// `analyticsRollup` job per environment for yesterday (station time) and runs the analytics queue, so the day, its result and any failure are
// in Payload's job log. It is off until `ANALYTICS_ROLLUP=on` (`rollupEnvironments`) and PostHog's read key is set, and answers with counts only.
//
// Vercel's schedules are UTC; 09:20 UTC is 3:20 or 4:20 a.m. in Pensacola, well after the station's midnight in either season, and gives
// PostHog time to take in the last events of the day.
export const maxDuration = 300

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })
  const environments = rollupEnvironments()
  if (environments.length === 0 || !posthogReadConfig()) return Response.json({ status: 'not_configured' }, { headers: { 'Cache-Control': 'no-store' } })

  const payload = await getPayload({ config: configPromise })
  const day = stationYesterday(new Date())
  for (const environment of environments) {
    await payload.jobs.queue({ task: 'analyticsRollup', input: { day, environment }, queue: ANALYTICS_QUEUE })
  }
  const result = await payload.jobs.run({ queue: ANALYTICS_QUEUE, limit: 10 })
  return Response.json({ status: 'ran', day, environments, remaining: result.remainingJobsFromQueried ?? 0 }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = handle
