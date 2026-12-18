import React from 'react'

import { SectionHeading } from '@/components/Kit'
import type { StandingsView } from '@/lib/sports/load'

/** A conference table as printed, with West Florida's row marked. The source is always shown: the desk's own, or the conference's page. */
export function StandingsTable({ standings, heading = true }: { standings: StandingsView; heading?: boolean }) {
  const mine = (school: string) => school.trim().toLowerCase() === standings.highlight.trim().toLowerCase()
  return (
    <section aria-labelledby={`standings-${standings.id}`} className="flex flex-col gap-3">
      {heading && (
        <SectionHeading as="h2" id={`standings-${standings.id}`} mark="blue" size="md">
          {standings.conference} standings
        </SectionHeading>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{standings.conference} standings, {standings.seasonLabel}</caption>
          <thead>
            <tr>
              {standings.columns.map((c, i) => (
                <th className={`border-b border-rule px-2 py-2 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-ink-3 ${i === 0 ? 'text-left' : 'text-right'}`} key={`${c}-${i}`} scope="col">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standings.rows.map((r, i) => (
              <tr className={mine(r.school) ? 'bg-wuwf-blue-100 font-bold' : ''} key={`${r.school}-${i}`}>
                <th className="border-b border-rule px-2 py-2.5 text-left font-semibold" scope="row">{r.school}</th>
                {r.cells.map((c, j) => <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={j}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-[0.8125rem] text-ink-3">
        {standings.note ? `${standings.note} ` : ''}
        {standings.source === 'desk' ? 'Entered by the WUWF sports desk.' : standings.sourceUrl ? (
          <>Source: <a className="font-semibold text-wuwf-blue-700 underline" href={standings.sourceUrl} rel="noopener noreferrer">the conference</a>.</>
        ) : 'From the conference.'}
      </p>
    </section>
  )
}
