import Link from 'next/link'
import React from 'react'

import { Button, ImagePlaceholder } from '@/components/Kit'
import type { StoryView } from '@/lib/sports/load'
import { badgeOf, dayLabel, mediaChips, placeOf, resultLine, stateOfGame, timeLabel, titleOf, versus, type GameView } from '@/lib/sports/view'
import { cn } from '@/utilities/ui'

export const gameHref = (g: Pick<GameView, 'id'>): string => `/sports/games/${g.id}`
export const teamHref = (slug: string): string => `/sports/${slug}`

const badgeTone = {
  live: 'bg-[#D63E2D] text-white',
  final: 'bg-surface-dark-text text-surface-dark',
  warn: 'bg-wuwf-lime-100 text-ink',
  plain: 'bg-surface-3 text-ink-2',
} as const

export function Badge({ game, now, onDark = false }: { game: GameView; now: Date; onDark?: boolean }) {
  const b = badgeOf(stateOfGame(game, now))
  if (b.tone === 'plain' && !onDark) return null
  return <span className={cn('inline-flex rounded-pill px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em]', badgeTone[b.tone])}>{b.label}</span>
}

export function Chips({ game, onDark = false }: { game: GameView; onDark?: boolean }) {
  const chips = mediaChips(game)
  if (chips.length === 0) return null
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {chips.map((c) => (
        <li className={cn('rounded-pill px-3 py-1 text-[0.8125rem] font-bold', onDark ? 'bg-surface-dark-hover text-surface' : c.includes('WUWF') ? 'bg-wuwf-lime-100 text-ink-2' : 'bg-surface-3 text-ink-2')} key={c}>
          {c}
        </li>
      ))}
    </ul>
  )
}

/** One game in a list: when, who, and what a reader can do about it. The whole row is the link. */
export function GameRow({ game, now, showTeam = true }: { game: GameView; now: Date; showTeam?: boolean }) {
  const state = stateOfGame(game, now)
  const result = resultLine(game)
  const lead = state.kind === 'final' && result ? result : state.kind === 'live' ? 'Live' : timeLabel(game)
  return (
    <Link className="flex items-baseline gap-4 rounded-lg border border-rule-strong p-4 text-ink hover:bg-surface-2 hover:no-underline" href={gameHref(game)}>
      <span className="min-w-16 flex-none font-sans text-xl font-bold tabular-nums text-wuwf-blue-700">{state.kind === 'upcoming' ? dayLabel(game.startsAt).replace(/^\w+, /, '') : lead}</span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-base font-bold leading-snug">{showTeam ? titleOf(game) : versus(game)}</span>
        <span className="text-[0.8125rem] text-ink-3">
          {[state.kind === 'upcoming' ? `${dayLabel(game.startsAt)} · ${timeLabel(game)}` : dayLabel(game.startsAt), placeOf(game), ...mediaChips(game)].filter(Boolean).join(' · ')}
        </span>
      </span>
    </Link>
  )
}

/** A story's lead picture in a fixed 3:2 frame; the quiet placeholder when it has none, so a list keeps one shape. */
export function StoryPicture({ image, className }: { image: StoryView['image']; className?: string }) {
  return (
    <span className={cn('relative block aspect-[3/2] flex-none overflow-hidden rounded-4 bg-surface-3', className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a decorative lead picture; the story's link carries the title
        <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={image.url} />
      ) : (
        <ImagePlaceholder className="absolute inset-0" />
      )}
    </span>
  )
}

/** The newsroom's own reporting, named as such: it is not the university's and is not edited by it. */
export function Stories({ stories, heading = 'WUWF reporting', note = true }: { stories: StoryView[]; heading?: string; note?: boolean }) {
  if (stories.length === 0) return null
  return (
    <section aria-labelledby="stories-h" className="flex flex-col gap-1">
      <h2 className="mb-1 font-serif text-[1.375rem] font-semibold text-ink" id="stories-h">
        <span className="mark [--mk:var(--color-wuwf-blue-100)]">{heading}</span>
      </h2>
      <ul className="m-0 list-none p-0">
        {stories.map((s) => (
          <li className="border-t border-rule py-4" key={s.id}>
            <Link className="flex gap-4 text-ink hover:no-underline" href={s.href}>
              <StoryPicture className="w-28 sm:w-40" image={s.image} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-serif text-lg font-semibold leading-snug">{s.title}</span>
                {s.dek && <span className="text-[0.9375rem] leading-snug text-ink-2">{s.dek}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {note && <p className="m-0 text-[0.8125rem] text-ink-3">Reported by WUWF&apos;s newsroom, independent of UWF Athletics.</p>}
    </section>
  )
}

export function SupportStrip() {
  return (
    <section aria-label="Support this coverage" className="rounded-lg bg-surface-2 p-8">
      <div className="flex max-w-[44rem] flex-col items-start gap-3.5">
        <h2 className="m-0 font-serif text-[1.625rem] font-bold text-ink">This coverage is listener supported</h2>
        <p className="m-0 text-base text-ink-2">WUWF&apos;s sports reporting is paid for by members and underwriters. It is independent of UWF Athletics.</p>
        <Button href="/support" size="lg" variant="action">
          Become a sustaining member
        </Button>
      </div>
    </section>
  )
}
