import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SectionHeading } from '@/components/Kit'
import { ClipRail } from '@/components/Video/ClipRail'
import { listPageRef } from '@/lib/analytics/pages'
import { loadGames, loadSportsClips, loadTeams } from '@/lib/sports/load'
import { dayLabel, mediaChips, resultLine, stateOfGame, timeLabel, titleOf } from '@/lib/sports/view'

export const dynamic = 'force-dynamic'

/** WUWF's own sports video, one rail per program. Official broadcasts are not here: a game's page links to the broadcaster that carries it. */
export default async function SportsWatchPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const [allTeams, clips, games] = await Promise.all([loadTeams(), loadSportsClips({ limit: 200 }), loadGames('all')])
  const wanted = (await searchParams).sport
  const filter = allTeams.find((t) => t.slug === wanted) ?? null
  const teams = filter ? [filter] : allTeams
  const now = new Date()
  const inScope = games.filter((g) => !filter || g.teamId === filter.id)
  // Where a game can be watched or heard, from the record: only games that name a broadcaster or an audio channel.
  const schedule = inScope.filter((g) => stateOfGame(g, now).kind === 'upcoming' && mediaChips(g).length > 0).slice(0, 8)
  // Finished games that have video from WUWF or a replay link.
  const onDemand = inScope.filter((g) => stateOfGame(g, now).kind === 'final' && (clips.some((c) => c.gameId === g.id) || (g.mediaMode === 'external' && g.externalUrl))).reverse().slice(0, 6)
  const rows = teams.map((t) => ({ team: t, clips: clips.filter((c) => c.teamId === t.id) })).filter((r) => r.clips.length > 0)
  const untagged = filter ? [] : clips.filter((c) => !teams.some((t) => t.id === c.teamId))
  return (
    <div className="container flex flex-col gap-10 pb-16 pt-8">
      <PageSeen page={listPageRef('sports')} />
      <header className="flex flex-col gap-2">
        <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700" href="/sports">WUWF Sports</Link>
        <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Watch</h1>
        <p className="m-0 max-w-[44rem] text-lg text-ink-2">Video from WUWF&apos;s sports newsroom. Live games are carried by the university and the conference, and each game&apos;s page links to where.</p>
      </header>
      <nav aria-label="Filter by sport" className="flex flex-wrap gap-2">
        {[{ slug: '', name: 'All sports' }, ...allTeams].map((t) => (
          <Link aria-current={(filter?.slug ?? '') === t.slug ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-pill px-4 text-[0.9375rem] font-bold hover:no-underline ${(filter?.slug ?? '') === t.slug ? 'bg-surface-dark text-surface' : 'bg-surface-3 text-ink-2'}`} href={t.slug ? `/sports/watch?sport=${t.slug}` : '/sports/watch'} key={t.slug || 'all'}>{t.name}</Link>
        ))}
      </nav>
      <section aria-labelledby="sched-h" className="flex flex-col gap-3">
        <SectionHeading as="h2" id="sched-h" mark="blue" size="md">Broadcast schedule</SectionHeading>
        {schedule.length === 0 ? <p className="m-0 text-ink-3">No upcoming game lists a broadcast yet.</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {schedule.map((g) => (
              <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg border border-rule-strong p-4" key={g.id}>
                <span className="min-w-40 text-[0.9375rem] font-bold tabular-nums text-wuwf-blue-700">{dayLabel(g.startsAt)} · {timeLabel(g)}</span>
                <Link className="font-bold text-ink" href={`/sports/games/${g.id}`}>{titleOf(g)}</Link>
                <span className="text-[0.875rem] text-ink-3">{mediaChips(g).join(' · ')}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="m-0 text-[0.8125rem] text-ink-3">Where a game can be watched depends on who holds the rights. Every listing says where, before you tap.</p>
      </section>
      {onDemand.length > 0 && (
        <section aria-labelledby="demand-h" className="flex flex-col gap-3">
          <SectionHeading as="h2" id="demand-h" mark="blue" size="md">Games on demand</SectionHeading>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {onDemand.map((g) => (
              <li className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg border border-rule-strong p-4" key={g.id}>
                <span className="min-w-40 text-[0.9375rem] font-bold tabular-nums">{resultLine(g) ?? 'Final'}</span>
                <Link className="font-bold text-ink" href={`/sports/games/${g.id}`}>{titleOf(g)}</Link>
                <span className="text-[0.875rem] text-ink-3">{clips.some((c) => c.gameId === g.id) ? 'Highlights from WUWF' : `Replay on ${g.externalLabel ?? 'the broadcaster'}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {clips.length === 0 ? (
        <p className="m-0 text-ink-3">No sports video is published yet.</p>
      ) : (
        <>
          {rows.map((r) => (
            <section aria-labelledby={`w-${r.team.slug}`} className="flex flex-col gap-3" key={r.team.id}>
              <SectionHeading as="h2" id={`w-${r.team.slug}`} mark="blue" size="md">{r.team.name}</SectionHeading>
              <ClipRail clips={r.clips} label={`${r.team.name} video`} />
            </section>
          ))}
          {untagged.length > 0 && (
            <section aria-labelledby="w-more" className="flex flex-col gap-3">
              <SectionHeading as="h2" id="w-more" mark="blue" size="md">More video</SectionHeading>
              <ClipRail clips={untagged} label="More sports video" />
            </section>
          )}
        </>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'Watch · WUWF Sports', description: 'Video from WUWF Sports: highlights, press conferences and features from the newsroom.', alternates: { canonical: '/sports/watch' } }
