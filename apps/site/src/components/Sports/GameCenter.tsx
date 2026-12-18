import Link from 'next/link'
import React from 'react'

import { Button, SectionHeading } from '@/components/Kit'
import type { StoryView } from '@/lib/sports/load'
import { longDayLabel, mediaChips, placeOf, resultLine, siteOf, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'

import { Badge, Stories, SupportStrip, teamHref } from './parts'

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

export function GameCenter({ game, stories, now }: { game: GameView; stories: StoryView[]; now: Date }) {
  const state = stateOfGame(game, now)
  const result = resultLine(game)
  const showScore = (state.kind === 'live' || state.kind === 'final') && game.kind === 'contest' && game.uwfScore !== null && game.opponentScore !== null
  const needsScoreNote = state.kind === 'check-back'
  const tables = game.boxScore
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
          <p className="m-0 text-[0.9375rem] text-surface-dark-text">{[placeOf(game), siteOf(game), game.isConference ? 'Conference game' : null].filter(Boolean).join(' · ')}</p>
          {game.ticketsUrl && state.kind === 'upcoming' && <div><Button href={game.ticketsUrl} variant="onDark">Tickets on the athletics site</Button></div>}
        </div>
      </header>
      <main className="container grid gap-x-12 gap-y-10 pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-10">
          {state.kind === 'final' && <Linescore game={game} />}
          {tables.length > 0 && (
            <section aria-labelledby="box-h" className="flex flex-col gap-4" id="box">
              <SectionHeading as="h2" id="box-h" mark="blue" size="md">Box score</SectionHeading>
              {tables.map((t, i) => (
                <div className="overflow-x-auto" key={`${t.title}-${i}`}>
                  <table className="w-full border-separate border-spacing-0 text-sm">
                    <caption className="pb-2 text-left font-bold">{t.title}</caption>
                    <thead><tr>{t.columns.map((c, j) => <th className={`border-b border-rule px-2 py-2 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-ink-3 ${j === 0 ? 'text-left' : 'text-right'}`} key={`${c}-${j}`} scope="col">{c}</th>)}</tr></thead>
                    <tbody>{t.rows.map((r, k) => <tr key={k}>{r.map((c, j) => j === 0 ? <th className="border-b border-rule px-2 py-2.5 text-left font-semibold" key={j} scope="row">{c}</th> : <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={j}>{c}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ))}
              <p className="m-0 text-[0.8125rem] text-ink-3">{game.boxScoreSource === 'desk' ? 'Entered by the WUWF sports desk.' : 'Official statistics from the athletics department.'}</p>
            </section>
          )}
          <Stories heading="Coverage of this game" stories={stories} />
        </div>
        <div className="flex flex-col gap-6">
          <WatchListen game={game} state={state} />
          <Button href={teamHref(game.teamSlug)} variant="outline">{game.teamName} schedule</Button>
        </div>
      </main>
      <div className="container pt-10"><SupportStrip /></div>
    </div>
  )
}
