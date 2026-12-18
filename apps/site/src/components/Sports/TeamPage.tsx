import Link from 'next/link'
import React from 'react'

import { Button, SectionHeading } from '@/components/Kit'
import type { StandingsView, StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, mediaChips, placeOf, resultLine, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'
import { seasonOf } from '@/lib/sports/season'

import type { FollowState } from '@/lib/sports/follow-store'

import { FollowButton } from './Follow'
import { StandingsTable } from './Standings'
import { Badge, Stories, SupportStrip, gameHref } from './parts'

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

export function TeamPage({ team, games, stories, standings, now, follow }: { team: TeamView; games: GameView[]; stories: StoryView[]; standings: StandingsView | null; now: Date; follow: FollowState }) {
  const rec = recordText(games)
  const confGames = games.filter((g) => g.isConference && g.status === 'final' && g.outcome)
  const conf = recordText(confGames)
  const season = seasonOf(now) ?? ''
  const thisSeason = games.filter((g) => g.startsAt && seasonOf(g.startsAt) === season)
  const shown = thisSeason.length > 0 ? thisSeason : games
  const upcoming = shown.filter((g) => !['final', 'canceled'].includes(stateOfGame(g, now).kind)).length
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
            <Button href={`/sports/${team.slug}/calendar.ics`} variant="outlineOnDark">Add the schedule to my calendar</Button>
            {team.rosterUrl && <Button href={team.rosterUrl} variant="outlineOnDark">Roster on the athletics site</Button>}
          </div>
        </div>
      </header>
      <main className="container flex flex-col gap-10 pt-10">
        <section aria-labelledby="sched-h" className="flex flex-col gap-3">
          <SectionHeading as="h2" id="sched-h" mark="blue" size="md">Schedule and results</SectionHeading>
          {shown.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled yet.</p> : <ScheduleTable games={shown} kind={team.kind} now={now} />}
          {upcoming === 0 && shown.length > 0 && <p className="m-0 text-sm text-ink-3">The season is complete. The next schedule appears here when the athletics department posts it.</p>}
          <p className="m-0 text-[0.8125rem] text-ink-3">Schedules come from the official athletics calendar. Times are Central.</p>
        </section>
        {standings && <StandingsTable standings={standings} />}
        <Stories heading={`${team.name} coverage`} stories={stories} />
        <SupportStrip />
      </main>
    </div>
  )
}
