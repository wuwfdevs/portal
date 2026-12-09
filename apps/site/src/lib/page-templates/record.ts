import type { FellowshipHubData } from '@/lib/fellowship/load'
import type { StoryListData } from '@/lib/lists/load'
import type { TemplateSetId } from '@/lib/page-sets/registry'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { ShowData } from '@/lib/shows/load'
import type { ClipView } from '@/lib/video/load'
import type { Media } from '@/payload-types'

/**
 * Templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates). A section, topic, person, show or fellowship page is a page of sections in its kind's set, drawn around the record's
 * fixed head (title, picture, funder line) and its list, both drawn by the template and never an editor's to delete (`components/Templates`). The record and everything read for it reach the blocks as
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

/** The retired Record list block (the list is now drawn by the template itself): a migration removes it from the pages that held it. */
export const RETIRED_RECORD_LIST_SLUG = 'sectionRecordList'

/** What a record page's blocks are given: the record and what its route read for it. */
export type SectionRecord =
  | {
      kind: 'section' | 'topic' | 'person'
      list: StoryListData
      /** A section's short videos, first page only (`lib/video/section`). */
      clips: readonly ClipView[]
      /** The sponsor tiles aimed at this list (`list.rail`), drawn by the template's list as one band after its first rows, first page only. */
      rail: readonly PlacementTile<Media>[]
    }
  | { kind: 'show'; show: ShowData }
  | { kind: 'fellowship'; fellowship: FellowshipHubData }

/** A row of the list's grid: three stories across (the boards). */
export const ROW = 3

/**
 * How a list's first page is cut around the sponsor band (boards 29a to 29c): a section's or topic's lead and its first row come before it (and a section's short videos), a
 * person's first two rows (a person's list has no lead). Later pages have no lead and no band. Returns the lead, the stories before the band and the rest.
 */
export function cutList<T>(kind: 'section' | 'topic' | 'person' | 'latest', stories: readonly T[], firstPage: boolean): { lead: T | null; before: T[]; after: T[] } {
  if (!firstPage) return { lead: null, before: [...stories], after: [] }
  if (kind === 'person') return { lead: null, before: stories.slice(0, ROW * 2), after: stories.slice(ROW * 2) }
  const [lead = null, ...rest] = stories
  return { lead, before: rest.slice(0, ROW), after: rest.slice(ROW) }
}
