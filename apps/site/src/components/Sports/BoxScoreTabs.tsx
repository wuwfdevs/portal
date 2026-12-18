'use client'

import React, { useState } from 'react'

type Table = { title: string; columns: string[]; rows: string[][] }

/** The box score as the board has it: a Team toggle over one table at a time. Without JavaScript the first team's table shows. */
export function BoxScoreTabs({ tables: all }: { tables: Table[] }) {
  const [i, setI] = useState(0)
  // Player tables get the toggle; a leading jersey-number column folds into the player's name. The team-stat tables (by half, in the paint...) follow as one small list.
  const isPlayers = (t: Table) => t.columns.some((c) => /^player$/i.test(c))
  const tidy = (t: Table): Table => {
    if (!/^#+$/.test(t.columns[0] ?? '') || !/^player$/i.test(t.columns[1] ?? '')) return t
    return { ...t, columns: t.columns.slice(1), rows: t.rows.map((r) => [`${r[1] ?? ''}${r[0] ? ` (${r[0]})` : ''}`, ...r.slice(2)]) }
  }
  const tables = all.filter(isPlayers).map(tidy)
  const extra = all.filter((t) => !isPlayers(t) && !/score by half/i.test(t.title))
  const t = tables[Math.min(i, tables.length - 1)]
  if (!t) return null
  return (
    <div className="flex flex-col gap-6">
      {tables.length > 1 && (
        <div aria-label="Team" className="flex w-fit rounded-pill bg-surface-3 p-[3px]" role="group">
          {tables.map((x, k) => (
            <button aria-pressed={k === i} className={`min-h-[2.375rem] rounded-pill border-0 px-4 text-sm font-bold ${k === i ? 'bg-surface-dark text-surface' : 'bg-transparent text-ink-2'}`} key={`${x.title}-${k}`} onClick={() => setI(k)} type="button">{x.title.replace(/ box score$/i, '')}</button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{t.title}</caption>
          <thead>
            <tr>{t.columns.map((c, j) => <th className={`border-b-2 border-ink px-2 py-2 text-[0.75rem] font-bold uppercase tracking-[0.06em] text-ink-2 ${j === 0 ? 'w-[34%] text-left' : 'text-right'}`} key={`${c}-${j}`} scope="col">{c}</th>)}</tr>
          </thead>
          <tbody>
            {t.rows.map((r, k) => (
              <tr key={k}>{r.map((c, j) => (j === 0 ? <th className="border-b border-rule px-2 py-2.5 text-left font-semibold" key={j} scope="row">{c}</th> : <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={j}>{c}</td>))}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {extra.length > 0 && (
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="pb-2 text-left text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-3">Team statistics</caption>
          <thead><tr><th className="border-b-2 border-ink px-2 py-2 text-left text-[0.75rem] uppercase text-ink-2" scope="col">Stat</th>{(extra[0]?.rows ?? []).map((r) => <th className="border-b-2 border-ink px-2 py-2 text-right text-[0.75rem] uppercase text-ink-2" key={r[0]} scope="col">{r[0]}</th>)}</tr></thead>
          <tbody>
            {extra.map((x) => <tr key={x.title}><th className="border-b border-rule px-2 py-2.5 text-left font-semibold" scope="row">{x.title}</th>{x.rows.map((r) => <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={r[0]}>{r[r.length - 1]}</td>)}</tr>)}
          </tbody>
        </table>
      )}
    </div>
  )
}
