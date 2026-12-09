import type { Access, Where } from 'payload'

import { PAGE_SET_IDS, canEditSet, editableSets, isTemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_FIELD } from '@/lib/page-templates/record'

import { userCan } from './permissions'

type WithRoles = { roles?: readonly string[] | null } | null | undefined

/**
 * Who may do what to a page depends on its page set (PAGE-BLOCKS.md → Page sets; `lib/page-sets/registry.ts` names the permission each set
 * needs). Pages in no set need `content.write`; the sponsor set needs `content.publish`; the giving set needs `membership.manage` or
 * `content.publish`; the other sets need `content.write`.
 */

/** Create: anyone who may edit some set. Which set the new page is in is checked by `enforcePageSet` (the admin asks this without data). */
export const pagesCreate: Access = ({ req }) => {
  const { sets, noSet } = editableSets(req.user as WithRoles)
  return noSet || sets.length > 0
}

/**
 * Update: narrowed to the sets this staff member may edit. A set's template (a page in a template set that names no record) is a publisher's (board 29f, "Who edits"): it changes
 * every record's page at once. An editor edits a record's own page. `hooks/recordPage.ts` refuses the same on create.
 */
export const pagesUpdate: Access = ({ req }) => {
  const user = req.user as WithRoles
  const { sets, noSet } = editableSets(user)
  const templates = userCan(user, 'content.publish')
  if (noSet && sets.length === PAGE_SET_IDS.length && templates) return true
  const or: Where[] = []
  const plain = templates ? sets : sets.filter((s) => !isTemplateSetId(s))
  if (plain.length > 0) or.push({ pageSet: { in: plain } })
  if (!templates) for (const s of sets) if (isTemplateSetId(s)) or.push({ and: [{ pageSet: { equals: s } }, { [RECORD_FIELD[s]]: { exists: true } }] })
  if (noSet) or.push({ pageSet: { exists: false } })
  return or.length > 0 ? { or } : false
}

/**
 * Read: the public reads published pages; content staff read everything (drafts for review and preview); membership staff also read the
 * giving pages they edit, drafts included.
 */
export const pagesRead: Access = ({ req }) => {
  const user = req.user as WithRoles
  if (userCan(user, 'content.write')) return true
  const published: Where = { _status: { equals: 'published' } }
  if (canEditSet(user, 'giving')) return { or: [published, { pageSet: { equals: 'giving' } }] }
  return published
}
