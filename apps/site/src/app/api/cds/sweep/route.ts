import configPromise from '@payload-config'
import { getPayload } from 'payload'

// The daily sweep for sharing WUWF's stories with NPR's network (`CDS-DISTRIBUTION.md`, sections 3 and 6; `lib/network/outbound/sweep.ts`):
// it finds what the story hooks missed and queues the ordinary `cdsSync` job for each, which `/api/jobs/run` then runs. It writes nothing to
// CDS itself; with sharing on, it asks CDS which of our sent documents it still holds. It does nothing while sharing is off.
//
// Called by `vercel.json` once a day with `Authorization: Bearer $CRON_SECRET` (the secret every cron here uses); with no secret set it
// answers 401 to everyone. 08:40 UTC is the small hours in Pensacola. It answers with counts only.
export const maxDuration = 300

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })

  const payload = await getPayload({ config: configPromise })
  const { outboundDeps, payloadSweepStore } = await import('@/lib/network/outbound/payload-store')
  const { sweep } = await import('@/lib/network/outbound/sweep')
  const result = await sweep(await outboundDeps(payload), payloadSweepStore(payload))
  return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = handle
