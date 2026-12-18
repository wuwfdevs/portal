import configPromise from '@payload-config'
import { getPayload } from 'payload'

// Reads the athletics site's open calendar and brings the games up to date (`lib/sports/import.ts`; the rule for what the desk keeps is in `lib/sports/merge.ts`).
// Off unless `SPORTS_IMPORT=on`: the athletics department has not yet agreed to what the site may read, and the switch keeps a deployment from reading before it has.
//
// Called by `vercel.json` with `Authorization: Bearer $CRON_SECRET` (the secret every cron here uses); with no secret set it answers 401 to everyone.
// It answers with counts and the games it skipped, never the feed.
export const maxDuration = 300

const FEED = 'https://goargos.com/calendar.ashx/calendar.ics?sport_id=0'

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })
  if (process.env.SPORTS_IMPORT !== 'on') return Response.json({ status: 'off' }, { headers: { 'Cache-Control': 'no-store' } })

  const res = await fetch(process.env.SPORTS_FEED_URL || FEED, { headers: { 'User-Agent': 'WUWF-schedule-import' }, signal: AbortSignal.timeout(30_000) })
  if (!res.ok) return Response.json({ status: 'feed-error', http: res.status }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  const text = await res.text()
  // A page that is not a calendar (an error page, a login wall) must not be read as an empty one.
  if (!text.includes('BEGIN:VCALENDAR')) return Response.json({ status: 'feed-error', reason: 'not a calendar' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })

  const payload = await getPayload({ config: configPromise })
  const { runImport } = await import('@/lib/sports/import')
  const { payloadImportStore } = await import('@/lib/sports/payload-store')
  const result = await runImport(text, payloadImportStore(payload))
  return Response.json({ status: 'ran', ...result }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = handle
