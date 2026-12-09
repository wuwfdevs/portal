import React from 'react'

import { Acknowledgment } from '@/components/Acknowledgment'
import { FellowshipMission } from '@/components/Fellowship/FellowshipParts'
import { buttonClasses, Eyebrow, SectionHeading } from '@/components/Kit'
import { ListeningInline } from '@/components/Listening/ListeningInline'
import { Media } from '@/components/Media'
import { TopUnit } from '@/components/Placements'
import RichText from '@/components/RichText'
import type { SectionRecord } from '@/lib/page-templates/record'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { Contributor, Media as MediaDoc } from '@/payload-types'

/**
 * The head a template draws from its record (the templates canvas, boards 29a to 29e): what says whose page it is. Never a section, so an editor cannot remove or move it.
 *  - A section: its presenting sponsor's strip above the title (after it on a phone), then the eyebrow, the title and the section's description.
 *  - A topic: the eyebrow, the title, the description and the topic's listening query.
 *  - A person: the photo beside the role, the name, their title and short bio, and their links with one to their stories.
 *  - A show: the art beside "A WUWF podcast", the name, the tagline with when it comes out, and where to follow it.
 *  - A fellowship: the eyebrow, the name, the description, the fellow and the funder line.
 * Record text the boards leave to a section is kept under the head, because a template cannot hold one record's words: a person's longer biography, a show's description and a
 * fellowship's mission (a departure from the boards, owner, 2026-12-09: "split the difference" where it is the better design).
 */
