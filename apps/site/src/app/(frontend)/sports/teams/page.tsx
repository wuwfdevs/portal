import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { CONDENSED } from '@/components/Sports/fonts'
import { teamHref } from '@/components/Sports/parts'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGames, loadTeams, recordText } from '@/lib/sports/load'
import { dayLabel, stateOfGame, titleOf } from '@/lib/sports/view'

export const dynamic = 'force-dynamic'

/** Every program, the page "See all N teams" on the Sports front leads to. */
export default async function SportsTeamsPage() {
  const [teams, games] = await Promise.all([loadTeams(), loadGames('all')])
  const now = new Date()
  return (
    <div className="container flex flex-col gap-8 pb-16 pt-10">
      <PageSeen page={listPageRef('sports')} />
      <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Teams</h1>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
        {teams.map((t) => {
          const mine = games.filter((g) => g.teamId === t.id)
          const rec = recordText(mine)
          const n = mine.find((g) => stateOfGame(g, now).kind === 'upcoming')
          return (
            <Link className="flex flex-col gap-1.5 rounded-lg border border-rule px-5 py-4 text-ink hover:no-underline" href={teamHref(t.slug)} key={t.id}>
              <span className="flex items-baseline justify-between gap-3">
                <span className={`${CONDENSED} text-[1.3125rem] uppercase tracking-[0.02em]`}>{t.name}</span>
                <span className="text-[0.8125rem] text-ink-3">{t.kind === 'contest' && rec.played > 0 ? rec.text : ''}</span>
              </span>
              <span className="text-[0.8125rem] text-ink-3">{n ? `${dayLabel(n.startsAt)} ${titleOf(n).replace(`${t.name} `, '')}` : 'No games scheduled'}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export const metadata: Metadata = { title: 'Teams · WUWF Sports', description: 'Every UWF Argonaut program on WUWF Sports.', alternates: { canonical: '/sports/teams' } }
