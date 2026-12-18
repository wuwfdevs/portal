import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { GameCenter } from '@/components/Sports/GameCenter'
import { PageSeen } from '@/components/Analytics/PageSeen'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGame, loadSportsClips, loadStories, loadUpdates } from '@/lib/sports/load'
import { titleOf } from '@/lib/sports/view'

export const dynamic = 'force-dynamic'

type Args = { params: Promise<{ id: string }> }

const idOf = (v: string): number | null => (/^[1-9]\d{0,9}$/.test(v) ? Number(v) : null)

export default async function SportsGamePage({ params }: Args) {
  const id = idOf((await params).id)
  const game = id === null ? null : await loadGame(id)
  if (!game) notFound()
  const [stories, updates, clips] = await Promise.all([loadStories({ game: game.id, limit: 8 }), loadUpdates(game.id), loadSportsClips({ game: game.id, limit: 12 })])
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <GameCenter clips={clips} game={game} now={new Date()} stories={stories} updates={updates} />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const id = idOf((await params).id)
  const game = id === null ? null : await loadGame(id)
  if (!game) return { title: 'Game not found' }
  return { title: `${titleOf(game)} · WUWF Sports`, alternates: { canonical: `/sports/games/${game.id}` } }
}
