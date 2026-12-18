import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { formatDuration } from '@/lib/format'
import { listPageRef } from '@/lib/analytics/pages'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { loadGames, loadSportsClips, loadStories, loadTeams } from '@/lib/sports/load'
import { CONDENSED } from '@/components/Sports/fonts'
import { dayLabel, mediaChips, resultLine, stateOfGame, timeLabel, titleOf } from '@/lib/sports/view'

const PROGRAMS = [
  { name: 'Press Row', about: 'The week in Argonaut sports with WUWF’s reporters and student staff.', official: false },
  { name: 'The Transition', about: 'A documentary series on a university’s move to Division I.', official: false },
  { name: 'Film Room', about: 'Three plays that decided it, by student analysts.', official: false },
  { name: 'Game Broadcasts', about: 'Produced by WUWF’s crew for UWF Athletics. Separate from WUWF Sports reporting.', official: true },
]

const KINDS = [
  { key: '', label: 'All' },
  { key: 'games', label: 'Games' },
  { key: 'highlights', label: 'Highlights' },
  { key: 'programs', label: 'Programs' },
  { key: 'podcasts', label: 'Podcasts' },
] as const

const mark = (c: string) => `mark [--mk:var(--color-${c})]`

export const dynamic = 'force-dynamic'

/** WUWF's own sports video and audio. Official broadcasts are not here: a game's page links to the broadcaster that carries it. */
export default async function SportsWatchPage({ searchParams }: { searchParams: Promise<{ sport?: string; kind?: string }> }) {
  const [allTeams, clips, games, stories] = await Promise.all([loadTeams(), loadSportsClips({ limit: 200 }), loadGames('all'), loadStories({ limit: 40 })])
  const audio = stories.filter((s) => s.track).slice(0, 6)
  const sp = await searchParams
  const filter = allTeams.find((t) => t.slug === sp.sport) ?? null
  const kind = KINDS.find((k) => k.key === sp.kind)?.key ?? ''
  const show = (k: string) => kind === '' || kind === k
  const now = new Date()
  const inScope = games.filter((g) => !filter || g.teamId === filter.id)
  const scopedClips = clips.filter((c) => !filter || c.teamId === filter.id)
  const schedule = inScope.filter((g) => stateOfGame(g, now).kind === 'upcoming' && mediaChips(g).length > 0).slice(0, 5)
  const onDemand = inScope.filter((g) => stateOfGame(g, now).kind === 'final' && (clips.some((c) => c.gameId === g.id) || (g.mediaMode === 'external' && g.externalUrl))).reverse().slice(0, 4)
  const liveAudio = inScope.find((g) => stateOfGame(g, now).kind === 'live' && (g.audioChannel || g.mediaMode === 'audio')) ?? null
  const nextAudio = liveAudio ?? inScope.find((g) => stateOfGame(g, now).kind === 'upcoming' && (g.audioChannel || g.mediaMode === 'audio')) ?? null
  const href = (k: string) => `/sports/watch${k || filter ? '?' : ''}${[k ? `kind=${k}` : '', filter ? `sport=${filter.slug}` : ''].filter(Boolean).join('&')}`
  const circle = 'inline-flex flex-none items-center justify-center rounded-full bg-wuwf-lime text-surface-dark'
  const playIcon = <svg aria-hidden="true" height="20" viewBox="0 0 10 12" width="18"><path d="M0 0l10 6-10 6z" fill="currentColor" /></svg>
  return (
    <>
      <PageSeen page={listPageRef('sports')} />
      <section className="border-t border-surface-dark-hover bg-surface-dark text-surface">
        <div className="container flex flex-col gap-6 pb-10 pt-8">
          <h1 className="m-0 font-serif text-4xl font-bold">Watch &amp; listen</h1>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(22.5rem,100%),1fr))] gap-8">
            <div className="flex min-w-0 flex-col gap-3 md:col-span-2">
              <div className="flex aspect-video flex-col justify-between rounded-4 bg-surface-dark-hover p-6">
                <span className={`self-start rounded-pill px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] ${liveAudio ? 'bg-error text-white' : 'bg-surface-dark-hover text-surface'}`}>{liveAudio ? 'Live audio' : 'WUWF Sports audio'}</span>
                <div className="flex flex-wrap items-center gap-4">
                  <Link aria-label="Listen live" className={`${circle} size-16 hover:no-underline`} href="/listen">{playIcon}</Link>
                  <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-1">
                    <span className="font-serif text-[1.75rem] font-bold leading-tight">{nextAudio ? (liveAudio ? `${titleOf(liveAudio)}${resultLine(liveAudio) ? `: ${resultLine(liveAudio)}` : ''}` : titleOf(nextAudio)) : 'WUWF Sports'}</span>
                    <span className="text-[0.9375rem] text-surface-dark-text">{liveAudio ? 'Play-by-play on WUWF Sports audio' : nextAudio ? `${dayLabel(nextAudio.startsAt)} · ${timeLabel(nextAudio)} · radio call on WUWF` : 'No game is on the air right now. WUWF’s live stream is always on.'}</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-surface-dark-text">
                {nextAudio && <Link className="inline-flex min-h-11 items-center font-bold text-wuwf-lime" href={`/sports/games/${nextAudio.id}`}>Game center</Link>}
                <span>Where a game can be watched depends on who holds the rights.</span>
              </div>
            </div>
            <div className="flex min-w-0 flex-col">
              <h2 className="m-0 mb-1 text-xs font-bold uppercase tracking-[0.08em] text-wuwf-lime">Broadcast schedule</h2>
              {schedule.length === 0 ? <p className="m-0 py-3 text-sm text-surface-dark-text">No upcoming game lists a broadcast yet.</p> : schedule.map((g) => (
                <Link className="grid grid-cols-[5.25rem_1fr] items-baseline gap-3 border-b border-surface-dark-hover py-3 text-surface hover:no-underline" href={`/sports/games/${g.id}`} key={g.id}>
                  <span className={`${CONDENSED} text-[1.0625rem] text-surface-dark-text`}>{dayLabel(g.startsAt).replace(/^\w+, /, '')}<br />{timeLabel(g)}</span>
                  <span className="flex flex-col gap-1"><span className="text-[0.9375rem] font-bold">{titleOf(g)}</span><span className="flex flex-wrap gap-1.5">{mediaChips(g).map((w) => <span className="rounded-pill bg-surface-dark-hover px-2.5 py-0.5 text-xs font-bold" key={w}>{w}</span>)}</span></span>
                </Link>
              ))}
              <span className="pt-3 text-[0.8125rem] text-surface-dark-text">Every listing says where, before you tap.</span>
            </div>
          </div>
        </div>
      </section>
      <main className="container flex flex-col gap-12 pb-14 pt-8">
        <form action="/sports/watch" className="flex flex-wrap items-center gap-x-6 gap-y-3" method="get">
          <nav aria-label="Kind" className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <Link aria-current={kind === k.key ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-pill border px-4 text-sm font-bold hover:no-underline ${kind === k.key ? 'border-surface-dark bg-surface-dark text-surface' : 'border-rule-strong bg-surface text-ink-2'}`} href={href(k.key)} key={k.key || 'all'}>{k.label}</Link>
            ))}
          </nav>
          {kind && <input name="kind" type="hidden" value={kind} />}
          <label className="ml-auto flex items-center gap-2 text-sm font-semibold">Sport
            <select className="min-h-11 rounded-lg border border-rule-strong bg-surface px-3 text-base" defaultValue={filter?.slug ?? ''} name="sport">
              <option value="">All sports</option>
              {allTeams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
          </label>
          <button className="min-h-11 rounded-pill border border-rule-strong bg-surface px-4 text-sm font-bold" type="submit">Apply</button>
        </form>

        {show('games') && onDemand.length > 0 && (
          <section aria-labelledby="demand-h" className="flex flex-col gap-5">
            <h2 className="m-0 font-serif text-[1.875rem] font-semibold" id="demand-h"><span className={mark('wuwf-lime')}>Games on demand</span></h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(16.25rem,100%),1fr))] gap-6">
              {onDemand.map((g) => (
                <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={`/sports/games/${g.id}`} key={g.id}>
                  <span className="flex aspect-video flex-col items-start justify-between rounded-lg bg-surface-dark p-3 text-surface">
                    <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">{g.teamName}</span>
                    <span className={`${CONDENSED} text-[1.625rem] leading-none`}>{resultLine(g) ?? 'Final'}</span>
                  </span>
                  <span className="text-base font-semibold leading-snug">{titleOf(g)}</span>
                  <span className="self-start rounded-pill bg-surface-3 px-2.5 py-0.5 text-xs font-bold text-ink-2">{clips.some((c) => c.gameId === g.id) ? 'Highlights from WUWF' : `Replay on ${g.externalLabel ?? 'the broadcaster'}`}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {show('highlights') && (scopedClips.length === 0 ? <p className="m-0 text-ink-3">No sports video is published for this selection yet.</p> : (
          <section aria-labelledby="hl-h" className="flex flex-col gap-5">
            <h2 className="m-0 font-serif text-[1.875rem] font-semibold" id="hl-h"><span className={mark('wuwf-blue-100')}>Highlights, interviews and features</span></h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(16.25rem,100%),1fr))] gap-6">
              {scopedClips.slice(0, 8).map((c) => (
                <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={c.story?.href ?? `/watch/${c.slug}`} key={c.id}>
                  <span className="relative flex aspect-video items-end justify-between overflow-hidden rounded-lg bg-surface-dark p-3 text-xs text-surface-dark-text">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a clip poster */}
                    {c.posterUrl && <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={c.posterUrl} />}
                    <span className="relative">{c.series?.title ?? 'Video'}</span>
                    {formatDuration(c.durationSeconds) && <span className={`${CONDENSED} relative text-sm text-surface`}>{formatDuration(c.durationSeconds)}</span>}
                  </span>
                  <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{allTeams.find((t) => t.id === c.teamId)?.name ?? 'WUWF Sports'}</span>
                  <span className="text-base font-semibold leading-snug">{c.title}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        {(show('programs') || show('podcasts')) && (
          <section className="grid grid-cols-[repeat(auto-fit,minmax(min(22.5rem,100%),1fr))] gap-10">
            {show('programs') && (
              <div className={`flex min-w-0 flex-col gap-5 ${show('podcasts') && audio.length > 0 ? 'md:col-span-2' : 'md:col-span-3'}`} id="programs">
                <h2 className="m-0 font-serif text-[1.875rem] font-semibold"><span className={mark('wuwf-lime')}>Programs</span></h2>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(10.625rem,100%),1fr))] gap-4">
                  {PROGRAMS.map((p) => (
                    <div className="flex flex-col gap-2 rounded-lg border border-rule p-4" key={p.name}>
                      <span className={`self-start rounded-pill px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.05em] ${p.official ? 'bg-surface-3 text-ink-2' : 'bg-wuwf-blue-100 text-wuwf-blue-700'}`}>{p.official ? 'Official broadcast' : 'WUWF Sports original'}</span>
                      <span className={`${CONDENSED} text-[1.875rem] uppercase leading-none`}>{p.name}</span>
                      <span className="text-[0.9375rem] leading-snug text-ink-2">{p.about}</span>
                    </div>
                  ))}
                </div>
                <p className="m-0 text-[0.8125rem] text-ink-3">Program descriptions are placeholders for the design review; episodes appear here when the programs are published.</p>
              </div>
            )}
            {show('podcasts') && audio.length > 0 && (
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="m-0 mb-2 font-serif text-[1.375rem] font-semibold">Listen</h2>
                {audio.map((a) => (
                  <div className="flex items-center gap-3.5 border-t border-rule py-3.5" key={a.id}>
                    {a.track && <PlayAudioButton track={a.track} />}
                    <Link className="text-base font-semibold leading-snug text-ink hover:no-underline" href={a.href}>{a.title}</Link>
                  </div>
                ))}
                <span className="pt-2 text-[0.8125rem] text-ink-3">Audio plays in the site’s one player and keeps playing as you browse.</span>
              </div>
            )}
          </section>
        )}
      </main>
    </>
  )
}

export const metadata: Metadata = { title: 'Watch · WUWF Sports', description: 'Video and audio from WUWF Sports: games, highlights, interviews and features from the newsroom.', alternates: { canonical: '/sports/watch' } }
