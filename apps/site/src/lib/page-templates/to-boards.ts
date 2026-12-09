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
 * The starters as `20261209_041205_page_templates` wrote them, frozen here: a template is replaced by the new starter only when it is still exactly this, so a publisher's edit
 * to a starter's words, tone or visibility is never overwritten (an edited block keeps its id, so ids alone cannot tell).
 */
const oldSupport = (set: TemplateSetId, title: string): Section => ({
  id: `${set}-template-support`,
  blockType: 'sectionSupport',
  hidden: false,
  tone: 'grey',
  heading: { title },
  note: 'Opens WUWF\'s donation form.',
})
const oldList = (set: TemplateSetId): Section => ({ id: `${set}-template-list`, blockType: RETIRED_RECORD_LIST_SLUG, hidden: false, tone: 'plain' })
const OLD_STARTERS: Readonly<Record<TemplateSetId, { title: string; sections: Section[] }>> = {
  section: { title: 'Section page template', sections: [oldList('section'), oldSupport('section', 'Local reporting depends on you')] },
  topic: { title: 'Topic page template', sections: [oldList('topic'), oldSupport('topic', 'Keep this reporting going')] },
  person: { title: 'Person page template', sections: [oldList('person')] },
  show: { title: 'Show page template', sections: [oldList('show'), oldSupport('show', 'Support this show')] },
  fellowship: { title: 'Fellowship page template', sections: [oldList('fellowship')] },
}

/** A value Payload stores for a field nobody filled in. */
function isBlank(v: unknown): boolean {
  if (v === null || v === undefined || v === '' || v === false) return true
  if (Array.isArray(v)) return v.length === 0
  if (typeof v === 'object') return Object.values(v as Record<string, unknown>).every(isBlank)
  return false
}

/** `stored` holds every value of `expected` and nothing else but blanks (Payload adds empty fields on save). */
function sameValue(stored: unknown, expected: unknown): boolean {
  if (expected !== null && typeof expected === 'object' && !Array.isArray(expected)) {
    if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) return false
    const s = stored as Record<string, unknown>
    const e = expected as Record<string, unknown>
    return Object.keys(e).every((k) => sameValue(s[k], e[k])) && Object.keys(s).every((k) => k in e || isBlank(s[k]))
  }
  return stored === expected
}

/** The starter's Episodes section in the place a show page's retired list held, keeping that section's visibility, tone and anchor. */
function episodesFor(retired: Section): Section {
  const starter = TEMPLATE_STARTERS.show.sections.find((s) => s.blockType === 'sectionList' && s.source === 'episodes')!
  const keep = Object.fromEntries(['hidden', 'tone', 'anchor', 'navLabel'].filter((k) => retired[k] !== undefined).map((k) => [k, retired[k]]))
  return { ...starter, ...keep, id: `${String(retired.id ?? 'show-list')}-episodes` }
}

/**
 * A page in a template set, moved to the boards (owner, 2026-12-09; `20261209_132223_templates_to_boards`). The Record list block is retired, because the template draws the list:
 *  - a starter template nobody has changed (its slug, no record, its title, and exactly the starter's sections, words included) becomes the new starter, title included;
 *  - otherwise the list's section is removed, and on a section's or topic's page the sections after it move below the list (`sectionsBelow`), so the page reads in the same
 *    order; on a show's page, which has no list of its own, it becomes an Episodes section in the same place, so the page keeps its episodes.
 * Pure; returns the row unchanged when there is nothing to do.
 */
export function templateToBoards(row: TemplateRow): TemplateRow {
  const starter = TEMPLATE_STARTERS[row.set]
  const old = OLD_STARTERS[row.set]
  const sections = row.sections ?? []
  const at = sections.findIndex((s) => s?.blockType === RETIRED_RECORD_LIST_SLUG)
  const untouched =
    !row.hasRecord &&
    row.slug === starter.slug &&
    row.title === old.title &&
    (row.sectionsBelow ?? []).length === 0 &&
    sections.length === old.sections.length &&
    sections.every((s, i) => sameValue(s, old.sections[i]))
  if (untouched) return { ...row, title: starter.title, sections: starter.sections, sectionsBelow: starter.sectionsBelow }
  if (at === -1) return row
  const before = sections.slice(0, at)
  const after = sections.slice(at + 1).filter((s) => s?.blockType !== RETIRED_RECORD_LIST_SLUG)
  if (hasSectionsBelow(row.set)) return { ...row, sections: before, sectionsBelow: [...after, ...(row.sectionsBelow ?? [])] }
  if (row.set === 'show') return { ...row, sections: [...before, episodesFor(sections[at]), ...after] }
  return { ...row, sections: [...before, ...after] }
}
