import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SectionHeading } from '@/components/Kit'
import { ClipRail } from '@/components/Video/ClipRail'
import { listPageRef } from '@/lib/analytics/pages'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { loadGames, loadSportsClips, loadStories, loadTeams } from '@/lib/sports/load'
import { dayLabel, mediaChips, resultLine, stateOfGame, timeLabel, titleOf } from '@/lib/sports/view'

const PROGRAMS = [
  { name: 'Press Row', about: 'The week in Argonaut sports with WUWF’s reporters and student staff.', official: false },
  { name: 'The Transition', about: 'A documentary series on a university’s move to Division I.', official: false },
  { name: 'Film Room', about: 'Three plays that decided it, by student analysts.', official: false },
  { name: 'Game Broadcasts', about: 'Produced by WUWF’s crew for UWF Athletics. Separate from WUWF Sports reporting.', official: true },
]

export const dynamic = 'force-dynamic'

/** WUWF's own sports video, one rail per program. Official broadcasts are not here: a game's page links to the broadcaster that carries it. */
export default async function SportsWatchPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  const [allTeams, clips, games, stories] = await Promise.all([loadTeams(), loadSportsClips({ limit: 200 }), loadGames('all'), loadStories({ limit: 40 })])
  const audio = stories.filter((s) => s.track).slice(0, 5)
  const wanted = (await searchParams).sport
  const filter = allTeams.find((t) => t.slug === wanted) ?? null
  const teams = filter ? [filter] : allTeams
  const now = new Date()
  const inScope = games.filter((g) => !filter || g.teamId === filter.id)
  // Where a game can be watched or heard, from the record: only games that name a broadcaster or an audio channel.
  const schedule = inScope.filter((g) => stateOfGame(g, now).kind === 'upcoming' && mediaChips(g).length > 0).slice(0, 8)
  // Finished games that have video from WUWF or a replay link.
  const onDemand = inScope.filter((g) => stateOfGame(g, now).kind === 'final' && (clips.some((c) => c.gameId === g.id) || (g.mediaMode === 'external' && g.externalUrl))).reverse().slice(0, 6)
  const liveAudio = inScope.find((g) => stateOfGame(g, now).kind === 'live' && (g.audioChannel || g.mediaMode === 'audio')) ?? null
  const rows = teams.map((t) => ({ team: t, clips: clips.filter((c) => c.teamId === t.id) })).filter((r) => r.clips.length > 0)
  const untagged = filter ? [] : clips.filter((c) => !teams.some((t) => t.id === c.teamId))
  return (
    <div className="container flex flex-col gap-10 pb-16 pt-8">
      <PageSeen page={listPageRef('sports')} />
      <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Watch &amp; listen</h1>
      {liveAudio && (
        <section aria-label="Live audio" className="flex flex-col gap-3 rounded-lg bg-surface-dark p-6 text-surface">
          <span className="self-start rounded-pill bg-error px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-white">Live audio</span>
          <span className="font-serif text-2xl font-semibold leading-snug">{titleOf(liveAudio)}</span>
          <span className="text-[0.9375rem] opacity-80">{resultLine(liveAudio) ?? ''} · Play-by-play on WUWF Sports audio</span>
          <div className="flex flex-wrap items-center gap-4"><Link className="font-bold text-wuwf-lime" href={`/sports/games/${liveAudio.id}`}>Game center</Link></div>
        </section>
      )}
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
      <section aria-labelledby="programs-h" className="flex flex-col gap-3">
        <SectionHeading as="h2" id="programs-h" mark="blue" size="md">Programs</SectionHeading>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {PROGRAMS.map((p) => (
            <li className="flex flex-col gap-2 rounded-lg border border-rule-strong p-4" key={p.name}>
              <span className={`self-start rounded-pill px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.05em] ${p.official ? 'bg-surface-3 text-ink-2' : 'bg-wuwf-blue-100 text-wuwf-blue-700'}`}>{p.official ? 'Official broadcast' : 'WUWF Sports original'}</span>
              <span className="font-serif text-xl font-semibold">{p.name}</span>
              <span className="text-[0.9375rem] leading-snug text-ink-2">{p.about}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 text-[0.8125rem] text-ink-3">Program descriptions are placeholders for the design review; episodes appear here when the programs are published.</p>
      </section>
      {audio.length > 0 && (
        <section aria-labelledby="listen-h" className="flex flex-col gap-1">
          <SectionHeading as="h2" id="listen-h" mark="blue" size="md">Listen</SectionHeading>
          <ul className="m-0 list-none p-0">
            {audio.map((a) => (
              <li className="flex items-center gap-4 border-t border-rule py-3" key={a.id}>
                {a.track && <PlayAudioButton track={a.track} />}
                <Link className="font-bold leading-snug text-ink" href={a.href}>{a.title}</Link>
              </li>
            ))}
          </ul>
          <p className="m-0 pt-2 text-[0.8125rem] text-ink-3">Audio plays in the site’s one player and keeps playing as you browse.</p>
        </section>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'Watch · WUWF Sports', description: 'Video from WUWF Sports: highlights, press conferences and features from the newsroom.', alternates: { canonical: '/sports/watch' } }
