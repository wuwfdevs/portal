import Link from 'next/link'
import React from 'react'

import { SectionHeading } from '@/components/Kit'
import type { StandingsView, StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, mediaChips, placeOf, resultLine, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'
import { seasonOf } from '@/lib/sports/season'
import { seasonLeaders } from '@/lib/sports/leaders'

import type { FollowState } from '@/lib/sports/follow-store'

import { FollowButton } from './Follow'
import { SignupForm } from './SignupForm'
import { StandingsTable } from './Standings'
import { ClipRail } from '@/components/Video/ClipRail'
import type { ClipView } from '@/lib/video/load'
import { Badge, Stories, gameHref } from './parts'

function ScheduleTable({ games, now, kind }: { games: GameView[]; now: Date; kind: 'contest' | 'meet' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Schedule and results</caption>
        <thead>
          <tr className="text-left text-[0.6875rem] uppercase tracking-[0.08em] text-ink-3">
            <th className="border-b border-rule px-2 py-2.5 font-bold" scope="col">Date</th>
            <th className="border-b border-rule px-2 py-2.5 font-bold" scope="col">{kind === 'meet' ? 'Event' : 'Opponent'}</th>
            <th className="border-b border-rule px-2 py-2.5 font-bold" scope="col">Result or time</th>
            <th className="hidden border-b border-rule px-2 py-2.5 font-bold md:table-cell" scope="col">Where</th>
            <th className="hidden border-b border-rule px-2 py-2.5 font-bold md:table-cell" scope="col">Watch or listen</th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const state = stateOfGame(g, now)
            const result = resultLine(g)
            return (
              <tr key={g.id}>
                <td className="whitespace-nowrap border-b border-rule px-2 py-3 font-semibold">{dayLabel(g.startsAt)}</td>
                <th className="border-b border-rule px-2 py-3 text-left font-bold" scope="row">
                  <Link className="text-ink" href={gameHref(g)}>{versus(g)}</Link>
                  {g.isConference && <span className="ml-2 text-[0.6875rem] font-bold uppercase text-ink-3">Conf.</span>}
                </th>
                <td className="whitespace-nowrap border-b border-rule px-2 py-3">
                  {state.kind === 'final' ? <span className="font-bold tabular-nums">{result ?? 'Final'}</span> : state.kind === 'upcoming' ? timeLabel(g) : <Badge game={g} now={now} onDark />}
                </td>
                <td className="hidden border-b border-rule px-2 py-3 text-ink-2 md:table-cell">{placeOf(g) ?? ''}</td>
                <td className="hidden border-b border-rule px-2 py-3 text-ink-2 md:table-cell">{mediaChips(g).join(', ')}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function GameCard({ label, game }: { label: string; game: GameView }) {
  const result = resultLine(game)
  return (
    <Link className="flex flex-col gap-1.5 rounded-lg border border-rule-strong p-5 text-ink hover:bg-surface-2 hover:no-underline" href={gameHref(game)}>
      <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{label}</span>
      <span className="font-serif text-xl font-semibold leading-snug">{versus(game)}</span>
      <span className="text-[0.9375rem] text-ink-2">{result ?? [dayLabel(game.startsAt), timeLabel(game), placeOf(game)].filter(Boolean).join(' · ')}</span>
      {!result && mediaChips(game).length > 0 && <span className="text-[0.8125rem] text-ink-3">{mediaChips(game).join(' · ')}</span>}
    </Link>
  )
}

export function TeamPage({ team, games, stories, standings, clips, now, follow }: { team: TeamView; games: GameView[]; stories: StoryView[]; standings: StandingsView | null; clips: ClipView[]; now: Date; follow: FollowState }) {
  const rec = recordText(games)
  const confGames = games.filter((g) => g.isConference && g.status === 'final' && g.outcome)
  const conf = recordText(confGames)
  const season = seasonOf(now) ?? ''
  const thisSeason = games.filter((g) => g.startsAt && seasonOf(g.startsAt) === season)
  const shown = thisSeason.length > 0 ? thisSeason : games
  const upcoming = shown.filter((g) => !['final', 'canceled'].includes(stateOfGame(g, now).kind)).length
  const nextGame = shown.find((g) => stateOfGame(g, now).kind === 'live') ?? shown.find((g) => stateOfGame(g, now).kind === 'upcoming')
  const lastGame = [...shown].reverse().find((g) => stateOfGame(g, now).kind === 'final')
  const leaders = seasonLeaders(shown)
  const hasLeaders = Boolean(leaders.ppg || leaders.rpg || leaders.apg || leaders.threes)
  const tabs = [
    { href: '#news', label: 'News', show: stories.length > 0 },
    { href: '#schedule', label: 'Schedule & results', show: true },
    { href: '#standings', label: 'Standings', show: Boolean(standings) },
    { href: '#video', label: 'Video & audio', show: clips.length > 0 },
  ].filter((t) => t.show)
  return (
    <div className="pb-16">
      <header className="bg-surface-dark text-surface">
        <div className="container flex flex-col gap-3 py-10">
          <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-lime" href="/sports">WUWF Sports</Link>
          <h1 className="m-0 font-serif text-4xl font-semibold leading-tight md:text-5xl">{team.name}</h1>
          <p className="m-0 text-base text-surface-dark-text">{[team.conference, team.summary, season && `${season} season`].filter(Boolean).join(' · ')}</p>
          {team.kind === 'contest' && rec.played > 0 && (
            <p className="m-0 flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span className="font-sans text-5xl font-bold tabular-nums">{rec.text}</span>
              {confGames.length > 0 && <span className="text-base text-surface-dark-text">{conf.text} in conference</span>}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <FollowButton following={follow.followed.includes(team.slug)} name={team.name} signedIn={follow.signedIn} slug={team.slug} />
          </div>
        </div>
      </header>
      <nav aria-label={`${team.name} sections`} className="border-b border-rule">
        <ul className="container m-0 flex list-none gap-1 overflow-x-auto p-0">
          {tabs.map((t) => (
            <li key={t.href}><a className="inline-flex min-h-11 items-center whitespace-nowrap px-3 text-[0.9375rem] font-bold text-ink hover:text-wuwf-blue-700 hover:no-underline" href={t.href}>{t.label}</a></li>
          ))}
          {team.rosterUrl && <li><a className="inline-flex min-h-11 items-center whitespace-nowrap px-3 text-[0.9375rem] font-bold text-ink hover:no-underline" href={team.rosterUrl}>Roster (athletics site)</a></li>}
        </ul>
      </nav>
      <main className="container flex flex-col gap-10 pt-10">
        {(nextGame || lastGame) && (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr))]">
            {nextGame && <GameCard label={stateOfGame(nextGame, now).kind === 'live' ? 'Live now' : 'Next game'} game={nextGame} />}
            {lastGame && <GameCard label="Last game" game={lastGame} />}
          </div>
        )}
        <section aria-label={`Game-day alerts for ${team.name}`} className="max-w-[32rem] rounded-lg bg-surface-2 p-5">
          <SignupForm button="Get game-day alerts" kind="alerts" label={`Game-day alerts for ${team.name}`} note="An email on the morning of each game. One confirmation email first; stop any time." team={team.slug} />
        </section>
        <div id="news" className="scroll-mt-24"><Stories heading={`${team.name} coverage`} stories={stories} /></div>
        <section aria-labelledby="sched-h" className="flex scroll-mt-24 flex-col gap-3" id="schedule">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SectionHeading as="h2" id="sched-h" mark="blue" size="md">Schedule &amp; results</SectionHeading>
            <Link className="text-[0.9375rem] font-bold" href={`/sports/${team.slug}/calendar.ics`}>Add to my calendar</Link>
          </div>
          {shown.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled yet.</p> : <ScheduleTable games={shown} kind={team.kind} now={now} />}
          {upcoming === 0 && shown.length > 0 && <p className="m-0 text-sm text-ink-3">The season is complete. The next schedule appears here when the athletics department posts it.</p>}
          <p className="m-0 text-[0.8125rem] text-ink-3">Schedules come from the official athletics calendar. Times are Central.</p>
        </section>
        {clips.length > 0 && (
          <section aria-labelledby="video-h" className="flex scroll-mt-24 flex-col gap-3" id="video">
            <SectionHeading as="h2" id="video-h" mark="blue" size="md">Video &amp; audio</SectionHeading>
            <ClipRail clips={clips} label={`${team.name} video`} />
          </section>
        )}
        {hasLeaders && (
          <section aria-labelledby="leaders-h" className="flex flex-col gap-3">
            <SectionHeading as="h2" id="leaders-h" mark="blue" size="md">Team leaders</SectionHeading>
            <dl className="m-0 grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(11rem,100%),1fr))]">
              {([['Points per game', leaders.ppg], ['Rebounds per game', leaders.rpg], ['Assists per game', leaders.apg], ['3-pointers made', leaders.threes]] as const).map(([label, l]) => l && (
                <div className="flex flex-col gap-0.5 rounded-lg border border-rule p-4" key={label}>
                  <dt className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-ink-3">{label}</dt>
                  <dd className="m-0 font-sans text-3xl font-bold tabular-nums text-ink">{l.text}</dd>
                  <dd className="m-0 text-[0.9375rem] text-ink-2">{l.who}</dd>
                </div>
              ))}
            </dl>
            <p className="m-0 text-[0.8125rem] text-ink-3">From the official box scores of {leaders.games} {leaders.games === 1 ? 'game' : 'games'} this season. Full roster and bios{team.rosterUrl ? <> at <Link href={team.rosterUrl}>the athletics site</Link></> : ' at the athletics site'}.</p>
          </section>
        )}
        {standings && <div className="scroll-mt-24" id="standings"><StandingsTable standings={standings} /></div>}
      </main>
    </div>
  )
}
