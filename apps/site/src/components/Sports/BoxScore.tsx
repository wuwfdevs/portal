import React from 'react'

import type { GameView } from '@/lib/sports/view'

/** A game's box score tables, from the stored `{ title, columns, rows }`, with who entered them. Nothing when there are none. */
export function BoxScoreTables({ game }: { game: GameView }) {
  if (game.boxScore.length === 0) return null
  return (
    <div className="flex flex-col gap-4">
      {game.boxScore.map((t, i) => (
        <div className="overflow-x-auto" key={`${t.title}-${i}`}>
          <table className="w-full border-separate border-spacing-0 text-sm">
            <caption className="pb-2 text-left font-bold">{t.title}</caption>
            <thead>
              <tr>{t.columns.map((c, j) => <th className={`border-b border-rule px-2 py-2 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-ink-3 ${j === 0 ? 'text-left' : 'text-right'}`} key={`${c}-${j}`} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((r, k) => (
                <tr key={k}>{r.map((c, j) => (j === 0 ? <th className="border-b border-rule px-2 py-2.5 text-left font-semibold" key={j} scope="row">{c}</th> : <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={j}>{c}</td>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p className="m-0 text-[0.8125rem] text-ink-3">{game.boxScoreSource === 'desk' ? 'Entered by the WUWF sports desk.' : 'Official statistics from the athletics department.'}</p>
    </div>
  )
}
