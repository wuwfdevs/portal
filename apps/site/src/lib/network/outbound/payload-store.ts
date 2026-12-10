import type { Payload, Where } from 'payload'

import { sanitizeLegacyHtml } from '../../sanitize'
import { isServiceId } from '../poll'
import { isDocumentPrefix } from './document'
import { OUTBOUND_MODES, type OutboundMode } from './queue'
import { pictureOf } from './shape'
import { CDS_QUEUE, CDS_TASK } from './queue'
import type { SentDocument, SweepStore } from './sweep'
import type { Delivery, DeliveryUpdate, OutboundDeps, OutboundStore } from './sync'
import { HELD_BATCH } from './writer'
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
      // The sweep names a deleted story's take-down `deleted:<document id>`: there is no story to read.
      if (!/^\d+$/.test(postId)) return null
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

/** Statuses that mean CDS may hold the story's document (a trial run's is included: the sweep keeps a trial run's record current too). */
const MAY_HOLD = ['sent', 'failed', 'pending'] as const
const PAGE = 100

/** The sweep's half of the database (`sweep.ts`): which stories to check, deleted stories' documents, our sent documents, and the queue. */
export function payloadSweepStore(payload: Payload): SweepStore {
  return {
    async *candidates() {
      const seen = new Set<string>()
      // WUWF's own published stories that were not migrated from Grove (a migrated one's copy in CDS is Grove's; it is not sent again).
      const own: Where = { and: [{ source: { equals: 'wuwf' } }, { _status: { equals: 'published' } }, { 'legacy.groveId': { exists: false } }] }
      for (let page = 1; ; page += 1) {
        const found = await payload.find({ collection: 'posts', where: own, depth: 0, limit: PAGE, page, select: {}, overrideAccess: true, pagination: true })
        for (const doc of found.docs) {
          const id = String(doc.id)
          if (!seen.has(id)) {
            seen.add(id)
            yield id
          }
        }
        if (!found.hasNextPage) break
      }
      // Any story with a record that says CDS may hold its document, or a trial run's record: it may owe a take-down, or a fresh record.
      const recorded: Where = { and: [{ status: { in: [...MAY_HOLD, 'dry-run'] } }, { post: { exists: true } }] }
      for (let page = 1; ; page += 1) {
        const found = await payload.find({ collection: 'cds-deliveries', where: recorded, depth: 0, limit: PAGE, page, overrideAccess: true })
        for (const doc of found.docs as unknown as Rec[]) {
          const id = String(doc.post)
          if (!seen.has(id)) {
            seen.add(id)
            yield id
          }
        }
        if (!found.hasNextPage) break
      }
    },
    async orphans() {
      const found = await payload.find({
        collection: 'cds-deliveries',
        where: { and: [{ status: { in: [...MAY_HOLD] } }, { post: { exists: false } }, { documentId: { exists: true } }] },
        depth: 0,
        limit: 500,
        overrideAccess: true,
      })
      return (found.docs as unknown as Rec[]).map((d) => d.documentId).filter((id): id is string => typeof id === 'string' && id.length > 0)
    },
    async *sent() {
      for (let page = 1; ; page += 1) {
        const found = await payload.find({
          collection: 'cds-deliveries',
          where: { and: [{ status: { equals: 'sent' } }, { post: { exists: true } }, { documentId: { exists: true } }] },
          depth: 0,
          limit: HELD_BATCH,
          page,
          sort: 'id',
          overrideAccess: true,
        })
        const batch: SentDocument[] = (found.docs as unknown as Rec[]).flatMap((d) => (typeof d.documentId === 'string' ? [{ postId: String(d.post), documentId: d.documentId }] : []))
        if (batch.length) yield batch
        if (!found.hasNextPage) break
      }
    },
    async queue(input) {
      await payload.jobs.queue({ task: CDS_TASK, queue: CDS_QUEUE, input: { postId: input.postId, documentId: input.documentId, force: input.force === true } })
    },
  }
}
