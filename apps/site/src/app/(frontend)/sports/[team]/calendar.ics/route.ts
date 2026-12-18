import { teamCalendar } from '@/lib/sports/calendar'
import { loadGames, loadTeams } from '@/lib/sports/load'
import { getServerSideURL } from '@/utilities/getURL'

export const dynamic = 'force-dynamic'

/** A team's schedule as a calendar file a reader can add or subscribe to. Public data only (the same games the team page lists). */
export async function GET(_req: Request, { params }: { params: Promise<{ team: string }> }) {
  const { team: slug } = await params
  const team = (await loadTeams()).find((t) => t.slug === slug)
  if (!team) return new Response('Not found', { status: 404 })
  const games = await loadGames(team.id)
  const body = teamCalendar({ teamName: team.name, games, origin: getServerSideURL(), now: new Date() })
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `inline; filename="${team.slug}.ics"`, 'cache-control': 'public, max-age=300' } })
}
