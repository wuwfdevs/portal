import configPromise from '@payload-config'
import { getPayload, type Where } from 'payload'
import { cache } from 'react'

import type { TemplateSetId } from '@/lib/page-sets/registry'
import type { Page } from '@/payload-types'

import { RECORD_FIELD } from './record'

/**
 * The page a record is drawn with: its own page (a page in its kind's set that names it), else the set's template (the page in the set that names no record), else null, when
 * the route draws the record's coded page as before. Only a published page, unless a signed-in editor is previewing drafts. Reads go through access control for the public.
 */
export const loadRecordPage = cache(async (kind: TemplateSetId, id: number | string | null, draft: boolean): Promise<Page | null> => {
  const payload = await getPayload({ config: configPromise })
  const field = RECORD_FIELD[kind]
  const find = async (where: Where) =>
    (
      await payload.find({
        collection: 'pages',
        depth: 2,
        draft,
        limit: 1,
        overrideAccess: draft,
        pagination: false,
        sort: 'createdAt',
        where: { and: [{ pageSet: { equals: kind } }, { template: { equals: 'sections' } }, where] },
      })
    ).docs[0] ?? null
  const own = id !== null ? await find({ [field]: { equals: id } }) : null
  return own ?? (await find({ [field]: { exists: false } }))
})
