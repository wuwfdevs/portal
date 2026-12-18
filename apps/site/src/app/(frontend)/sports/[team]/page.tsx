import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { TeamPage } from '@/components/Sports/TeamPage'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGames, loadStandings, loadStories, loadTeams } from '@/lib/sports/load'

export const dynamic = 'force-dynamic'

type Args = { params: Promise<{ team: string }> }

const find = async (slug: string) => (await loadTeams()).find((t) => t.slug === slug) ?? null

export default async function SportsTeamPage({ params }: Args) {
  const team = await find((await params).team)
  if (!team) notFound()
  const [games, stories, standings] = await Promise.all([loadGames(team.id), loadStories({ team: team.id, limit: 8 }), loadStandings(team.id)])
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <TeamPage games={games} now={new Date()} standings={standings} stories={stories} team={team} />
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
