import type { Payload, Where } from 'payload'

import { sanitizeLegacyHtml } from '../../sanitize'
import { isServiceId } from '../poll'
import { isDocumentPrefix } from './document'
import { OUTBOUND_MODES, type OutboundMode } from './queue'
import { pictureOf } from './shape'
import type { Delivery, DeliveryUpdate, OutboundDeps, OutboundStore } from './sync'
import type { OutboundConfig } from './types'
import { cdsWriterFromEnv } from './writer'

/**
 * The database half of the sending job: reads the published story, reads and writes its `cds-deliveries` row, and resolves the settings.
 * Every read and write here is the system's (access overridden): the job runs with no user.
 */

/** Saves made here are the system's: no CDS job, no embedding, no revalidation loop. */
export const OUTBOUND_CONTEXT = { disableCdsSync: true, disableEmbedding: true }

type Rec = Record<string, unknown>

const deliveryOf = (doc: Rec | undefined): Delivery | null =>
  doc
    ? {
        id: doc.id as number | string,
        documentId: typeof doc.documentId === 'string' ? doc.documentId : null,
        status: (doc.status as Delivery['status']) ?? null,
        lastSentHash: typeof doc.lastSentHash === 'string' ? doc.lastSentHash : null,
      }
    : null

export function payloadOutboundStore(payload: Payload): OutboundStore {
  return {
    async loadPost(postId) {
      // The live version: `draft: false` reads the published document even when an editor's draft sits on top of it.
      const found = await payload.find({ collection: 'posts', where: { id: { equals: postId } }, depth: 2, draft: false, limit: 1, overrideAccess: true })
      return found.docs[0] ?? null
    },
    async loadDelivery(where) {
      const query: Where = 'postId' in where ? { post: { equals: where.postId } } : { documentId: { equals: where.documentId } }
      const found = await payload.find({ collection: 'cds-deliveries', where: query, depth: 0, limit: 1, overrideAccess: true })
      return deliveryOf(found.docs[0] as unknown as Rec | undefined)
    },
    async saveDelivery(postId, existing, update: DeliveryUpdate) {
      const data: Rec = { ...update }
      if (existing?.id !== undefined) {
        await payload.update({ collection: 'cds-deliveries', id: existing.id, data: data as never, overrideAccess: true, context: OUTBOUND_CONTEXT, depth: 0 })
      } else {
        await payload.create({ collection: 'cds-deliveries', data: { ...data, post: postId === null ? undefined : Number(postId) } as never, overrideAccess: true, context: OUTBOUND_CONTEXT, depth: 0 })
      }
    },
  }
}

/** The public site, for canonical pages and file addresses: `CDS_SITE_ORIGIN`, else the server's own address. */
export const siteOriginFromEnv = (env: Record<string, string | undefined> = process.env): string =>
  (env.CDS_SITE_ORIGIN?.trim() || env.NEXT_PUBLIC_SERVER_URL?.trim() || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '')

export type OutboundSettings = { mode: OutboundMode; serviceId: string | null; documentPrefix: string | null }

export function outboundSettingsOf(settings: unknown): OutboundSettings {
  const s = settings && typeof settings === 'object' ? (settings as Rec) : {}
  const cds = s.cds && typeof s.cds === 'object' ? (s.cds as Rec) : {}
  const mode = (OUTBOUND_MODES as readonly string[]).includes(cds.outbound as string) ? (cds.outbound as OutboundMode) : 'off'
  const serviceId = typeof cds.serviceId === 'string' && isServiceId(cds.serviceId.trim()) ? cds.serviceId.trim() : null
  const documentPrefix = typeof cds.documentPrefix === 'string' && isDocumentPrefix(cds.documentPrefix.trim()) ? cds.documentPrefix.trim() : null
  return { mode, serviceId, documentPrefix }
}

/** Everything the job needs, from the Site settings and the environment. */
export async function outboundDeps(payload: Payload, env: Record<string, string | undefined> = process.env): Promise<OutboundDeps> {
  const settings = outboundSettingsOf(await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }))
  const write = cdsWriterFromEnv(env)
  const siteOrigin = siteOriginFromEnv(env)
  const config: OutboundConfig | null =
    settings.serviceId && settings.documentPrefix && siteOrigin
      ? { serviceId: settings.serviceId, documentPrefix: settings.documentPrefix, siteOrigin, organizationApi: write?.organizationApi ?? 'https://stage-organization.api.npr.org' }
      : null
  return {
    mode: settings.mode,
    config,
    writer: write?.writer ?? null,
    store: payloadOutboundStore(payload),
    build: { toPicture: (m) => pictureOf(m, siteOrigin), sanitizeHtml: sanitizeLegacyHtml },
  }
}
