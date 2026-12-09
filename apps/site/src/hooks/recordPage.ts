import type { CollectionBeforeChangeHook, Field, Where } from 'payload'
import { APIError } from 'payload'

import { PAGE_SETS, isTemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_FIELD, RECORD_ONLY_FIELDS, shownRecordLists } from '@/lib/page-templates/record'
import { resultsInPublished } from '@/lib/publish-guard'

/**
 * Templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates). A page in a template set (`TEMPLATE_SET_IDS`) either names one record (that record's own page) or names none (the
 * set's template). Neither has an address of its own: the record's address draws it. Checked here, on publish, so an autosaved draft can be half made:
 *  - one template per set and one page per record;
 *  - exactly one Record list section, shown (it draws the record's list; without it the page would lose its stories);
 *  - a page of sections, and never a home page or a show's home page.
 * A page in any other set drops a record it cannot use (the fields are hidden there, and Payload keeps a hidden field's value).
 */

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || typeof v === 'string') return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

const recordField = (name: (typeof RECORD_ONLY_FIELDS)[number], relationTo: 'sections' | 'categories' | 'contributors' | 'fellowships', label: string, what: string): Field => ({
  name,
  type: 'relationship',
  relationTo,
  index: true,
  label,
  admin: {
    position: 'sidebar',
    condition: (data) => data?.pageSet === name,
    description: `Choose one to make this ${what}'s own page, drawn at its address instead of the template. Leave empty to make this page the template every ${what} without a page of its own uses.`,
  },
})

/** The record a page in a template set names (the show uses `pages.show`, `hooks/showHomePage.ts`). */
export const recordFields: Field[] = [
  recordField('section', 'sections', 'Section', 'section'),
  recordField('topic', 'categories', 'Topic', 'topic'),
  recordField('person', 'contributors', 'Person', 'person'),
  recordField('fellowship', 'fellowships', 'Fellowship', 'fellowship'),
]

export const guardRecordPage: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  if (operation !== 'create' && operation !== 'update') return data
  const value = (name: string): unknown => (data?.[name] !== undefined ? data[name] : originalDoc?.[name])
  const set = value('pageSet')
  for (const name of RECORD_ONLY_FIELDS) if (set !== name && idOf(value(name)) !== null) data[name] = null
  if (!isTemplateSetId(set)) return data

  // The record's address draws the page; it has none of its own.
  if (value('path')) data.path = null
  if (value('isHome')) throw new APIError('A page in a template set cannot be the home page.', 400, undefined, true)
  if (value('isShowHome')) throw new APIError(`A page in ${PAGE_SETS[set].name} is drawn at its show's address already: untick "Use as the show's home page".`, 400, undefined, true)
  if (!resultsInPublished({ operation, data, originalDoc })) return data

  if (value('template') !== 'sections') throw new APIError(`A page in ${PAGE_SETS[set].name} is a page of sections.`, 400, undefined, true)
  if (shownRecordLists(value('sections')) !== 1) {
    throw new APIError(`A page in ${PAGE_SETS[set].name} needs exactly one Record list section, shown: it draws the ${set}'s stories.`, 400, undefined, true)
  }
  const field = RECORD_FIELD[set]
  const record = idOf(value(field))
  const self = originalDoc?.id
  const where: Where[] = [{ pageSet: { equals: set } }, record === null ? { [field]: { exists: false } } : { [field]: { equals: record } }]
  if (self !== undefined) where.push({ id: { not_equals: self } })
  const other = await req.payload.find({ collection: 'pages', draft: false, depth: 0, limit: 1, overrideAccess: true, pagination: false, req, select: { title: true }, where: { and: [...where, { _status: { equals: 'published' } }] } })
  const clash = other.docs[0]
  if (clash) {
    throw new APIError(
      record === null
        ? `${PAGE_SETS[set].name} already has a template ("${clash.title}"). Edit that one, or choose the ${set} this page is for.`
        : `That ${set} already has its own page ("${clash.title}"). Edit that one instead.`,
      400,
      undefined,
      true,
    )
  }
  return data
}
