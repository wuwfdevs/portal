import configPromise from '@payload-config'
import { getPayload } from 'payload'

// Runs Payload's job queues that have no other runner. Until this existed nothing ran them in a deployment, so a story or page scheduled to
// publish (or unpublish) at a time never changed: Payload queues `schedulePublish` with a `waitUntil` on its `default` queue and waits for
// something to run it (`CDS-DISTRIBUTION.md`, section 2). It also runs `cds`, the NPR network updates the story hooks queue
// (`jobs/cdsSync.ts`). The analytics rollup keeps its own route and queue.
//
// Called by `vercel.json` every five minutes with `Authorization: Bearer $CRON_SECRET` (the secret every cron here uses); with no secret set
// it answers 401 to everyone. A job whose time has not come is left for a later run. It answers with counts only.
export const maxDuration = 300

/** The queues this route drains, in order. A new queue that needs a regular runner is added here. */
export const RUN_QUEUES = ['default', 'cds'] as const

/** Jobs run per queue per call: enough for a morning of scheduled stories, small enough to finish inside one request. */
export const JOBS_PER_RUN = 25

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })

  const payload = await getPayload({ config: configPromise })
  const queues: Record<string, { remaining: number }> = {}
  for (const queue of RUN_QUEUES) {
    const result = await payload.jobs.run({ queue, limit: JOBS_PER_RUN })
    queues[queue] = { remaining: result.remainingJobsFromQueried ?? 0 }
  }
  return Response.json({ status: 'ran', queues }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = handle
export const POST = handle
