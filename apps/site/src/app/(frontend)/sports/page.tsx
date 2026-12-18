import type { Metadata } from 'next'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SportsBand, SportsTop } from '@/components/Sports/Sponsors'
import { SportsHome } from '@/components/Sports/SportsHome'
import { listPageRef } from '@/lib/analytics/pages'
import { loadFollowState } from '@/lib/sports/follow-store'
import { loadGames, loadSportsClips, loadStories, loadTeams } from '@/lib/sports/load'
import { loadSportsSponsors } from '@/lib/sports/sponsors'

// The page depends on the clock (a game goes from upcoming to live to final) and the reads behind it are cached for a minute and refreshed when a
// team, game or standing is saved (`lib/sports/load`), so it is rendered per request.
export const dynamic = 'force-dynamic'

export default async function SportsPage() {
  const [teams, games, stories, transition, clips, sponsors, follow] = await Promise.all([loadTeams(), loadGames('all'), loadStories({ limit: 12 }), loadStories({ topic: 'd-i-transition', limit: 3 }), loadSportsClips({ limit: 8 }), loadSportsSponsors(), loadFollowState()])
  const active = new Set(teams.map((t) => t.id))
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <SportsTop sponsors={sponsors} />
      <SportsHome followed={follow.signedIn ? follow.followed : null} clips={clips} games={games.filter((g) => active.has(g.teamId))} now={new Date()} sponsorBand={<SportsBand sponsors={sponsors} />} stories={stories} teams={teams} transition={transition} />
    </>
  )
}

export const metadata: Metadata = {
  title: 'WUWF Sports',
  description: 'Scores, schedules and independent coverage of UWF Argonaut athletics from the WUWF newsroom.',
  alternates: { canonical: '/sports' },
}
