import type { FellowshipHubData } from '@/lib/fellowship/load'
import type { StoryListData } from '@/lib/lists/load'
import type { TemplateSetId } from '@/lib/page-sets/registry'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { ShowData } from '@/lib/shows/load'
import type { ClipView } from '@/lib/video/load'
import type { Media } from '@/payload-types'

/**
 * Templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates). A section, topic, person, show or fellowship page is a page of sections in its kind's set, drawn around the record's
 * fixed head (title, picture, funder line: never an editor's to delete) and its list (the Record list block). The record and everything read for it reach the blocks as
 * `SectionContext.record`, set by the route from the address, never from the request's query. Pure: no Payload, no React.
 */

/** The page field that names the record, per set. The name is the set's own, so `pages.section` names a section, `pages.show` a production and so on. */
export const RECORD_FIELD: Readonly<Record<TemplateSetId, 'section' | 'topic' | 'person' | 'show' | 'fellowship'>> = {
  section: 'section',
  topic: 'topic',
  person: 'person',
  show: 'show',
  fellowship: 'fellowship',
}

/** The fields only one template set may fill (`show` is left out: other sets name a production too). */
export const RECORD_ONLY_FIELDS = ['section', 'topic', 'person', 'fellowship'] as const

/** The block that draws the record's list. Every page in a template set has exactly one, shown. */
export const RECORD_LIST_SLUG = 'sectionRecordList'

/** What a record page's blocks are given: the record and what its route read for it. */
export type SectionRecord =
  | {
      kind: 'section' | 'topic' | 'person'
      list: StoryListData
      /** A section's short videos, first page only (`lib/video/section`). */
      clips: readonly ClipView[]
      /** The sponsor tiles aimed at this list (`list.rail`), drawn by the Record list as one band after its first rows, first page only. */
      rail: readonly PlacementTile<Media>[]
    }
  | { kind: 'show'; show: ShowData }
  | { kind: 'fellowship'; fellowship: FellowshipHubData }

/** How many Record list sections a page shows. */
export function shownRecordLists(sections: unknown): number {
  if (!Array.isArray(sections)) return 0
  return sections.filter((s) => s && typeof s === 'object' && (s as { blockType?: unknown }).blockType === RECORD_LIST_SLUG && !(s as { hidden?: unknown }).hidden).length
}

/** The sections a later page of a list draws: only the list (owner, 2026-12-09: page 2 on is the title, the list and the pager). */
export function laterPageSections<T extends { blockType?: unknown; hidden?: unknown }>(sections: readonly T[] | null | undefined): T[] {
  return (sections ?? []).filter((s) => s?.blockType === RECORD_LIST_SLUG && !s.hidden)
}

/** The first rows of a list page's grid come before the sponsor band: two rows of three. */
export const ROWS_BEFORE_BAND = 6

/** Splits a list page's grid around the band: the first rows, then the rest. With no band the grid is one piece. */
export function splitAroundBand<T>(grid: readonly T[], hasBand: boolean): [T[], T[]] {
  if (!hasBand) return [[...grid], []]
  return [grid.slice(0, ROWS_BEFORE_BAND), grid.slice(ROWS_BEFORE_BAND)]
}
