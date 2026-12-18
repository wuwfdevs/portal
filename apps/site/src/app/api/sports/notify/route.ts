import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { mailer } from '@/lib/email/mailer'
import { loadGames, loadStories } from '@/lib/sports/load'
import { alertMail, digestMail, reminderMail } from '@/lib/sports/signup-mail'
import { liveSignups, markSent } from '@/lib/sports/signup-store'
import { alertsDue, digestDue, remindersDue, stationDay } from '@/lib/sports/signups'
import { stateOfGame } from '@/lib/sports/view'
import { getServerSideURL } from '@/utilities/getURL'

// Sends the Sports emails that are due: game reminders, game-day alerts and the Friday digest, only to confirmed, not-ended signups (`lib/sports/signups`). Runs every
// 15 minutes. Same guard as the other Sports jobs: `Authorization: Bearer $CRON_SECRET`, and nothing is sent unless the site's mailer is configured. Answers with counts only.
export const maxDuration = 120

export async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 })
  const headers = { 'Cache-Control': 'no-store' }
  if (!mailer().isConfigured()) return Response.json({ status: 'mail-not-configured' }, { headers })

  await getPayload({ config: configPromise })
  const site = getServerSideURL()
  const now = new Date()
  const games = await loadGames('all')
  const byId = new Map(games.map((g) => [g.id, g]))
  const counts = { reminders: 0, alerts: 0, digests: 0, failed: 0 }
  const send = async (id: number, mail: Parameters<ReturnType<typeof mailer>['send']>[0]) => {
    const r = await mailer().send(mail)
    if (r.ok) await markSent(id, now)
    return r.ok
  }

  const reminders = remindersDue(await liveSignups('reminder'), (id) => { const g = byId.get(id); return g ? new Date(g.startsAt) : null }, now)
  for (const s of reminders) {
    const g = s.gameId ? byId.get(s.gameId) : undefined
    if (!g || ['final', 'canceled'].includes(stateOfGame(g, now).kind)) continue
    if (await send(s.id, reminderMail(site, s, g))) counts.reminders++
    else counts.failed++
  }

  const today = stationDay(now)
  const todays = (teamId: number) => games.some((g) => g.teamId === teamId && stationDay(new Date(g.startsAt)) === today && g.status !== 'canceled')
  for (const s of alertsDue(await liveSignups('alerts'), todays, now)) {
    const mine = games.filter((g) => g.teamId === s.teamId && stationDay(new Date(g.startsAt)) === today && g.status !== 'canceled')
    if (await send(s.id, alertMail(site, s, mine, now))) counts.alerts++
    else counts.failed++
  }

  const digest = digestDue(await liveSignups('newsletter'), now)
  if (digest.length > 0) {
    const week = 7 * 86_400_000
    const results = games.filter((g) => g.status === 'final' && now.getTime() - new Date(g.startsAt).getTime() < week && new Date(g.startsAt) <= now)
    const coming = games.filter((g) => new Date(g.startsAt) > now && new Date(g.startsAt).getTime() - now.getTime() < week).slice(0, 12)
    const stories = (await loadStories({ limit: 8 })).filter((x) => x.publishedAt && now.getTime() - new Date(x.publishedAt).getTime() < week)
    for (const s of digest) {
      if (await send(s.id, digestMail(site, s, { results, coming, stories }))) counts.digests++
      else counts.failed++
    }
  }
  return Response.json({ status: 'ran', ...counts }, { headers })
}

export const GET = handle
