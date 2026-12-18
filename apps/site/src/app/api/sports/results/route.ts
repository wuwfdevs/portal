import configPromise from '@payload-config'
import { getPayload } from 'payload'

// Reads box scores (from the athletics site) and conference standings (from the conference's site) into the Sports collections (`lib/sports/results-import.ts`).
// Same switch and secret as the schedule import: off unless `SPORTS_IMPORT=on`, and `Authorization: Bearer $CRON_SECRET` with no secret set answers 401 to everyone.
// It reads a few pages per run with a pause between them (the athletics site's robots.txt asks for 30 seconds) and answers with counts, never a page.
export const maxDuration = 300

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })
  if (process.env.SPORTS_IMPORT !== 'on') return Response.json({ status: 'off' }, { headers: { 'Cache-Control': 'no-store' } })

  const payload = await getPayload({ config: configPromise })
  const { runResultsImport } = await import('@/lib/sports/results-import')
  const { payloadResultsStore } = await import('@/lib/sports/results-store')
  const result = await runResultsImport({
    store: payloadResultsStore(payload),
    now: () => new Date(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    fetchText: async (url) => {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': 'WUWF-results-import', Accept: 'text/html' }, signal: AbortSignal.timeout(25_000), redirect: 'follow' })
        return { status: res.status, text: res.status === 200 ? await res.text() : '' }
      } catch {
        return null
      }
    },
  })
  return Response.json({ status: 'ran', ...result }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = handle
