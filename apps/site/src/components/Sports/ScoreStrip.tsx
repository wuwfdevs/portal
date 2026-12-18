'use client'

import Link from 'next/link'
import React, { useState } from 'react'

export interface StripItem {
  id: number
  teamSlug: string
  href: string
  when: string
  line: string
  /** The sport and where it can be watched or heard. */
  meta: string
  live: boolean
}

/**
 * The scores and next games across every program, with an All / My teams switch. "My teams" is the signed-in reader's followed teams, saved on their WUWF account;
 * `followed` is null for someone signed out, who is told to sign in instead of being shown an empty list.
 */
export function ScoreStrip({ items, followed }: { items: StripItem[]; followed: string[] | null }) {
  const [mine, setMine] = useState(false)
  if (items.length === 0) return null
  const shown = mine ? items.filter((i) => followed?.includes(i.teamSlug)) : items
  return (
    <div className="border-y border-rule bg-surface-2">
      <div className="container flex items-stretch overflow-x-auto">
        <div aria-label="Teams shown" className="my-auto mr-5 flex flex-none rounded-pill bg-surface-3 p-[3px]" role="group">
          {([['All', false], ['My teams', true]] as const).map(([label, value]) => (
            <button aria-pressed={mine === value} className={`min-h-[38px] rounded-pill px-3.5 text-[0.8125rem] font-bold ${mine === value ? 'bg-surface-dark text-surface' : 'text-ink-2'}`} key={label} onClick={() => setMine(value)} type="button">
              {label}
            </button>
          ))}
        </div>
        {mine && followed === null ? (
          <p className="m-0 flex items-center py-2.5 text-sm text-ink-3">
            <Link className="font-bold" href="/account/sign-in?next=%2Fsports">Sign in</Link>&nbsp;to follow teams and see their games here.
          </p>
        ) : mine && shown.length === 0 ? (
          <p className="m-0 flex items-center py-2.5 text-sm text-ink-3">{followed?.length === 0 ? 'Follow a team on its page to see its games here.' : 'No games for your teams right now.'}</p>
        ) : (
          shown.map((g) => (
            <Link className="flex min-w-44 flex-none flex-col gap-0.5 border-r border-rule py-2.5 pr-5 text-ink hover:no-underline [&:not(:first-child)]:pl-5" href={g.href} key={g.id}>
              <span className={`text-[0.6875rem] font-bold uppercase tracking-[0.08em] ${g.live ? 'text-error' : 'text-ink-3'}`}>{g.when}</span>
              <span className="text-sm font-bold">{g.line}</span>
              {g.meta && <span className="text-xs text-ink-3">{g.meta}</span>}
            </Link>
          ))
        )}
        <Link className="my-auto ml-auto flex-none whitespace-nowrap pl-5 text-[0.8125rem] font-bold" href="/sports/schedule">Scores &amp; schedule</Link>
      </div>
    </div>
  )
}
