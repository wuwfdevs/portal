import Link from 'next/link'
import React from 'react'

import { Button, SectionHeading } from '@/components/Kit'
import { ClipRail } from '@/components/Video/ClipRail'
import type { UpdateView, StoryView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import type { FollowState } from '@/lib/sports/follow-store'
import type { ClipView } from '@/lib/video/load'
import { dayLabel, longDayLabel, mediaChips, placeOf, resultLine, siteOf, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'

import { AutoRefresh } from './AutoRefresh'
import { LiveUpdates } from './LiveUpdates'
import { BoxScoreTables } from './BoxScore'
import { gameLeaders } from '@/lib/sports/leaders'

import { FollowButton } from './Follow'
import { SignupForm } from './SignupForm'
import { Badge, Stories, gameHref, teamHref } from './parts'

function Linescore({ game }: { game: GameView }) {
  if (game.periods.length === 0 || game.opponent === null) return null
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Score by period</caption>
        <thead>
          <tr className="text-[0.6875rem] uppercase tracking-[0.08em] text-ink-3">
            <th className="border-b border-rule px-2 py-2 text-left font-bold" scope="col">Team</th>
            {game.periods.map((p) => <th className="border-b border-rule px-2 py-2 text-right font-bold" key={p.label} scope="col">{p.label}</th>)}
            <th className="border-b border-rule px-2 py-2 text-right font-bold" scope="col">Final</th>
          </tr>
        </thead>
        <tbody>
          {([['West Florida', 'uwf', game.uwfScore], [game.opponent, 'opponent', game.opponentScore]] as const).map(([name, key, total]) => (
            <tr key={name}>
              <th className="border-b border-rule px-2 py-2.5 text-left font-semibold" scope="row">{name}</th>
              {game.periods.map((p) => <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={p.label}>{p[key]}</td>)}
              <td className="border-b border-rule px-2 py-2.5 text-right font-bold tabular-nums">{total ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * How to watch and listen. Only what the record actually has: WUWF names the broadcaster's own page and links to it; it does not embed or restream a
 * rights holder's video unless the game is marked as an authorized embed, and says plainly when there is nothing to watch.
 */
function WatchListen({ game, state }: { game: GameView; state: ReturnType<typeof stateOfGame> }) {
  const over = state.kind === 'final' || state.kind === 'canceled'
  const chips = mediaChips(game)
  return (
    <section aria-labelledby="watch-h" className="flex flex-col gap-3 rounded-lg border border-rule-strong p-5" id="media">
      <SectionHeading as="h2" id="watch-h" mark="blue" size="md">Watch and listen</SectionHeading>
      {game.mediaMode === 'none' || (over && chips.length === 0) ? (
        <p className="m-0 text-base text-ink-2">{over ? 'No broadcast of this game is available here.' : 'This game is not broadcast. WUWF will have scores and coverage.'}</p>
      ) : (
        <>
          {game.mediaMode === 'external' && game.externalUrl && (
            <div className="flex flex-col items-start gap-2">
              <p className="m-0 text-base text-ink-2">
                {over ? 'Replay' : 'Video'} is carried by <strong>{game.externalLabel ?? 'another broadcaster'}</strong>, not WUWF. It opens on their site.
              </p>
              <Button href={game.externalUrl} variant="action">{over ? 'Find the replay' : `Watch on ${game.externalLabel ?? 'the broadcaster'}`}</Button>
            </div>
          )}
          {game.mediaMode === 'external' && !game.externalUrl && <p className="m-0 text-base text-ink-2">Video is on {game.externalLabel ?? 'another broadcaster'}. Check the athletics site for the link.</p>}
          {(game.mediaMode === 'audio' || game.audioChannel) && <p className="m-0 text-base text-ink-2">{over ? 'WUWF carried the radio call of this game.' : 'WUWF carries the radio call of this game.'}</p>}
          {(game.mediaMode === 'audio' || game.audioChannel) && !over && <div><Button href="/listen" variant="play">Listen live</Button></div>}
          {game.mediaMode === 'wuwf-video' && <p className="m-0 text-base text-ink-2">WUWF streams this game.</p>}
        </>
      )}
    </section>
  )
}

export function GameCenter({ game, stories, updates, clips, now, teamGames = [], follow }: { game: GameView; stories: StoryView[]; updates: UpdateView[]; clips: ClipView[]; now: Date; teamGames?: GameView[]; follow?: FollowState }) {
  const state = stateOfGame(game, now)
  const result = resultLine(game)
  const showScore = (state.kind === 'live' || state.kind === 'final') && game.kind === 'contest' && game.uwfScore !== null && game.opponentScore !== null
  const needsScoreNote = state.kind === 'check-back'
  const tables = game.boxScore
  const rec = recordText(teamGames.filter((g) => g.id !== game.id || state.kind === 'final'))
  const nextUp = teamGames.find((g) => g.id !== game.id && g.startsAt > game.startsAt && stateOfGame(g, now).kind === 'upcoming')
  const leaders = gameLeaders(game)
  const goingLines = [['Doors', game.gameDay.doors], ['Parking', game.gameDay.parking], ['Students', game.gameDay.students]].filter((l): l is [string, string] => Boolean(l[1]))
  const tabs = [
    { href: '#updates', label: 'Live updates', show: updates.length > 0 || state.kind === 'live' },
    { href: '#box', label: 'Box score', show: tables.length > 0 },
    { href: '#media', label: 'Video & audio', show: true },
    { href: '#coverage', label: 'Coverage', show: stories.length > 0 },
  ].filter((t) => t.show)
  return (
    <div className="pb-16">
      <header className="bg-surface-dark text-surface">
        <div className="container flex flex-col gap-4 py-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge game={game} now={now} onDark />
            <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-lime" href={teamHref(game.teamSlug)}>{game.teamName}</Link>
            <span className="text-xs font-bold uppercase tracking-[0.08em] text-surface-dark-text">{[longDayLabel(game.startsAt), timeLabel(game)].join(' · ')}</span>
          </div>
          <h1 className="m-0 font-serif text-3xl font-semibold leading-tight md:text-4xl">{game.kind === 'meet' ? versus(game) : `West Florida ${versus(game)}`}</h1>
          {showScore && (
            <p className="m-0 flex items-baseline gap-4 font-sans font-bold tabular-nums" aria-label={`West Florida ${game.uwfScore}, ${game.opponent} ${game.opponentScore}`}>
              <span className="text-6xl text-wuwf-lime md:text-7xl">{game.uwfScore}</span>
              <span className="text-3xl text-surface-dark-text">–</span>
              <span className="text-6xl md:text-7xl">{game.opponentScore}</span>
            </p>
          )}
          {game.kind === 'meet' && result && <p className="m-0 text-2xl font-bold">{result}</p>}
          {needsScoreNote && <p className="m-0 text-base text-surface-dark-text">This game was marked live, but the score has not been updated recently. Check the athletics site for the latest.</p>}
          {game.note && <p className="m-0 text-base text-surface-dark-text">{game.note}</p>}
          <p className="m-0 text-[0.9375rem] text-surface-dark-text">{[game.kind === 'contest' && rec.played > 0 ? `${game.teamName} ${rec.text}` : null, placeOf(game), siteOf(game), game.isConference ? 'Conference game' : null].filter(Boolean).join(' · ')}</p>
          {game.ticketsUrl && state.kind === 'upcoming' && <div><Button href={game.ticketsUrl} variant="onDark">Tickets on the athletics site</Button></div>}
        </div>
      </header>
      <nav aria-label="Game sections" className="border-b border-rule">
        <ul className="container m-0 flex list-none gap-1 overflow-x-auto p-0">
          {tabs.map((t) => (
            <li key={t.href}><a className="inline-flex min-h-11 items-center whitespace-nowrap px-3 text-[0.9375rem] font-bold text-ink hover:text-wuwf-blue-700 hover:no-underline" href={t.href}>{t.label}</a></li>
          ))}
        </ul>
      </nav>
      <main className="container grid gap-x-12 gap-y-10 pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-10">
          {(state.kind === 'live' || state.kind === 'check-back') && <AutoRefresh />}
          <div className="scroll-mt-24" id="updates"><LiveUpdates live={state.kind === 'live'} updates={updates} /></div>
          {state.kind === 'final' && <Linescore game={game} />}
          {clips.length > 0 && (
            <section aria-labelledby="clips-h" className="flex flex-col gap-3">
              <SectionHeading as="h2" id="clips-h" mark="blue" size="md">Video from this game</SectionHeading>
              <ClipRail clips={clips} label="Video from this game" />
            </section>
          )}
          {tables.length > 0 && (
            <section aria-labelledby="box-h" className="flex flex-col gap-4" id="box">
              <SectionHeading as="h2" id="box-h" mark="blue" size="md">Box score</SectionHeading>
              <BoxScoreTables game={game} />
            </section>
          )}
          <div className="scroll-mt-24" id="coverage"><Stories heading="Coverage of this game" stories={stories} /></div>
        </div>
        <div className="flex flex-col gap-6">
          <WatchListen game={game} state={state} />
          {(leaders.points || leaders.rebounds || leaders.assists) && (
            <section aria-labelledby="gl-h" className="flex flex-col gap-2 rounded-lg border border-rule-strong p-5">
              <SectionHeading as="h2" id="gl-h" mark="blue" size="md">Game leaders</SectionHeading>
              <dl className="m-0 flex flex-col gap-1.5">
                {([['Points', leaders.points], ['Rebounds', leaders.rebounds], ['Assists', leaders.assists]] as const).map(([label, l]) => l && (
                  <div className="flex items-baseline justify-between gap-3" key={label}><dt className="text-[0.875rem] text-ink-3">{label}</dt><dd className="m-0 text-[0.9375rem] font-bold">{l.who} <span className="tabular-nums">{l.text}</span></dd></div>
                ))}
              </dl>
            </section>
          )}
          {(goingLines.length > 0 || (game.ticketsUrl && state.kind === 'upcoming')) && (
            <section aria-labelledby="going-h" className="flex flex-col gap-2 rounded-lg border border-rule-strong p-5">
              <SectionHeading as="h2" id="going-h" mark="blue" size="md">If you are going</SectionHeading>
              <dl className="m-0 flex flex-col gap-1.5">
                {goingLines.map(([label, v]) => <div className="flex items-baseline justify-between gap-3" key={label}><dt className="text-[0.875rem] text-ink-3">{label}</dt><dd className="m-0 text-right text-[0.9375rem] font-bold">{v}</dd></div>)}
              </dl>
              {game.ticketsUrl && state.kind === 'upcoming' && <p className="m-0 text-[0.875rem] text-ink-2">Tickets at <a href={game.ticketsUrl}>the athletics site</a> (the official UWF Athletics site).</p>}
            </section>
          )}
          {state.kind === 'upcoming' && game.kind === 'contest' && (
            <section aria-label="Remind me" className="flex flex-col gap-2 rounded-lg border border-rule-strong p-5">
              <SignupForm button="Remind me" game={game.id} kind="reminder" label="Email me 15 minutes before it starts" note="One confirmation email, then one reminder for this game." />
            </section>
          )}
          <section aria-label={`Game-day alerts for ${game.teamName}`} className="flex flex-col gap-2 rounded-lg border border-rule-strong p-5">
            <SignupForm button="Get game-day alerts" kind="alerts" label={`Game-day alerts for ${game.teamName}`} note="An email on the morning of each game, with the time and where to watch or listen. Stop any time." team={game.teamSlug} />
          </section>
          {follow && (
            <section aria-label={`Follow ${game.teamName}`} className="flex flex-col gap-2 rounded-lg bg-surface-dark p-5 text-surface">
              <h2 className="m-0 font-serif text-xl font-semibold">Follow {game.teamName}</h2>
              <FollowButton following={follow.followed.includes(game.teamSlug)} name={game.teamName} signedIn={follow.signedIn} slug={game.teamSlug} />
            </section>
          )}
          {nextUp && <p className="m-0 text-[0.9375rem] text-ink-2">Next: <Link className="font-bold" href={gameHref(nextUp)}>{dayLabel(nextUp.startsAt)} {timeLabel(nextUp)} {versus(nextUp)}</Link></p>}
        </div>
      </main>
    </div>
  )
}
