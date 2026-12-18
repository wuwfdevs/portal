import type { Metadata } from 'next'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { GameRow } from '@/components/Sports/parts'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGames, loadTeams } from '@/lib/sports/load'
import { stateOfGame } from '@/lib/sports/view'

export const dynamic = 'force-dynamic'

/** Scores and the next games across every program: the page the "Scores & schedule" links on the Sports boards lead to. */
export default async function SportsSchedulePage({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const wanted = (await searchParams).team
  const [teams, games] = await Promise.all([loadTeams(), loadGames('all')])
  const filter = teams.find((t) => t.slug === wanted) ?? null
  const active = new Set((filter ? [filter] : teams).map((t) => t.id))
  const now = new Date()
  const mine = games.filter((g) => active.has(g.teamId))
  const upcoming = mine.filter((g) => stateOfGame(g, now).kind !== 'final').slice(0, 24)
  const results = mine.filter((g) => stateOfGame(g, now).kind === 'final').reverse().slice(0, 24)
  return (
    <div className="container flex flex-col gap-10 pb-16 pt-10">
      <PageSeen page={listPageRef('sports')} />
      <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">{filter ? `${filter.name} schedule` : 'Scores & schedule'}</h1>
      <section aria-labelledby="up-h" className="flex flex-col gap-3">
        <h2 className="m-0 font-serif text-[1.375rem] font-semibold text-ink" id="up-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Next up</span></h2>
        {upcoming.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled right now.</p> : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(22rem,100%),1fr))]">{upcoming.map((g) => <GameRow game={g} key={g.id} now={now} />)}</div>
        )}
      </section>
      {results.length > 0 && (
        <section aria-labelledby="res-h" className="flex flex-col gap-3">
          <h2 className="m-0 font-serif text-[1.375rem] font-semibold text-ink" id="res-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Results</span></h2>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(22rem,100%),1fr))]">{results.map((g) => <GameRow game={g} key={g.id} now={now} />)}</div>
        </section>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'Scores & schedule · WUWF Sports', description: 'Scores and upcoming games for every UWF Argonaut program.', alternates: { canonical: '/sports/schedule' } }
