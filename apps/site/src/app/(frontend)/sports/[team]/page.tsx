import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SportsBand, SportsTop } from '@/components/Sports/Sponsors'
import { TeamPage } from '@/components/Sports/TeamPage'
import { listPageRef } from '@/lib/analytics/pages'
import { loadFollowState } from '@/lib/sports/follow-store'
import { loadGames, loadSportsClips, loadStandings, loadStories, loadTeams } from '@/lib/sports/load'
import { loadSportsSponsors } from '@/lib/sports/sponsors'

export const dynamic = 'force-dynamic'

type Args = { params: Promise<{ team: string }> }

const find = async (slug: string) => (await loadTeams()).find((t) => t.slug === slug) ?? null

export default async function SportsTeamPage({ params }: Args) {
  const team = await find((await params).team)
  if (!team) notFound()
  const [games, stories, standings, sponsors, follow, clips] = await Promise.all([loadGames(team.id), loadStories({ team: team.id, limit: 8 }), loadStandings(team.id), loadSportsSponsors(), loadFollowState(), loadSportsClips({ team: team.id, limit: 12 })])
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <SportsTop sponsors={sponsors} />
      <TeamPage clips={clips} follow={follow} games={games} now={new Date()} standings={standings} stories={stories} team={team} />
      <SportsBand sponsors={sponsors} />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { team: slug } = await params
  const team = await find(slug)
  if (!team) return { title: 'Team not found' }
  return {
    title: `${team.name} · WUWF Sports`,
    description: `Schedule, results and coverage of UWF ${team.name}.`,
    alternates: { canonical: `/sports/${team.slug}` },
  }
}
