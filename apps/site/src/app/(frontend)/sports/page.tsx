import type { Metadata } from 'next'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SportsBand, SportsTop } from '@/components/Sports/Sponsors'
import { SportsHome } from '@/components/Sports/SportsHome'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGames, loadSportsClips, loadStories, loadTeams } from '@/lib/sports/load'
import { loadSportsSponsors } from '@/lib/sports/sponsors'

// The page depends on the clock (a game goes from upcoming to live to final) and the reads behind it are cached for a minute and refreshed when a
// team, game or standing is saved (`lib/sports/load`), so it is rendered per request.
export const dynamic = 'force-dynamic'

export default async function SportsPage() {
  const [teams, games, stories, clips, sponsors] = await Promise.all([loadTeams(), loadGames('all'), loadStories({ limit: 6 }), loadSportsClips({ limit: 8 }), loadSportsSponsors()])
  const active = new Set(teams.map((t) => t.id))
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <SportsTop sponsors={sponsors} />
      <SportsHome clips={clips} games={games.filter((g) => active.has(g.teamId))} now={new Date()} stories={stories} teams={teams} />
      <SportsBand sponsors={sponsors} />
    </>
  )
}

export const metadata: Metadata = {
  title: 'WUWF Sports',
  description: 'Scores, schedules and independent coverage of UWF Argonaut athletics from the WUWF newsroom.',
  alternates: { canonical: '/sports' },
}
