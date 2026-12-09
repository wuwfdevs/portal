import Link from 'next/link'
import React from 'react'

import { ImagePlaceholder } from '@/components/Kit'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { ClipRail } from '@/components/Video/ClipRail'
import { listItemTrackContent } from '@/lib/analytics/engagement'
import { trackFromAudio } from '@/lib/player/track'
import { listSpecOf, listsPosts, type ListSpec } from '@/lib/section-data/specs'
import { storyScopeOf } from '../slots'
import type { ListItem } from '@/lib/section-data/shape'
import type { ClipView } from '@/lib/video/load'

import { SectionBand } from '../SectionBand'
import { safeHref } from '@/lib/section-links'
import { episodesHref } from '@/lib/shows/episodes-route'

import { SectionImage, SectionLink } from '../parts'
import type { SectionContext, SectionData, SectionProps } from '../types'

export interface ListData extends SectionData {
  source?: string | null
  scope?: string | null
  section?: unknown
  topic?: unknown
  show?: unknown
  allShows?: boolean | null
  count?: number | null
  order?: string | null
  popularDays?: string | null
  leaveOut?: unknown
  moreLabel?: string | null
  moreHref?: string | null
}

const eyebrow = 'text-sm [color:var(--tone-muted)]'

/** An entry's title, linked when it has an address (the whole card is the link's box, so there is one link per card). */
function Title({ item, className }: { item: ListItem; className: string }) {
  const href = safeHref(item.href)
  return (
    <h3 className={className}>
      {href ? (
        <Link className="after:absolute after:inset-0 hover:underline" href={href}>
          {item.title}
        </Link>
      ) : (
        item.title
      )}
    </h3>
  )
}

