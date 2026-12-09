import Link from 'next/link'
import React from 'react'

import { Card } from '@/components/Card'
import { withLeadPicture } from '@/components/Card/withLeadPicture'
import { Eyebrow, SectionHeading } from '@/components/Kit'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'
import { ListeningInline } from '@/components/Listening/ListeningInline'
import { ListPagination } from '@/components/StoryList/ListPagination'
import { ListRail, TopUnit } from '@/components/Placements'
import { StoryGrid } from '@/components/StoryGrid'
import { TitledSection } from '@/components/TitledSection'
import { ClipRail } from '@/components/Video/ClipRail'
import { LIST_LEAD } from '@/components/StoryList/lead'
import type { StoryListData } from '@/lib/lists/load'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { ClipView } from '@/lib/video/load'
import type { Media as MediaDoc } from '@/payload-types'
import { cn } from '@/utilities/ui'


const EYEBROW = {
  section: 'Section',
  topic: 'Topic',
  person: 'Reporter',
  latest: 'Latest',
} as const

/**
 * The fixed head of a section's, topic's or person's page: what the list is (the eyebrow, the title, a person's photo, bio and links), how many stories it holds, the top unit
 * (`list.top`) and, on a topic's first page, its WUWF Listens question. Drawn by the coded list page and, above the sections, by a template's page (`lib/page-templates`), so an
 * editor never deletes or duplicates it.
 */
export function StoryListHead({
  data,
  top = null,
}: {
  data: StoryListData
  top?: PlacementTile<MediaDoc> | null
}) {
  const {
    kind,
    title,
    blurb,
    swatch,
    bio,
    profile,
    listeningQuestion,
    page,
    totalPages,
    totalDocs,
  } = data
  return (
    <>
      <header className="container flex max-w-[60rem] flex-col gap-3 pt-8 md:pt-12">
        <div>
          <Eyebrow swatch={swatch}>{EYEBROW[kind]}</Eyebrow>
        </div>
        {profile ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-8">
            {profile.photo ? (
              <div className="h-32 w-32 shrink-0 overflow-hidden rounded-full bg-surface-3 md:h-40 md:w-40">
                <Media imgClassName="h-full w-full object-cover" resource={profile.photo} />
              </div>
            ) : (
              <span
                aria-hidden="true"
                className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full bg-surface-3 font-sans text-4xl font-bold text-ink-2 md:h-40 md:w-40"
              >
                {profile.initials}
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-3">
              <SectionHeading
                as="h1"
                className="tracking-tight md:text-5xl"
                mark={profile ? 'none' : (swatch ?? 'blue')}
              >
                {title}
              </SectionHeading>
              {blurb && <p className="font-serif text-xl text-ink-2">{blurb}</p>}
              {bio && <p className="max-w-[44rem] text-lg text-ink-2">{bio}</p>}
              {profile.links.length > 0 && (
                <ul
                  aria-label={`${title} online`}
                  className="flex flex-wrap gap-x-5 gap-y-1 font-sans text-base font-semibold"
                >
                  {profile.links.map((l) => (
                    <li key={l.url}>
                      <a
                        className="inline-flex min-h-11 items-center text-wuwf-blue-700 underline underline-offset-4"
                        href={l.url}
                        rel="noopener noreferrer nofollow"
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <>
            <SectionHeading as="h1" className="tracking-tight md:text-5xl" mark={swatch ?? 'blue'}>
              {title}
            </SectionHeading>
            {blurb && <p className="font-serif text-xl text-ink-2">{blurb}</p>}
            {bio && <p className="max-w-[44rem] text-lg text-ink-2">{bio}</p>}
          </>
        )}
        {profile?.biography && (
          <div className="mt-4 max-w-[44rem] border-t border-rule pt-6">
            <h2 className="mb-3 font-sans text-sm font-bold uppercase tracking-widest text-ink-3">
              About {title}
            </h2>
            <RichText data={profile.biography} enableGutter={false} />
          </div>
        )}
        <p className="text-sm text-ink-3">
          {totalDocs === 0
            ? 'No stories yet.'
            : `${totalDocs} ${totalDocs === 1 ? 'story' : 'stories'}${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ''}`}
        </p>
      </header>

      {/* The top unit (`list.top`): a section's presenting sponsor, under the page's title and before the stories. On every page of the list, not only the first. */}
      {top && (
        <div className="container mt-8">
          <TopUnit tile={top} />
        </div>
      )}

      {page === 1 && listeningQuestion && (
        <div className="container mt-8 max-w-[60rem]">
          <ListeningInline publicId={listeningQuestion} variant="topic" />
        </div>
      )}
    </>
  )
}

/**
 * A page of stories in a section, under a topic, or by a person (the three share one layout). The first page opens with the
 * newest story large and the rest in a grid; later pages are the grid alone. Empty states say so plainly. A section's page carries a short-video
 * strip (`clips`, from `lib/video/section`) between the lead and the grid on its first page, with "All videos" in its header; with none it draws nothing.
 */
export function StoryListView({
  data,
  rail = [],
  clips = [],
  top = null,
}: {
  data: StoryListData
  rail?: readonly PlacementTile<MediaDoc>[]
  clips?: readonly ClipView[]
  top?: PlacementTile<MediaDoc> | null
}) {
  const { kind, slug, title, swatch, stories, page, totalPages } = data
  const lead = page === 1 ? stories[0] : undefined
  const grid = page === 1 ? stories.slice(1) : stories
  // A rail beside the stories only when a placement is aimed at this page; otherwise the page is exactly as it was.
  const hasRail = rail.length > 0

  return (
    <div className="pb-20">
      <StoryListHead data={data} top={top} />

      <div
        className={cn(
          'container mt-10',
          hasRail && 'grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]',
        )}
      >
        <section aria-label="Stories" className="min-w-0">
          {stories.length === 0 ? (
            <p className="text-base text-ink-3">
              There are no published stories here yet.{' '}
              <Link className="font-semibold text-wuwf-blue-700 underline" href="/">
                Go to the front page
              </Link>
              .
            </p>
          ) : (
            <div className="flex flex-col gap-10">
              {/* The lead lines up with the grid under it: the whole column beside a rail (the grid is two across), two of the grid's three columns
                without one (`gap-6` is the grid's gap). A fixed width left its right edge short of the cards below. */}
              {lead && (
                <Card
                  className={cn(!hasRail && 'lg:w-[calc((200%-1.5rem)/3)]')}
                  doc={withLeadPicture(lead)}
                  fixedImage
                  lead={LIST_LEAD}
                  showCategories
                  variant="editorial"
                />
              )}
              {page === 1 && clips.length > 0 && (
                <TitledSection
                  href="/video"
                  id="section-videos"
                  swatch={swatch}
                  more={{ href: '/video', label: 'All videos' }}
                  title={`Short videos from ${title}`}
                >
                  <ClipRail clips={clips} label={`Short videos from ${title}`} />
                </TitledSection>
              )}
              <StoryGrid beside={hasRail} stories={grid} variant="editorial" />
            </div>
          )}
          <ListPagination kind={kind} page={page} slug={slug} totalPages={totalPages} />
        </section>
        <ListRail tiles={rail} />
      </div>
    </div>
  )
}
