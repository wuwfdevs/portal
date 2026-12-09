import type { Endpoint } from 'payload'

import { userCan } from '@/access/permissions'
import { isTemplateSetId } from '@/lib/page-sets/registry'
import { loadRecordPages } from '@/lib/page-templates/states-load'

/**
 * `GET /api/pages/record-pages?set=<set>[&id=<record id>]`: which page draws each record of a template set (`lib/page-templates/states.ts`), and the set's template. For the
 * admin's template notice and panel, a record's Page box and the records' list. Staff who edit pages (`content.write`); it returns names, addresses and page ids only.
 */

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const ID = /^\d{1,10}$/

export const recordPagesEndpoint: Omit<Endpoint, 'root'> = {
  path: '/record-pages',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Sign in to the admin first.' }, 401)
    if (!userCan(req.user as { roles?: readonly string[] | null }, 'content.write')) return json({ error: 'You need to be able to edit pages.' }, 403)
    const params = new URL(req.url ?? 'http://x').searchParams
    const set = params.get('set')
    const id = params.get('id')
    if (!isTemplateSetId(set)) return json({ error: 'Name a template set.' }, 400)
    if (id !== null && !ID.test(id)) return json({ error: 'That is not a record id.' }, 400)
    try {
      return json(await loadRecordPages(req.payload, set, id === null ? undefined : Number(id)))
    } catch {
      return json({ error: 'The pages could not be read.' }, 500)
    }
  },
}
