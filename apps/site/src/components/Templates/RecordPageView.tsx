import React from 'react'

import { FellowshipExplanation } from '@/components/Fellowship/FellowshipParts'
import { SectionsPageView, type SectionsPageData } from '@/components/Page/SectionsPageView'
import { RecordHead } from '@/components/Templates/RecordHead'
import { RecordList } from '@/components/Templates/RecordList'
import type { SectionRecord } from '@/lib/page-templates/record'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { FellowshipPolicy } from '@/lib/shared-text'
import type { Media } from '@/payload-types'

/**
 * A record drawn with a page of sections (`PAGE-BLOCKS.md` → Templates): the record's own page or its set's template. The template draws the record's head before the sections,
 * its list after them (a show has none: its episodes are a List section), the sections below the list (a section's and a topic's) and a fellowship's explanation as the foot, so
 * an editor arranges what is around them and never deletes what says whose page it is. Later pages of a list are the head, the list and the pager only (owner, 2026-12-09).
 *
 * The top unit (`list.top`) is a section's, on its first page (the route decides and passes `top`); the list draws the rail's band.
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
  const pageNo = record.kind === 'show' ? 1 : record.kind === 'fellowship' ? record.fellowship.page : record.list.page
  const shown: SectionsPageData = pageNo > 1 ? { ...page, sections: [], sectionsBelow: [] } : page
  return (
    <SectionsPageView
      draft={draft}
      foot={
        record.kind === 'fellowship' && pageNo === 1 ? (
          <div className="pb-16">
            <FellowshipExplanation explanation={explanation} independenceHref={independenceHref} />
          </div>
        ) : null
      }
      head={<RecordHead independenceHref={independenceHref} record={record} top={pageNo === 1 ? top : null} />}
      list={record.kind === 'show' ? null : <RecordList record={record} />}
      page={shown}
      record={record}
      url={url}
    />
  )
}