/** An entry's lines of words (a show's tagline, then its summary), one paragraph each. Nothing when it has none. */
function Summary({ item }: { item: ListItem }) {
  const lines = (item.summary ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return null
  return (
    <>
      {lines.map((line, i) => (
        <p className={i === 0 && lines.length > 1 ? 'text-sm [color:var(--tone-muted)]' : 'text-base'} key={i}>
          {line}
        </p>
      ))}
    </>
  )
}

/**
 * The site's play button for an entry that has audio (an episode), above the card's stretched link so pressing it plays the audio in the one player instead of opening the page. It is the band's own
 * button colours, so it is right on every tone. Nothing when the entry has no audio the public may play.
 */
function Play({ item }: { item: ListItem }) {
  const track = item.audio ? trackFromAudio(item.audio as Parameters<typeof trackFromAudio>[0], { title: item.title, href: item.href, content: listItemTrackContent(item.id) }) : null
  return track ? (
    <div className="relative z-10 self-start pt-1">
      <PlayAudioButton toned track={track} />
    </div>
  ) : null
}

function Picture({ item, className }: { item: ListItem; className: string }) {
  // An entry with no picture keeps the frame with the placeholder in it, so a row of cards has one shape (and a picture added later does not move the page).
  return (
    <div className={`overflow-hidden rounded-4 ${className}`}>
      {item.image ? <SectionImage className="size-full" image={item.image} imgClassName="size-full object-cover" /> : <ImagePlaceholder />}
    </div>
  )
}

/** The four layouts over the same entries. Draws nothing without an entry. */
export function ListView({ block, items }: { block: ListData; items: readonly ListItem[] }) {
  if (items.length === 0) return null
  const variant = block.variant
  const more = <SectionLink href={block.moreHref} label={block.moreLabel} />
  let body: React.ReactNode
  if (variant === 'rail') {
    body = (
      <ul aria-label={block.heading?.title?.trim() || 'Scrolls sideways'} className="flex list-none snap-x snap-mandatory gap-4 overflow-x-auto p-0 pb-3" role="region" tabIndex={0}>
        {items.map((item) => (
          <li className="relative flex w-64 shrink-0 snap-start flex-col gap-2" key={item.id}>
            <Picture className="aspect-video" item={item} />
            {item.meta && <p className={eyebrow}>{item.meta}</p>}
            <Title className="font-serif text-lg font-bold" item={item} />
            <Play item={item} />
          </li>
        ))}
      </ul>
    )
  } else if (variant === 'numbered') {
    body = (
      <ol className="flex max-w-3xl list-none flex-col p-0">
        {items.map((item, i) => (
          <li className="relative flex items-start gap-5 border-t py-4 last:border-b [border-color:var(--tone-rule)]" key={item.id}>
            <span aria-hidden="true" className="w-10 shrink-0 font-serif text-4xl font-bold leading-none">
              {i + 1}
            </span>
            <div className="flex flex-col gap-1">
              <Title className="font-serif text-xl font-bold" item={item} />
              {item.meta && <p className={eyebrow}>{item.meta}</p>}
              <Play item={item} />
            </div>
          </li>
        ))}
      </ol>
    )
  } else if (variant === 'lead') {
    const [lead, ...rest] = items
    body = (
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="relative flex flex-col gap-3">
          <Picture className="aspect-[3/2]" item={lead!} />
          {lead!.meta && <p className={eyebrow}>{lead!.meta}</p>}
          <Title className="font-serif text-3xl font-bold leading-tight" item={lead!} />
          <Play item={lead!} />
        </div>
        {rest.length > 0 && (
          <ul className="flex list-none flex-col p-0">
            {rest.map((item) => (
              <li className="relative flex flex-col gap-1 border-t py-4 first:border-t-0 first:pt-0 [border-color:var(--tone-rule)]" key={item.id}>
                {item.meta && <p className={eyebrow}>{item.meta}</p>}
                <Title className="font-serif text-xl font-bold" item={item} />
                <Play item={item} />
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  } else if (variant === 'tiles') {
    body = (
      <ul className="grid list-none gap-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li className="relative flex flex-col overflow-hidden rounded-lg border [background:var(--tone-card)] [border-color:var(--tone-card-rule)]" key={item.id}>
            <Picture className="aspect-square rounded-none" item={item} />
            <div className="flex flex-col gap-1 p-4">
              <Title className="font-serif text-xl font-bold leading-snug" item={item} />
              <Summary item={item} />
              {item.meta && <p className="mt-1 text-xs font-semibold [color:var(--tone-muted)]">{item.meta}</p>}
              <Play item={item} />
            </div>
          </li>
        ))}
      </ul>
    )
  } else if (variant === 'rows') {
    body = (
      <ol className="flex max-w-3xl list-none flex-col p-0">
        {items.map((item) => (
          <li className="relative flex flex-col gap-1 border-t py-4 last:border-b [border-color:var(--tone-rule)]" key={item.id}>
            {item.meta && <p className={eyebrow}>{item.meta}</p>}
            <Title className="font-serif text-xl font-bold leading-snug" item={item} />
            <Summary item={item} />
            <Play item={item} />
          </li>
        ))}
      </ol>
    )
  } else {
    body = (
      <ul className="grid list-none gap-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li className="relative flex flex-col gap-3" key={item.id}>
            <Picture className="aspect-[3/2]" item={item} />
            {item.meta && <p className={eyebrow}>{item.meta}</p>}
            <Title className="font-serif text-xl font-bold" item={item} />
            <Play item={item} />
          </li>
        ))}
      </ul>
    )
  }
  return (
    <SectionBand block={block} heading={block.heading} more={more}>
      {body}
    </SectionBand>
  )
}

/**
 * A List of short videos: the poster rail (`ClipRail`, the same one the home page and the section pages draw), in the band's tone. It has one layout, so the
 * variant is not used. Draws nothing without clips.
 */
export function ClipListView({ block, clips }: { block: ListData; clips: readonly ClipView[] }) {
  if (clips.length === 0) return null
  return (
    <SectionBand block={block} heading={block.heading} more={<SectionLink href={block.moreHref} label={block.moreLabel} />}>
      <ClipRail clips={clips} label={block.heading?.title?.trim() || 'Short videos'} toned />
    </SectionBand>
  )
}

/** How many more entries than it shows a List asks for in the page's ordered pass, so it still has enough after what the sections above it took. */
export const LIST_CLAIM_EXTRA = 12

/** What this List reads on this page: its own spec, with a Most popular list also leaving out the story the page is about (`context.story`). */
function listSpecIn(block: ListData, context: SectionContext | undefined): ListSpec | null {
  const spec = listSpecOf(block, context?.show, storyScopeOf(context))
  const own = context?.story?.id
  if (!spec || own == null || !('popular' in spec) || !spec.popular || spec.popular.leaveOut.some((id) => String(id) === String(own))) return spec
  return { ...spec, popular: { ...spec.popular, leaveOut: [...spec.popular.leaveOut, own] } } as ListSpec
}

const widened = (spec: ListSpec): ListSpec => ('count' in spec ? ({ ...spec, count: spec.count + LIST_CLAIM_EXTRA } as ListSpec) : spec)

/** A List entry's post id (`post-12` → 12), or null for an entry that is not a post. */
export function postIdOf(itemId: string): number | null {
  const m = /^post-(\d{1,10})$/.exec(itemId)
  return m ? Number(m[1]) : null
}

/**
 * What the page's ordered pass asks of a List (`RenderSections`, on a set with `dedupe`: the home page, The Voyager): its entries in its own order (newest, or
 * most popular), more than it shows, and how many it shows. Only a List of posts (stories, episodes, video stories) takes part, in either order: a short video is a clip, another
 * collection, whose id could match a post's; shows, artists and RadioLive performances are not stories.
 */
export async function listClaim(block: ListData, context?: SectionContext): Promise<{ candidates: number[]; take: number } | null> {
  const spec = listSpecIn(block, context)
  if (!spec || !listsPosts(spec)) return null
  const { loadList } = await import('@/lib/section-data/load')
  const candidates = (await loadList(widened(spec))).map((i) => postIdOf(i.id)).filter((id): id is number => id !== null)
  return { candidates, take: spec.count }
}

/**
 * List. Draws nothing when its source needs a choice that is not made, or when there is nothing published to list. On a page that hands its stories out in order,
 * a List of posts draws exactly the ones it was given (none: nothing), so it never repeats a story a section above it shows.
 */
/**
 * A List of the page's show's episodes with a "more" label and no address links to the show's episodes (`<show>/episodes`): the show template's "All episodes", which cannot
 * name an address because it is drawn for every show. Every other List keeps its typed address.
 */
export function withEpisodesMore(block: ListData, context?: SectionContext): ListData {
  if (block.source !== 'episodes' || block.allShows === true || block.show || !block.moreLabel?.trim() || block.moreHref?.trim()) return block
  const path = context?.show?.path
  return path ? { ...block, moreHref: episodesHref(path) } : block
}

export async function ListSection({ block: stored, context }: SectionProps<ListData>) {
  const block = withEpisodesMore(stored, context)
  const spec = listSpecIn(block, context)
  if (!spec) return null
  const loaded = await import('@/lib/section-data/load')
  if (spec.source === 'clips') return <ClipListView block={block} clips={await loaded.loadClipList(spec)} />
  const claimed = block.id && listsPosts(spec) ? context.claims?.get(block.id) : undefined
  if (claimed) {
    const byId = new Map((await loaded.loadList(widened(spec))).map((i) => [String(postIdOf(i.id)), i]))
    return <ListView block={block} items={claimed.map((id) => byId.get(String(id))).filter((i): i is ListItem => Boolean(i))} />
  }
  return <ListView block={block} items={await loaded.loadList(spec)} />
}
