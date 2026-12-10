import type { Endpoint } from 'payload'

import { userCan } from '@/access/permissions'
import type { StoryChecklist } from '@/lib/network/outbound/checklist'
import type { OutboundMode } from '@/lib/network/outbound/queue'

/**
 * `GET /api/posts/npr-checklist?id=<story id>`: the checklist beside "Share with public radio" (`components/admin/NprChecklist`): what NPR's
 * placements ask of the story as the editor last saved it, the station's switch, and what the sending job last did. Staff who edit stories
 * (`content.write`); the story is read with the editor's own access. It returns checks, words and the delivery's status, never the document.
 * The converter and the sanitizer are loaded inside the handler: the collection config is read by the Payload CLI.
 */

export type NprChecklistResponse = {
  mode: OutboundMode
  checklist: StoryChecklist | null
  delivery: { status: string; documentId: string | null; lastSentAt: string | null; message: string | null } | null
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const ID = /^\d{1,10}$/
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

export const nprChecklistEndpoint: Omit<Endpoint, 'root'> = {
  path: '/npr-checklist',
  method: 'get',
  handler: async (req) => {
    if (!req.user) return json({ error: 'Sign in to the admin first.' }, 401)
    if (!userCan(req.user as { roles?: readonly string[] | null }, 'content.write')) return json({ error: 'You need to be able to edit stories.' }, 403)
    const id = new URL(req.url ?? 'http://x').searchParams.get('id')
    if (!id || !ID.test(id)) return json({ error: 'That is not a story id.' }, 400)
    try {
      const { payload } = req
      const [{ storyChecklist }, { outboundSettingsOf, siteOriginFromEnv }, { pictureOf, storyOf }, { sanitizeLegacyHtml }] = await Promise.all([
        import('@/lib/network/outbound/checklist'),
        import('@/lib/network/outbound/payload-store'),
        import('@/lib/network/outbound/shape'),
        import('@/lib/sanitize'),
      ])
      const found = await payload.find({ collection: 'posts', where: { id: { equals: id } }, depth: 2, draft: true, limit: 1, overrideAccess: false, user: req.user })
      const post = found.docs[0]
      if (!post) return json({ error: 'No such story.' }, 404)
      const settings = outboundSettingsOf(await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }))
      const deliveries = await payload.find({ collection: 'cds-deliveries', where: { post: { equals: id } }, depth: 0, limit: 1, overrideAccess: false, user: req.user })
      const row = deliveries.docs[0] as unknown as Record<string, unknown> | undefined
      const siteOrigin = siteOriginFromEnv() || 'https://www.wuwf.org'
      const story = storyOf(post, { siteOrigin, cdsId: str(row?.documentId) })
      const body: NprChecklistResponse = {
        mode: settings.mode,
        checklist: story.source === 'wuwf' ? storyChecklist(story, { siteOrigin, toPicture: (m) => pictureOf(m, siteOrigin), sanitizeHtml: sanitizeLegacyHtml }) : null,
        delivery: row ? { status: String(row.status), documentId: str(row.documentId), lastSentAt: str(row.lastSentAt), message: str(row.message) } : null,
      }
      return json(body)
    } catch {
      return json({ error: 'The checklist could not be read.' }, 500)
    }
  },
}
