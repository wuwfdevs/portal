import Link from 'next/link'
import React from 'react'

import { SectionBand } from '@/blocks/sections/SectionBand'
import type { SectionData } from '@/blocks/sections/types'
import { Card } from '@/components/Card'
import { withLeadPicture } from '@/components/Card/withLeadPicture'
import { FellowshipWork } from '@/components/Fellowship/FellowshipParts'
import { SponsorBand } from '@/components/Placements'
import { EpisodeList } from '@/components/Show/ShowParts'
import { ListPagination } from '@/components/StoryList/ListPagination'
import { LIST_LEAD } from '@/components/StoryList/lead'
import { StoryGrid } from '@/components/StoryGrid'
import { TitledSection } from '@/components/TitledSection'
import { ClipRail } from '@/components/Video/ClipRail'
import { splitAroundBand, type SectionRecord } from '@/lib/page-templates/record'

/**
 * What the Record list block draws for each kind of record (`PAGE-BLOCKS.md` → Templates). Always on the page's ground (`plain`): the cards, the episode rows and the sponsor band
 * are made for it, so an editor's tone is not applied.
 *  - A section, topic or person: the newest story large, a section's short videos, the grid in two rows, the set's sponsor band, the rest of the grid and the pager. The band and the
 *    lead are the first page's only (owner, 2026-12-09: later pages are the title, the list and the pager). The band is the tiles aimed at the list (`list.rail`), loaded by the route.
 *  - A show: its episodes, newest first, with a link to all of them.
 *  - A fellowship: everything made through it.
 */
export function RecordListView({ block, record }: { block: SectionData; record: SectionRecord }) {
  const plain: SectionData = { ...block, tone: 'plain' }
  if (record.kind === 'show') {
    return (
      <SectionBand block={plain} heading={withTitle(block.heading, 'All episodes')}>
        <div className="max-w-[52rem]">
          <EpisodeList data={record.show} />
        </div>
      </SectionBand>
    )
  }
  if (record.kind === 'fellowship') {
    const { fellowship, counts } = record.fellowship
    const total = counts.stories + counts.episodes + counts.videos
    return (
      <SectionBand block={plain} heading={withTitle(block.heading, total > 0 ? `All ${fellowship.title} work` : 'Reporting')}>
        <FellowshipWork data={record.fellowship} />
      </SectionBand>
    )
  }

  const { list, clips, rail } = record
  const { kind, slug, title, swatch, stories, page, totalPages } = list
  const pager = <ListPagination kind={kind} page={page} slug={slug} totalPages={totalPages} />
  if (stories.length === 0) {
    return (
      <SectionBand block={plain} heading={block.heading}>
        <p className="text-base [color:var(--tone-muted)]">
          There are no published stories here yet.{' '}
          <Link className="font-semibold underline" href="/">
            Go to the front page
          </Link>
          .
        </p>
        {pager}
      </SectionBand>
    )
  }
  const first = page === 1
  const lead = first ? stories[0] : undefined
  const band = first ? rail.map((tile) => ({ tile, filler: false })) : []
  const [before, after] = splitAroundBand(first ? stories.slice(1) : stories, band.length > 0)
  return (
    <>
      <SectionBand block={plain} heading={block.heading}>
        <div className="flex flex-col gap-10">
          {lead && <Card className="lg:w-[calc((200%-1.5rem)/3)]" doc={withLeadPicture(lead)} fixedImage lead={LIST_LEAD} showCategories variant="editorial" />}
          {first && clips.length > 0 && (
            <TitledSection href="/video" id="section-videos" more={{ href: '/video', label: 'All videos' }} swatch={swatch} title={`Short videos from ${title}`}>
              <ClipRail clips={clips} label={`Short videos from ${title}`} />
            </TitledSection>
          )}
          {before.length > 0 && <StoryGrid stories={before} variant="editorial" />}
        </div>
        {after.length === 0 && pager}
      </SectionBand>
      {band.length > 0 && <SponsorBand items={band} />}
      {after.length > 0 && (
        <SectionBand block={{ ...plain, anchor: null, heading: null }}>
          <StoryGrid stories={after} variant="editorial" />
          {pager}
        </SectionBand>
      )}
    </>
  )
}

/** The editor's heading, else a plain title for the list. */
function withTitle(heading: SectionData['heading'], title: string): SectionData['heading'] {
  return heading?.title ? heading : { ...(heading ?? {}), title }
}
