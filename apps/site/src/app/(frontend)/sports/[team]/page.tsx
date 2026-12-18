import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { TeamPage } from '@/components/Sports/TeamPage'
import { loadGames, loadStories, loadTeams } from '@/lib/sports/load'

export const dynamic = 'force-dynamic'

type Args = { params: Promise<{ team: string }> }

const find = async (slug: string) => (await loadTeams()).find((t) => t.slug === slug) ?? null

export default async function SportsTeamPage({ params }: Args) {
  const team = await find((await params).team)
  if (!team) notFound()
  const [games, stories] = await Promise.all([loadGames(team.id), loadStories({ team: team.id, limit: 8 })])
  return <TeamPage games={games} now={new Date()} stories={stories} team={team} />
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
