import type { TemplateSetId } from '@/lib/page-sets/registry'

import { hasSectionsBelow } from './arrangement'
import { RETIRED_RECORD_LIST_SLUG } from './record'
import { TEMPLATE_STARTERS } from './starters'

type Section = Record<string, unknown> & { id?: unknown; blockType?: unknown }

export interface TemplateRow {
  set: TemplateSetId
  /** Whether the page names a record (its own page) or none (the set's template). */
  hasRecord: boolean
  slug: string | null
  title: string | null
  sections: Section[] | null
  sectionsBelow: Section[] | null
}

/**
 * A page in a template set, moved to the boards (owner, 2026-12-09; `20261209_*_templates_to_boards`). The Record list block is retired, because the template draws the list:
 *  - its section is removed, and on a section's or topic's page the sections after it move below the list (`sectionsBelow`), so the page reads in the same order;
 *  - a starter template nobody has changed (its slug, no record, and no section but the starter's) becomes the new starter, title included.
 * Pure; returns the row unchanged when there is nothing to do.
 */
export function templateToBoards(row: TemplateRow): TemplateRow {
  const starter = TEMPLATE_STARTERS[row.set]
  const sections = row.sections ?? []
  const at = sections.findIndex((s) => s?.blockType === RETIRED_RECORD_LIST_SLUG)
  const untouched =
    !row.hasRecord &&
    row.slug === starter.slug &&
    (row.sectionsBelow ?? []).length === 0 &&
    sections.every((s) => s?.id === `${row.set}-template-list` || s?.id === `${row.set}-template-support`)
  if (untouched) return { ...row, title: starter.title, sections: starter.sections, sectionsBelow: starter.sectionsBelow }
  if (at === -1) return row
  const before = sections.slice(0, at)
  const after = sections.slice(at + 1).filter((s) => s?.blockType !== RETIRED_RECORD_LIST_SLUG)
  if (hasSectionsBelow(row.set)) return { ...row, sections: before, sectionsBelow: [...after, ...(row.sectionsBelow ?? [])] }
  return { ...row, sections: [...before, ...after] }
}
