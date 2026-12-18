'use client'

import Link from 'next/link'
import React, { useState } from 'react'

import { useFollowed } from './Follow'

export interface StripItem {
  id: number
  teamSlug: string
  href: string
  when: string
  line: string
  live: boolean
}

/** The scores and next games across every program, with an All / My teams switch. "My teams" is the reader's own choice, kept in their browser (`useFollowed`). */
export function ScoreStrip({ items }: { items: StripItem[] }) {
  const [mine, setMine] = useState(false)
  const { followed, ready } = useFollowed()
  if (items.length === 0) return null
  const shown = mine ? items.filter((i) => followed.includes(i.teamSlug)) : items
  return (
    <div className="border-y border-rule bg-surface-2">
      <div className="container flex items-stretch overflow-x-auto">
        <div aria-label="Teams shown" className="my-auto mr-5 flex flex-none rounded-pill bg-surface-3 p-[3px]" role="group">
          {([['All', false], ['My teams', true]] as const).map(([label, value]) => (
            <button aria-pressed={mine === value} className={`min-h-[38px] rounded-pill px-3.5 text-[0.8125rem] font-bold ${mine === value ? 'bg-surface-dark text-surface' : 'text-ink-2'}`} disabled={value && !ready} key={label} onClick={() => setMine(value)} type="button">
              {label}
            </button>
          ))}
        </div>
        {mine && shown.length === 0 ? (
          <p className="m-0 flex items-center py-2.5 text-sm text-ink-3">{followed.length === 0 ? 'Follow a team on its page to see its games here.' : 'No games for your teams right now.'}</p>
        ) : (
          shown.map((g) => (
            <Link className="flex min-w-44 flex-none flex-col gap-0.5 border-r border-rule py-2.5 pr-5 text-ink hover:no-underline [&:not(:first-child)]:pl-5" href={g.href} key={g.id}>
              <span className={`text-[0.6875rem] font-bold uppercase tracking-[0.08em] ${g.live ? 'text-[#B3281B]' : 'text-ink-3'}`}>{g.when}</span>
              <span className="text-sm font-bold">{g.line}</span>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
