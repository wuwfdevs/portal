import type { CollectionBeforeChangeHook, Field, Where } from 'payload'
import { APIError } from 'payload'

import { PAGE_SETS, TEMPLATE_SET_IDS, isPageSetId, isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'
import { hasSectionsBelow } from '@/lib/page-templates/arrangement'
import { PREVIEW_FIELD, RECORD_COLLECTION } from '@/lib/page-templates/preview'
import { RECORD_FIELD, RECORD_ONLY_FIELDS } from '@/lib/page-templates/record'
import { resultsInPublished } from '@/lib/publish-guard'
import { userCan } from '@/access/permissions'

/**
 * Templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates). A page in a template set (`TEMPLATE_SET_IDS`) either names one record (that record's own page) or names none (the
 * set's template). Neither has an address of its own: the record's address draws it. Checked here, on publish, so an autosaved draft can be half made:
 *  - one template per set and one page per record;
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
  // Set once, when the page is made ("Give a <record> its own page"), and never changed: a template cannot become one record's page, nor a page move to another record.
  access: { update: () => false },
  admin: {
    position: 'sidebar',
    readOnly: true,
    condition: (data) => data?.pageSet === name && Boolean(data?.[name]),
    description: `This page is this ${what}'s own, drawn at its address instead of the template. To use the template again, choose "Go back to the template" at the top.`,
  },
})

/** The record a page in a template set names (the show uses `pages.show`, `hooks/showHomePage.ts`). */
export const recordFields: Field[] = [
  recordField('section', 'sections', 'Section', 'section'),
  recordField('topic', 'categories', 'Topic', 'topic'),
  recordField('person', 'contributors', 'Person', 'person'),
  recordField('fellowship', 'fellowships', 'Fellowship', 'fellowship'),
]

const previewField = (set: TemplateSetId): Field => {
  const fallback = set === 'show' || set === 'fellowship' ? `the ${set} changed most recently` : `the ${set} of the newest story`
  return {
    name: PREVIEW_FIELD[set],
    type: 'relationship',
    relationTo: RECORD_COLLECTION[set],
    label: 'Preview with',
    // A themed show keeps its own pages and never draws the template, so it is not offered.
    ...(set === 'show' ? { filterOptions: { and: [{ kind: { equals: 'original' } }, { path: { exists: true } }, { theme: { exists: false } }] } } : {}),
    // Chosen in "Previewing on" at the top of the template (`components/admin/Templates/TemplateNotice`), not here.
    admin: {
      hidden: true,
      description: `The ${set} the preview shows this template with. Only the preview uses it: readers see each ${set} with its own. Left empty, the preview shows ${fallback}.`,
    },
  }
}

/** The record a template is previewed with (`lib/page-templates/preview.ts`); shown only on a set's template, read only by the preview. */
export const previewFields: Field[] = TEMPLATE_SET_IDS.map(previewField)

export const guardRecordPage: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  if (operation !== 'create' && operation !== 'update') return data
  const value = (name: string): unknown => (data?.[name] !== undefined ? data[name] : originalDoc?.[name])
  const set = value('pageSet')
  for (const name of RECORD_ONLY_FIELDS) if (set !== name && idOf(value(name)) !== null) data[name] = null
  for (const other of TEMPLATE_SET_IDS) if (set !== other && idOf(value(PREVIEW_FIELD[other])) !== null) data[PREVIEW_FIELD[other]] = null
  // Only a section's or topic's page has sections below its list (the field is hidden elsewhere, and a hidden field keeps its value).
  const below = value('sectionsBelow')
  if (!(isTemplateSetId(set) && hasSectionsBelow(set)) && Array.isArray(below) && below.length > 0) data.sectionsBelow = []
  if (!isTemplateSetId(set)) return data

  // A set's template is a publisher's (board 29f): it changes every record's page at once. An editor makes and edits a record's own page (`access/pages.ts` narrows updates).
  if (req.user && idOf(value(RECORD_FIELD[set])) === null && !userCan(req.user as { roles?: string[] }, 'content.publish')) {
    throw new APIError(`Only a publisher can change the ${set} template. Choose the ${set} this page is for to make its own page.`, 403, undefined, true)
  }
  // The record's address draws the page; it has none of its own.
  if (value('path')) data.path = null
  if (value('isHome')) throw new APIError('A page in a template set cannot be the home page.', 400, undefined, true)
  if (value('isShowHome')) throw new APIError(`A page in ${PAGE_SETS[set].name} is drawn at its show's address already: untick "Use as the show's home page".`, 400, undefined, true)
  if (!resultsInPublished({ operation, data, originalDoc })) return data

  if (value('template') !== 'sections') throw new APIError(`A page in ${PAGE_SETS[set].name} is a page of sections.`, 400, undefined, true)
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
        ? `${PAGE_SETS[set].name} already has a template ("${clash.title}"). Edit that one, or give a ${set} its own page from it.`
        : `That ${set} already has its own page ("${clash.title}"). Edit that one instead.`,
      400,
      undefined,
      true,
    )
  }
  // One page per show: a show whose address draws a home page in another set (a hub's), or a show with its own design, never draws a page here.
  if (set === 'show' && record !== null) {
    const show = await req.payload.findByID({ collection: 'productions', id: record, depth: 0, overrideAccess: true, req, select: { title: true, theme: true } }).catch(() => null)
    if (show?.theme) throw new APIError(`"${show.title}" has its own design, and its pages are built in code, so it never shows a page from Show pages.`, 400, undefined, true)
    const home = await req.payload.find({
      collection: 'pages',
      draft: false,
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      select: { title: true, pageSet: true },
      where: { and: [{ isShowHome: { equals: true } }, { show: { equals: record } }, { _status: { equals: 'published' } }] },
    })
    const at = home.docs[0]
    if (at) {
      const where = isPageSetId(at.pageSet) ? ` in ${PAGE_SETS[at.pageSet].name}` : ''
      throw new APIError(`That show's address already shows its home page ("${at.title}"${where}). Edit that page instead; a show has one page.`, 400, undefined, true)
    }
  }
  return data
}
