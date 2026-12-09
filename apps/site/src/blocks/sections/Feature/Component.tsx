import Link from 'next/link'
import React from 'react'

import { buttonClasses } from '@/components/Kit/button'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { paragraphs } from '@/lib/page-content'
import { trackFromAudio } from '@/lib/player/track'
import { recordingEmbed } from '@/lib/radiolive/recording'
import { cn } from '@/utilities/ui'

import { SectionBand } from '../SectionBand'
import { type ActionData, SectionActions, SectionImage, SectionLink, eyebrowClass, populatedMedia } from '../parts'
import { safeHref } from '@/lib/section-links'
import type { SectionData, SectionProps } from '../types'
import { LatestPlay } from './LatestPlay'
import type { LatestSet } from '@/lib/radiolive/latest-set'
import type { LatestEpisode } from '@/lib/shows/latest'
import { type FrameSource, VideoFrame } from './VideoFrame'

export interface FeatureData extends SectionData {
  label?: string | null
  headline?: string | null
  line?: string | null
  actions?: ActionData[] | null
  image?: unknown
  audio?: unknown
  playLatest?: boolean | null
  playLatestLabel?: string | null
  latestSet?: boolean | null
  latestEpisode?: boolean | null
  pageTitle?: boolean | null
  videoUrl?: string | null
  video?: unknown
  ratio?: string | null
  imageSide?: string | null
  aside?: string | null
  figures?: Array<{ id?: string | null; value?: string | null; text?: string | null } | null> | null
  asideLabel?: string | null
  asideText?: string | null
  asideNote?: string | null
}

const RATIO_CLASS: Record<string, string> = { portrait: 'aspect-[4/5]', standard: 'aspect-[4/3]', wide: 'aspect-video' }
const ratioClass = (r: unknown): string => (typeof r === 'string' && RATIO_CLASS[r]) || RATIO_CLASS.standard!

/** The video a Feature plays, if it has one: a library file (it wins), else a YouTube or Vimeo address. A deleted file (a bare id) or an address the site will not embed is left out. */
export function frameSource(block: Pick<FeatureData, 'video' | 'videoUrl'>): FrameSource | null {
  const file = populatedMedia(block.video as { url?: string | null; mimeType?: string | null } | number | null | undefined)
  if (file?.url) return { kind: 'file', url: file.url, mimeType: file.mimeType }
  const embed = block.videoUrl ? recordingEmbed(block.videoUrl) : null
  return embed?.ok ? { kind: 'embed', src: embed.embed.src } : null
}

/**
 * The actions of a lead that follows the show's latest episode, in three tiers so one thing is the main thing: Play is the filled button, the link to the episode is the outline button
 * (the filled one when the audio cannot be played), and the page's own typed actions ("Explore the map of sites") are links beside them. Three buttons would make the reader choose.
 */
function EpisodeActions({ episode, actions, label }: { episode: LatestEpisode; actions: ReadonlyArray<ActionData | null | undefined> | null | undefined; label: string }) {
  const about = safeHref(episode.href)
  const links = (actions ?? []).flatMap((a) => {
    const href = safeHref(a?.href)
    const text = a?.label?.trim()
    return href && text ? [{ id: a?.id, href, text }] : []
  })
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
      {episode.track && <PlayAudioButton label={label} toned track={episode.track} />}
      {about && (
        <Link className={buttonClasses({ variant: episode.track ? 'toneOutline' : 'tone' })} href={about}>
          About this episode
        </Link>
      )}
      {links.map((l) => (
        <SectionLink href={l.href} key={l.id ?? l.href} label={l.text} />
      ))}
    </div>
  )
}

/**
 * Feature. Draws nothing without a headline. A deleted picture, video or audio file (a bare id) is left out; the words still draw. With `set` (the page asked for the latest recorded
 * RadioLive set and there is one), the set's date, title and description are the label, headline and line, its picture the still and its recording the video, and a link to its page
 * is added after the typed buttons. With `episode` (the page asked to lead with its show's latest episode and the show has one), the episode's date, title and description are the label,
 * headline and line, its picture the picture, its audio a play button, and a link to its page is added after the typed buttons.
 */
