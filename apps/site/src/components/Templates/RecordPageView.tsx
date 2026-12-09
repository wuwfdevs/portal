import React from 'react'

import {
  FellowshipExplanation,
  FellowshipFellow,
  FellowshipFunding,
  FellowshipHead,
  FellowshipMission,
} from '@/components/Fellowship/FellowshipParts'
import { SectionsPageView, type SectionsPageData } from '@/components/Page/SectionsPageView'
import RichText from '@/components/RichText'
import { ShowHead } from '@/components/Show/ShowParts'
import { StoryListHead } from '@/components/StoryList/StoryListView'
import { laterPageSections, type SectionRecord } from '@/lib/page-templates/record'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { FellowshipPolicy } from '@/lib/shared-text'
import type { Media } from '@/payload-types'

/**
 * A record drawn with a page of sections (`PAGE-BLOCKS.md` → Templates): the record's own page or its set's template. The record's head is fixed and drawn here, before the
 * sections (title, picture, a person's bio, a show's line, a fellowship's funder line and fellow), so an editor arranges what is around the list and never deletes what says whose
 * page it is. Later pages of a list are the head, the list and the pager only (owner, 2026-12-09): every other section is left out.
 *
 * The top unit (`list.top`) is a section's, on its first page (the route decides and passes `top`); the Record list draws the rail's band.
 */
export function RecordPageView({
  page,
  record,
  draft,
  url,
  top = null,
  independenceHref = null,
  explanation = null,
}: {
  page: SectionsPageData
  record: SectionRecord
  draft: boolean
  url: string
  top?: PlacementTile<Media> | null
  independenceHref?: string | null
  explanation?: FellowshipPolicy | null
}) {
  const later =
    (record.kind === 'section' || record.kind === 'topic' || record.kind === 'person') &&
    record.list.page > 1
  const shown: SectionsPageData = later
    ? { ...page, sections: laterPageSections(page.sections) }
    : page
  return (
    <SectionsPageView
      draft={draft}
      foot={footOf(record, independenceHref, explanation)}
      head={headOf(record, top, independenceHref)}
      page={shown}
      record={record}
      url={url}
    />
  )
}

function headOf(
  record: SectionRecord,
  top: PlacementTile<Media> | null,
  independenceHref: string | null,
): React.ReactNode {
  if (record.kind === 'show') {
    const { show } = record.show
    return (
      <>
        <ShowHead data={record.show} />
        {show.description && (
          <section aria-label={`About ${show.title}`} className="container mt-10 max-w-[52rem]">
            <RichText data={show.description} enableGutter={false} />
          </section>
        )}
      </>
    )
  }
  if (record.kind === 'fellowship') {
    return (
      <>
        <FellowshipHead data={record.fellowship} />
        <FellowshipFunding data={record.fellowship} independenceHref={independenceHref} />
        <FellowshipMission data={record.fellowship} />
        <FellowshipFellow data={record.fellowship} />
      </>
    )
  }
  return (
    <div className="pb-2">
      <StoryListHead data={record.list} top={top} />
    </div>
  )
}

function footOf(
  record: SectionRecord,
  independenceHref: string | null,
  explanation: FellowshipPolicy | null,
): React.ReactNode {
  if (record.kind !== 'fellowship') return null
  return (
    <div className="pb-16">
      <FellowshipExplanation explanation={explanation} independenceHref={independenceHref} />
    </div>
  )
}
