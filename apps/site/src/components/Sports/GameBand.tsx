import Link from 'next/link'
import React from 'react'

import { badgeOf, dayLabel, placeOf, resultLine, stateOfGame, timeLabel, titleOf, type GameView } from '@/lib/sports/view'

import { gameHref } from './parts'

/** A compact scoreboard for a story: the game, its status and score as they stand, and the way to the game center. */
export function GameBandCompact({ game, now }: { game: GameView; now: Date }) {
  const state = stateOfGame(game, now)
  const badge = badgeOf(state)
  const showScore = (state.kind === 'live' || state.kind === 'final') && game.kind === 'contest' && game.uwfScore !== null && game.opponentScore !== null
  return (
    <aside aria-label="Game" className="col-start-2 my-6 rounded-lg bg-surface-dark p-5 text-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <div className="flex flex-col gap-1">
          <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">{badge.label} · {game.teamName}</span>
          <span className="font-serif text-xl font-bold leading-tight">
            {showScore ? <>West Florida <span className="font-sans tabular-nums text-wuwf-lime">{game.uwfScore}</span> – <span className="font-sans tabular-nums">{game.opponentScore}</span> {game.opponent}</> : titleOf(game)}
          </span>
          <span className="text-sm text-surface-dark-text">{[game.kind === 'meet' ? resultLine(game) : null, dayLabel(game.startsAt), timeLabel(game), placeOf(game)].filter(Boolean).join(' · ')}</span>
        </div>
        <Link className="text-sm font-bold text-wuwf-lime" href={gameHref(game)}>Game center</Link>
      </div>
    </aside>
  )
}
