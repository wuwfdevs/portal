import Link from 'next/link'
import React from 'react'

import type { StandingsView, StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, mediaChips, placeOf, resultLine, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'
import { seasonOf } from '@/lib/sports/season'
import { seasonLeaders } from '@/lib/sports/leaders'

import type { FollowState } from '@/lib/sports/follow-store'

import { FollowButton } from './Follow'
import { SignupForm } from './SignupForm'
import { StandingsTable } from './Standings'
import { formatDuration } from '@/lib/format'
import type { ClipView } from '@/lib/video/load'
import { CONDENSED } from './fonts'
import { StoryPicture, gameHref } from './parts'

const eyebrow = 'text-[0.6875rem] font-bold uppercase tracking-[0.08em]'
const h2Mark = 'm-0 font-serif font-semibold text-ink'

export function TeamPage({ team, games, stories, standings, clips, now, follow }: { team: TeamView; games: GameView[]; stories: StoryView[]; standings: StandingsView | null; clips: ClipView[]; now: Date; follow: FollowState }) {
  const rec = recordText(games)
  const confGames = games.filter((g) => g.isConference && g.status === 'final' && g.outcome)
  const conf = recordText(confGames)
  const season = seasonOf(now) ?? ''
  const thisSeason = games.filter((g) => g.startsAt && seasonOf(g.startsAt) === season)
  const shown = thisSeason.length > 0 ? thisSeason : games
  const nextGame = shown.find((g) => stateOfGame(g, now).kind === 'live') ?? shown.find((g) => stateOfGame(g, now).kind === 'upcoming')
  const lastGame = [...shown].reverse().find((g) => stateOfGame(g, now).kind === 'final')
  const finals = shown.filter((g) => stateOfGame(g, now).kind === 'final')
  const ahead = shown.filter((g) => stateOfGame(g, now).kind !== 'final')
  const rail = [...finals.slice(-4), ...ahead.slice(0, 4)]
  const leaders = seasonLeaders(shown)
  const leaderRows = ([['ppg', 'PPG', leaders.ppg], ['rpg', 'RPG', leaders.rpg], ['apg', 'APG', leaders.apg], ['3pm', '3PM', leaders.threes]] as const).filter((r) => r[2])
  const [lead, ...more] = stories
  const tabs = [
    { href: '#news', label: 'News', show: stories.length > 0 },
    { href: '#schedule', label: 'Schedule & results', show: true },
    { href: '#standings', label: 'Standings', show: Boolean(standings) },
    { href: '#video', label: 'Video & audio', show: clips.length > 0 },
    { href: '#roster', label: 'Roster', show: leaderRows.length > 0 },
  ].filter((t) => t.show)
  return (
    <div className="pb-16">
      <section className="border-b border-rule">
        <div className="container flex flex-col gap-5 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div className="flex flex-col gap-1.5">
              <span className={`${eyebrow} text-wuwf-blue-700`}>{[season && `${season} season`, team.summary].filter(Boolean).join(' · ') || 'WUWF Sports'}</span>
              <h1 className={`${CONDENSED} m-0 text-[2.75rem] uppercase leading-[0.92] tracking-[0.01em] text-ink md:text-[4.5rem]`}>{team.name}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
              {team.kind === 'contest' && rec.played > 0 && (
                <span className="flex flex-col"><span className={`${CONDENSED} text-[2.125rem] leading-none`}>{rec.text}</span><span className="text-[0.8125rem] text-ink-3">Overall</span></span>
              )}
              {confGames.length > 0 && (
                <span className="flex flex-col"><span className={`${CONDENSED} text-[2.125rem] leading-none`}>{conf.text}</span><span className="text-[0.8125rem] text-ink-3">{team.conference ?? 'Conference'}</span></span>
              )}
              <FollowButton following={follow.followed.includes(team.slug)} name={team.name} signedIn={follow.signedIn} slug={team.slug} />
            </div>
          </div>
          <nav aria-label={team.name}>
            <ul className="m-0 flex list-none gap-x-7 overflow-x-auto whitespace-nowrap p-0 text-[0.9375rem] font-bold">
              {tabs.map((t, i) => (
                <li key={t.href}><a className={`inline-flex min-h-12 items-center text-ink hover:no-underline ${i === 0 ? 'shadow-[inset_0_-3px_0_var(--color-wuwf-blue-700)]' : 'text-ink-2'}`} href={t.href}>{t.label}</a></li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
      <main className="container flex flex-col gap-12 pb-14 pt-8">
        {(nextGame || lastGame) && (
          <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(22.5rem,100%),1fr))]">
            {nextGame && (
              <Link className="flex flex-col gap-2.5 rounded-lg bg-surface-dark p-6 text-surface hover:no-underline" href={gameHref(nextGame)}>
                <span className={`${eyebrow} text-wuwf-lime`}>{stateOfGame(nextGame, now).kind === 'live' ? 'Live now' : 'Next game'} · {dayLabel(nextGame.startsAt)} {timeLabel(nextGame)}</span>
                <span className="font-serif text-[1.625rem] font-bold">{versus(nextGame)}</span>
                <span className="text-sm text-surface-dark-text">{[placeOf(nextGame), ...mediaChips(nextGame)].filter(Boolean).join(' · ')}</span>
                <span className="text-[0.9375rem] font-bold text-wuwf-lime">Game center</span>
              </Link>
            )}
            {lastGame && (
              <Link className="flex flex-col gap-2.5 rounded-lg border border-rule-strong p-6 text-ink hover:no-underline" href={gameHref(lastGame)}>
                <span className={`${eyebrow} text-ink-3`}>Last game · Final</span>
                {lastGame.uwfScore !== null && lastGame.opponentScore !== null ? (
                  <span className="flex flex-wrap items-baseline gap-x-3.5">
                    <span className="font-serif text-[1.625rem] font-bold">West Florida</span>
                    <span className={`${CONDENSED} text-[2.5rem] leading-[0.9]`}>{lastGame.uwfScore}</span>
                    <span className={`${CONDENSED} text-[2.5rem] leading-[0.9] text-ink-3`}>{lastGame.opponentScore}</span>
                    <span className="font-serif text-[1.625rem]">{lastGame.opponent}</span>
                  </span>
                ) : <span className="font-serif text-[1.625rem] font-bold">{versus(lastGame)}</span>}
                <span className="text-sm text-ink-3">{[placeOf(lastGame), ...mediaChips(lastGame)].filter(Boolean).join(' · ')}</span>
                <span className="text-[0.9375rem] font-bold text-wuwf-blue-700">Game center</span>
              </Link>
            )}
          </section>
        )}

        <section className="grid gap-10 lg:grid-cols-3" id="news">
          <div className="flex min-w-0 flex-col gap-7 lg:col-span-2">
            {lead ? (
              <>
                <Link className="grid gap-6 text-ink hover:no-underline md:grid-cols-2" href={lead.href}>
                  <StoryPicture className="aspect-[3/2] w-full !rounded-[1rem]" image={lead.image} />
                  <span className="flex flex-col gap-2.5">
                    <span className={`${eyebrow} text-wuwf-blue-700`}>{team.name}</span>
                    <span className="font-serif text-[2rem] font-semibold leading-[1.12]">{lead.title}</span>
                    {lead.dek && <span className="text-base leading-normal text-ink-2">{lead.dek}</span>}
                    {lead.byline && <span className="text-[0.8125rem] text-ink-3">{lead.byline}</span>}
                  </span>
                </Link>
                {more.length > 0 && (
                  <div className="grid gap-x-8 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
                    {more.slice(0, 6).map((st) => (
                      <Link className="flex flex-col gap-1 border-t border-rule py-3.5 text-ink hover:no-underline" href={st.href} key={st.id}>
                        <span className={`${eyebrow} text-wuwf-blue-700`}>{team.name}</span>
                        <span className="font-serif text-lg font-semibold leading-tight">{st.title}</span>
                        {st.byline && <span className="text-[0.8125rem] text-ink-3">{st.byline}</span>}
                      </Link>
                    ))}
                  </div>
                )}
                <p className="m-0 text-[0.8125rem] text-ink-3">Reported by WUWF&apos;s newsroom, independent of UWF Athletics.</p>
              </>
            ) : <p className="m-0 text-ink-3">No {team.name} stories yet.</p>}
          </div>
          <div className="flex min-w-0 scroll-mt-24 flex-col" id="schedule">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <h2 className={`${h2Mark} text-[1.375rem]`}><span className="mark [--mk:var(--color-wuwf-lime)]">Schedule &amp; results</span></h2>
              <Link className="text-sm font-bold" href={`/sports/schedule?team=${team.slug}`}>Full schedule</Link>
            </div>
            {rail.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled yet.</p> : rail.map((g) => {
              const st = stateOfGame(g, now)
              const result = resultLine(g)
              return (
                <Link className="grid grid-cols-[3.875rem_1fr_auto] items-baseline gap-2.5 border-t border-rule py-2.5 text-ink hover:no-underline" href={gameHref(g)} key={g.id}>
                  <span className="text-[0.8125rem] text-ink-3">{dayLabel(g.startsAt).replace(/^\w+, /, '')}</span>
                  <span className="flex flex-col gap-0.5"><span className="text-[0.9375rem] font-bold">{versus(g)}</span><span className="text-xs text-ink-3">{mediaChips(g).join(' · ') || placeOf(g) || ''}</span></span>
                  <span className={`${CONDENSED} text-[1.0625rem] ${g.outcome === 'win' ? 'text-success-fg' : g.outcome === 'loss' ? 'text-ink-3' : ''}`}>{st.kind === 'final' ? (result ?? 'Final') : st.kind === 'live' ? 'Live' : timeLabel(g).replace(' PM', '').replace(' AM', '')}</span>
                </Link>
              )
            })}
            <Link className="mt-2 text-sm font-bold" href={`/sports/${team.slug}/calendar.ics`}>Add to my calendar</Link>
          </div>
        </section>

        {clips.length > 0 && (
          <section aria-labelledby="video-h" className="flex scroll-mt-24 flex-col gap-5" id="video">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={`${h2Mark} text-[1.875rem]`} id="video-h"><span className="mark [--mk:var(--color-wuwf-lime)]">Video &amp; audio</span></h2>
              <Link className="text-[0.9375rem] font-bold" href={`/sports/watch?sport=${team.slug}`}>All {team.name.toLowerCase()} video</Link>
            </div>
            <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(16.25rem,100%),1fr))]">
              {clips.slice(0, 4).map((c) => (
                <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={`/video/${c.slug}`} key={c.id}>
                  <span className="relative flex aspect-video items-end justify-between overflow-hidden rounded-4 bg-surface-dark p-3 text-xs text-surface-dark-text">
                    {c.posterUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- a decorative poster; the link carries the title
                      <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={c.posterUrl} />
                    )}
                    <span className="relative">{c.series?.title ?? 'Video'}</span>
                    {formatDuration(c.durationSeconds) && <span className={`${CONDENSED} relative text-sm text-surface`}>{formatDuration(c.durationSeconds)}</span>}
                  </span>
                  <span className="text-base font-semibold leading-[1.35]">{c.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {(standings || leaderRows.length > 0) && (
          <section className="grid gap-10 lg:grid-cols-3">
            {standings && <div className="min-w-0 scroll-mt-24 lg:col-span-2" id="standings"><StandingsTable standings={standings} /></div>}
            {leaderRows.length > 0 && (
              <div className="flex min-w-0 scroll-mt-24 flex-col gap-1" id="roster">
                <h2 className={`${h2Mark} mb-1.5 text-[1.375rem]`}>Team leaders</h2>
                {leaderRows.map(([key, label, l]) => l && (
                  <div className="flex items-baseline justify-between gap-3 border-t border-rule py-2.5" key={key}>
                    <span className="flex flex-col"><span className="text-[0.9375rem] font-bold">{l.who}</span><span className="text-xs text-ink-3">{label}</span></span>
                    <span className={`${CONDENSED} text-lg`}>{l.text}</span>
                  </div>
                ))}
                <span className="text-xs text-ink-3">From the official box scores of {leaders.games} {leaders.games === 1 ? 'game' : 'games'} this season.</span>
                <a className="inline-flex min-h-11 items-center text-sm font-bold" href={team.rosterUrl ?? 'https://goargos.com'} rel="noopener noreferrer">Full roster and bios at GoArgos.com (official site)</a>
              </div>
            )}
          </section>
        )}

        <section aria-labelledby="alerts-h" className="flex flex-col gap-2 rounded-lg bg-surface-2 p-6">
          <h2 className="m-0 font-serif text-xl font-semibold" id="alerts-h">Game-day alerts for {team.name}</h2>
          <div className="max-w-[32rem]"><SignupForm button="Get game-day alerts" hideLabel kind="alerts" label={`Game-day alerts for ${team.name}`} note="An email on the morning of each game. One confirmation email first; stop any time." team={team.slug} /></div>
        </section>
      </main>
    </div>
  )
}
