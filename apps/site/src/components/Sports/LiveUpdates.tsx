import React from 'react'

import { SectionHeading } from '@/components/Kit'
import type { UpdateView } from '@/lib/sports/load'

const stamp = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })

/** The desk's own lines on a game, newest first. These are WUWF's reporting, typed from press row; nothing here comes from the athletics site. */
export function LiveUpdates({ updates, live }: { updates: UpdateView[]; live: boolean }) {
  if (updates.length === 0) return null
  const authors = [...new Set(updates.map((u) => u.author).filter((a): a is string => Boolean(a)))]
  return (
    <section aria-labelledby="updates-h" id="updates">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionHeading as="h2" id="updates-h" mark="lime" size="lg">{live ? 'Live from press row' : 'From press row'}</SectionHeading>
        <span className="text-sm text-ink-3">{[authors.join(' and '), live ? 'updating' : null].filter(Boolean).join(' · ')}</span>
      </div>
      <ol className="m-0 mt-1 list-none p-0">
        {updates.map((u) => (
          <li className="flex gap-5 border-b border-rule py-4" key={u.id}>
            <span className="w-24 flex-none text-xl font-bold tabular-nums text-wuwf-blue-700">{u.clock ?? stamp.format(new Date(u.postedAt))}</span>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[1.0625rem] font-bold">{u.headline}</span>
              {u.text && <span className="font-serif text-[1.0625rem] leading-relaxed text-ink-2">{u.text}</span>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