export function RecordHead({ record, top = null, independenceHref = null }: { record: SectionRecord; top?: PlacementTile<MediaDoc> | null; independenceHref?: string | null }) {
  if (record.kind === 'show') return <ShowMasthead record={record} />
  if (record.kind === 'fellowship') return <FellowshipMasthead independenceHref={independenceHref} record={record} />
  const { kind, title, blurb, swatch, bio, profile, listeningQuestion, page } = record.list
  if (kind === 'person') {
    return (
      <>
        <header className="container flex flex-col gap-6 pt-8 sm:flex-row sm:items-center sm:gap-10 md:pt-12">
          {profile?.photo ? (
            <div className="size-36 shrink-0 overflow-hidden rounded-full bg-surface-3 md:size-48">
              <Media imgClassName="h-full w-full object-cover" priority resource={profile.photo} />
            </div>
          ) : (
            <span aria-hidden="true" className="flex size-36 shrink-0 items-center justify-center rounded-full bg-surface-3 font-sans text-5xl font-bold text-ink-2 md:size-48">
              {profile?.initials}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-3">
            <div>
              <Eyebrow swatch="blue">Reporter</Eyebrow>
            </div>
            <SectionHeading as="h1" className="tracking-tight md:text-5xl" mark="blue">
              {title}
            </SectionHeading>
            {(blurb || bio) && <p className="max-w-[44rem] text-lg text-ink-2">{[blurb, bio].filter(Boolean).join(' · ')}</p>}
            <ul aria-label={`${title}: links`} className="flex flex-wrap gap-x-5 gap-y-1 font-sans text-base font-semibold">
              {(profile?.links ?? []).map((l) => (
                <li key={l.url}>
                  <a className="inline-flex min-h-11 items-center text-wuwf-blue-700 underline-offset-4 hover:underline" href={l.url} rel="noopener noreferrer nofollow">
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <a className="inline-flex min-h-11 items-center gap-1 text-wuwf-blue-700 underline-offset-4 hover:underline" href="#stories">
                  All their stories <span aria-hidden="true">↓</span>
                </a>
              </li>
            </ul>
          </div>
        </header>
        {page === 1 && profile?.biography && (
          <section aria-labelledby="about-heading" className="container mt-10 max-w-[48rem]">
            <h2 className="mb-3 font-sans text-sm font-bold uppercase tracking-widest text-ink-3" id="about-heading">
              About {title}
            </h2>
            <RichText data={profile.biography} enableGutter={false} />
          </section>
        )}
      </>
    )
  }
  return (
    <div className="flex flex-col">
      {/* The presenting sponsor's strip is directly under the site's header; on a phone it follows the title (CLAUDE.md, the top unit). */}
      {top && (
        <div className="container order-2 mt-8 md:order-1 md:mt-8">
          <TopUnit tile={top} />
        </div>
      )}
      <header className="container order-1 flex flex-col gap-3 pt-8 md:order-2 md:pt-12">
        <div>
          <Eyebrow swatch={swatch}>{kind === 'topic' ? 'Topic' : 'Section'}</Eyebrow>
        </div>
        <SectionHeading as="h1" className="tracking-tight md:text-5xl" mark={swatch ?? 'blue'}>
          {title}
        </SectionHeading>
        {blurb && <p className="max-w-[48rem] text-lg text-ink-2">{blurb}</p>}
      </header>
      {kind === 'topic' && page === 1 && listeningQuestion && (
        <div className="container order-3 mt-8">
          <ListeningInline publicId={listeningQuestion} variant="topic" />
        </div>
      )}
    </div>
  )
}

function ShowMasthead({ record }: { record: Extract<SectionRecord, { kind: 'show' }> }) {
  const { show, heroImage, line, totalEpisodes } = record.show
  // Its public feed (`/podcast/<slug>/rss.xml`), offered only when it has episodes: a station stream (Classical 24) is an original production with none.
  const feed = show.slug && totalEpisodes > 0 ? `/podcast/${show.slug}/rss.xml` : null
  return (
    <>
      <header className="container flex flex-col gap-6 pt-8 sm:flex-row sm:items-center sm:gap-10 md:pt-12">
        {heroImage && (
          <div className="aspect-square w-48 shrink-0 overflow-hidden rounded-4 bg-surface-3 md:w-72">
            <Media imgClassName="h-full w-full object-cover" priority resource={heroImage} />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <Eyebrow swatch="lime">A WUWF podcast</Eyebrow>
          </div>
          <SectionHeading as="h1" className="tracking-tight md:text-6xl" mark="lime">
            {show.title}
          </SectionHeading>
          {show.tagline && <p className="max-w-[44rem] font-serif text-xl text-ink-2">{show.tagline}</p>}
          {line && <p className="text-sm font-semibold text-ink-3">{line}</p>}
          {feed && (
            <ul aria-label={`Follow ${show.title}`} className="mt-2 flex flex-wrap gap-3">
              <li>
                <a className={buttonClasses({ variant: 'outline' })} href={feed}>
                  RSS
                </a>
              </li>
            </ul>
          )}
        </div>
      </header>
      {show.description && (
        <section aria-label={`About ${show.title}`} className="container mt-10 max-w-[48rem]">
          <RichText data={show.description} enableGutter={false} />
        </section>
      )}
    </>
  )
}

function FellowshipMasthead({ record, independenceHref }: { record: Extract<SectionRecord, { kind: 'fellowship' }>; independenceHref: string | null }) {
  const data = record.fellowship
  const { fellowship, fellow, acknowledgments, page } = data
  return (
    <>
      <header className="container flex flex-col gap-4 pt-8 md:pt-12">
        <div>
          <Eyebrow swatch="teal">Fellowship</Eyebrow>
        </div>
        <SectionHeading as="h1" className="tracking-tight md:text-6xl" mark="blue">
          {fellowship.title}
        </SectionHeading>
        {fellowship.summary && <p className="max-w-[48rem] text-lg text-ink-2">{fellowship.summary}</p>}
        {fellow && <Fellow person={fellow} title={fellowship.title} />}
        {acknowledgments.length > 0 && (
          <div className="mt-2">
            <Acknowledgment independenceHref={independenceHref} lines={acknowledgments} />
          </div>
        )}
      </header>
      {page === 1 && <FellowshipMission data={data} />}
    </>
  )
}

/** The fellow: a round picture, the name, and what they are in the fellowship. */
function Fellow({ person, title }: { person: Contributor; title: string }) {
  const photo = person.photo && typeof person.photo === 'object' ? person.photo : null
  const initials = person.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return (
    <div className="mt-2 flex items-center gap-4">
      {photo ? (
        <div className="size-16 shrink-0 overflow-hidden rounded-full bg-surface-3">
          <Media imgClassName="h-full w-full object-cover" resource={photo} />
        </div>
      ) : (
        <span aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-full bg-surface-3 font-sans text-xl font-bold text-ink-2">
          {initials}
        </span>
      )}
      <div className="flex flex-col">
        <span className="font-sans text-base font-bold text-ink">{person.name}</span>
        <span className="font-sans text-sm text-ink-3">{person.title?.trim() || `${title} fellow`}</span>
      </div>
    </div>
  )
}