export function FeatureSection({ block: typed, context, set, episode }: SectionProps<FeatureData> & { set?: LatestSet | null; episode?: LatestEpisode | null }) {
  const block: FeatureData = set
    ? {
        ...typed,
        label: `Latest set · recorded ${set.when}`,
        headline: set.title,
        line: set.description ?? typed.line,
        image: set.photo ?? typed.image,
        video: null,
        videoUrl: null,
      }
    : episode
      ? {
          ...typed,
          label: episode.when ? `Latest episode · ${episode.when}` : 'Latest episode',
          headline: episode.title,
          line: episode.description ?? typed.line,
          image: episode.photo ?? typed.image,
        }
      : typed
  const headline = block.headline?.trim()
  if (!headline) return null
  const split = block.variant === 'split'
  const label = block.label?.trim()
  const lines = paragraphs(block.line)
  const audio = populatedMedia(block.audio as { id: number; url?: string | null; title?: string | null; credit?: string | null; durationSeconds?: number | null } | null | undefined)
  const track = audio ? trackFromAudio(audio as Parameters<typeof trackFromAudio>[0], { title: headline }) : null
  const hasImage = populatedMedia(block.image as object | null | undefined) !== null && Boolean((block.image as { url?: string | null }).url)
  const source: FrameSource | null = set ? set.frame : frameSource(block)
  const hasMedia = hasImage || source !== null
  // The picture slot: the picture, or, with a video, a frame that plays it (the picture is the still). A video frame is always 16:9.
  const media = (priority?: boolean) =>
    source ? (
      <VideoFrame source={source} title={headline}>
        {hasImage && <SectionImage className="size-full" image={block.image} imgClassName="size-full object-cover" priority={priority} />}
      </VideoFrame>
    ) : (
      <SectionImage className="size-full" image={block.image} imgClassName="size-full object-cover" priority={priority} />
    )

  const words = (
    <div className="flex min-w-0 flex-col items-start gap-4">
      {label && <p className={eyebrowClass}>{label}</p>}
      {split ? (
        block.pageTitle ? (
          // A split that opens the page: the page's one h1, in the theme's display title (Unearthing's is italic and brown), sized for a half-width column.
          <h1 className="font-serif text-4xl font-bold leading-[1.05] tracking-tight [color:var(--tone-display,var(--tone-text))] [font-style:var(--tone-display-style,normal)] md:text-5xl">{headline}</h1>
        ) : (
          <h2 className="font-serif text-3xl font-bold leading-tight md:text-4xl">{headline}</h2>
        )
      ) : (
        // The page theme sets the display title: Unearthing's is italic and in the paper's brown (`--tone-display`, `--tone-display-style`); every other theme's is the band's text.
        <h1 className="max-w-3xl font-serif text-4xl font-bold leading-[1.05] tracking-tight [color:var(--tone-display,var(--tone-text))] [font-style:var(--tone-display-style,normal)] md:text-[3.5rem]">{headline}</h1>
      )}
      {lines.length > 0 && (
        <div className="flex max-w-3xl flex-col gap-3 text-lg md:text-[1.1875rem] md:leading-normal">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}
      {episode ? (
        <EpisodeActions actions={typed.actions} episode={episode} label={block.playLatestLabel?.trim() || 'Play the latest'} />
      ) : (
        <>
          {/* The typed buttons are the lead's buttons (the first filled, the next outlined); the link to the set's page is a plain link beside them, so a lead never has three buttons. */}
          <SectionActions actions={block.actions} className="pt-2">
            {set && <SectionLink href={set.href} label="About this show" />}
          </SectionActions>
          {track && <PlayAudioButton toned track={track} />}
          {block.playLatest && !block.latestEpisode && context.show && <LatestPlay label={block.playLatestLabel?.trim() || 'Play the latest'} showId={context.show.id} />}
        </>
      )}
    </div>
  )

  const figures = (block.figures ?? []).filter((f): f is NonNullable<typeof f> => Boolean(f?.value?.trim() && f.text?.trim()))
  const asideNote = block.asideNote?.trim()
  const quote = block.asideText?.trim()
  const aside =
    block.aside === 'figures' && figures.length === 1 ? (
      // One figure is a price or a number to remember: set large, with no box.
      <p className="m-0 flex flex-col lg:items-end lg:text-right">
        <span className="font-serif text-5xl font-bold leading-none md:text-6xl">{figures[0]!.value}</span>
        <span className="text-lg">{figures[0]!.text}</span>
      </p>
    ) : block.aside === 'figures' && figures.length > 0 ? (
      <div className="flex flex-col gap-3">
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {figures.map((f, i) => (
            <li className="flex flex-col gap-1.5 rounded-lg border p-4 [background-color:var(--tone-card)] [border-color:var(--tone-card-rule)]" key={f.id ?? i}>
              <span className="font-serif text-3xl font-bold leading-none">{f.value}</span>
              <span className="text-sm">{f.text}</span>
            </li>
          ))}
        </ul>
        {asideNote && <p className="text-xs [color:var(--tone-muted)]">{asideNote}</p>}
      </div>
    ) : block.aside === 'quote' && quote ? (
      <figure className="m-0 flex flex-col gap-3 rounded-lg border p-6 [background-color:var(--tone-card)] [border-color:var(--tone-card-rule)]">
        {block.asideLabel?.trim() && <figcaption className={eyebrowClass}>{block.asideLabel}</figcaption>}
        <blockquote className="m-0 font-serif text-xl leading-snug">{quote}</blockquote>
        {asideNote && <p className="text-sm [color:var(--tone-muted)]">{asideNote}</p>}
      </figure>
    ) : null
  if (split) {
    if (aside && !hasMedia) {
      return (
        <SectionBand block={block}>
          <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
            {words}
            {aside}
          </div>
        </SectionBand>
      )
    }
    return (
      <SectionBand block={block}>
        <div className={cn('grid items-center gap-8 md:grid-cols-2 md:gap-12', !hasMedia && 'md:grid-cols-1')}>
          <div className={cn(block.imageSide === 'left' && 'md:order-2')}>{words}</div>
          {hasMedia && (
            <div className={cn('overflow-hidden rounded-4', source ? 'aspect-video' : ratioClass(block.ratio), block.imageSide === 'left' && 'md:order-1')}>{media()}</div>
          )}
        </div>
      </SectionBand>
    )
  }
  return (
    <SectionBand block={block}>
      {aside ? (
        <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          {words}
          {aside}
        </div>
      ) : (
        words
      )}
      {hasMedia && <div className="aspect-video overflow-hidden rounded-4">{media(true)}</div>}
    </SectionBand>
  )
}

/** Whether a Feature holds nothing an editor typed but its headline: no label, line, picture, video, audio or action. */
export function onlyHeadline(block: FeatureData): boolean {
  return !block.label?.trim() && !block.line?.trim() && !block.image && !block.video && !block.videoUrl?.trim() && !block.audio && (block.actions ?? []).length === 0
}

/** The registered Feature: the same block, with the latest recorded RadioLive set read when the page asks for it (the loader is imported here, never at the top: the registry is read by the Payload CLI). */
export async function FeatureBlock(props: SectionProps<FeatureData>) {
  if (props.block.latestEpisode && !props.block.latestSet && props.context.show) {
    const { loadLatestEpisode } = await import('@/lib/shows/latest')
    const episode = await loadLatestEpisode(props.context.show.id).catch((error: unknown) => {
      console.error('The latest episode could not be loaded and the typed words are drawn.', error)
      return null
    })
    // A lead that follows the latest episode and holds nothing typed but its headline (the show template's, which is drawn for every show) has nothing to say about a show
    // with no episode yet, so it draws nothing rather than a lone heading.
    if (!episode && onlyHeadline(props.block)) return null
    return <FeatureSection {...props} episode={episode} />
  }
  if (!props.block.latestSet) return <FeatureSection {...props} />
  const { loadLatestSet } = await import('@/lib/radiolive/latest-set')
  const set = await loadLatestSet().catch((error: unknown) => {
    console.error('The latest RadioLive set could not be loaded and the typed words are drawn.', error)
    return null
  })
  return <FeatureSection {...props} set={set} />
}
