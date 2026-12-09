import Link from 'next/link'
import React from 'react'

import { SponsorBand } from '@/components/Placements'
import { SectionHeading } from '@/components/Kit'
import { ListPagination } from '@/components/StoryList/ListPagination'
import { StoryGrid } from '@/components/StoryGrid'
import { TitledSection } from '@/components/TitledSection'
import { ClipRail } from '@/components/Video/ClipRail'
import { fellowshipHref } from '@/lib/fellowship/route'
import { cutList, type SectionRecord } from '@/lib/page-templates/record'

/**
 * The list a template draws between the editor's sections (the templates canvas, boards 29a to 29e). It is the template's, not a section: an editor cannot remove, move or
 * duplicate it. Always on the page's own ground.
 *  - A section or topic: the newest story as a row of its own (picture beside the words, a rule under it), then a row of three; a section's short videos; the set's sponsor
 *    band; the rest, three across, and the pager.
 *  - A person: "Stories", two rows of three, the band, the rest and the pager. No lead.
 *  - A fellowship: as a section's, with no band (its funder is credited in the head).
 * Page 2 on is the grid and the pager only (owner, 2026-12-09). Cards carry the date (the lead its byline too) and no section chip: the page says where they are.
 */
export function RecordList({ record }: { record: Exclude<SectionRecord, { kind: 'show' }> }) {
  if (record.kind === 'fellowship') {
    const { fellowship, stories, page, totalPages } = record.fellowship
    const { lead, before, after } = cutList('section', stories, page === 1)
    const pager = <ListPagination hrefOf={(n) => fellowshipHref(fellowship.slug ?? '', n)} page={page} totalPages={totalPages} />
    return (
      <ListShell empty="Nothing has been published through this fellowship yet." id="fellowship-stories" label={`${fellowship.title}: the stories`} total={stories.length}>
        <Grid before={before} lead={lead} />
        {after.length > 0 && <StoryGrid className="mt-8" showDate showSection={false} stories={after} variant="editorial" />}
        {pager}
      </ListShell>
    )
  }

  const { list, clips, rail } = record
  const { kind, slug, title, swatch, stories, page, totalPages } = list
  const first = page === 1
  const { lead, before, after } = cutList(kind, stories, first)
  const band = first ? rail.map((tile) => ({ tile, filler: false })) : []
  const pager = <ListPagination kind={kind} page={page} slug={slug} totalPages={totalPages} />
  const shownClips = kind === 'section' && first ? clips : []
  const heading = kind === 'person' ? 'Stories' : null
  return (
    <>
      <ListShell empty="There are no published stories here yet." heading={heading} id="stories" label={heading ? undefined : `${title}: the stories`} total={stories.length}>
        <Grid before={before} lead={lead} />
        {shownClips.length > 0 && (
          <TitledSection className="mt-14" href="/video" id="section-videos" more={{ href: '/video', label: 'All videos' }} swatch={swatch} title="Short videos">
            <ClipRail clips={shownClips} label={`Short videos from ${title}`} />
          </TitledSection>
        )}
        {after.length === 0 && pager}
      </ListShell>
      {band.length > 0 && <SponsorBand items={band} />}
      {after.length > 0 && (
        <section aria-label={`${title}: more stories`} className="container py-12">
          <StoryGrid showDate showSection={false} stories={after} variant="editorial" />
          {pager}
        </section>
      )}
    </>
  )
}

/** The lead as a row of its own with the first row under it, or a plain grid when there is no lead. */
function Grid<T extends React.ComponentProps<typeof StoryGrid>['stories'][number]>({ lead, before }: { lead: T | null; before: T[] }) {
  if (lead) return <StoryGrid evenRows showDate showSection={false} spanFirst stories={[lead, ...before]} variant="editorial" />
  return <StoryGrid showDate showSection={false} stories={before} variant="editorial" />
}

/** The list's own band of the page: its heading (a person's "Stories"), the stories, or a plain line when there are none. */
function ListShell({
  id,
  heading,
  label,
  total,
  empty,
  children,
}: {
  id: string
  heading?: string | null
  label?: string
  total: number
  empty: string
  children: React.ReactNode
}) {
  return (
    <section aria-label={heading ? undefined : label} aria-labelledby={heading ? `${id}-heading` : undefined} className="container scroll-mt-24 py-12" id={id}>
      {heading && (
        <SectionHeading as="h2" className="mb-8" id={`${id}-heading`} mark="blue">
          {heading}
        </SectionHeading>
      )}
      {total === 0 ? (
        <p className="text-base text-ink-3">
          {empty}{' '}
          <Link className="font-semibold underline" href="/">
            Go to the front page
          </Link>
          .
        </p>
      ) : (
        children
      )}
    </section>
  )
}
