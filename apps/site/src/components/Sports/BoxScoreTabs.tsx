'use client'

import React, { useState } from 'react'

type Table = { title: string; columns: string[]; rows: string[][] }

/** The box score as the board has it: a Team toggle over one table at a time. Without JavaScript the first team's table shows. */
export function BoxScoreTabs({ tables }: { tables: Table[] }) {
  const [i, setI] = useState(0)
  const t = tables[Math.min(i, tables.length - 1)]
  if (!t) return null
  return (
    <div className="flex flex-col gap-3">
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
    </div>
  )
}
