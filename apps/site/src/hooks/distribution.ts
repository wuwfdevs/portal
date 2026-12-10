import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook } from 'payload'

import { READER_FIELDS } from '../fields/distribution'
import { defaultDistribution } from '../lib/network/outbound/eligibility'
import { stableJson } from '../lib/network/outbound/hash'
import { CDS_QUEUE, CDS_TASK } from '../lib/network/outbound/queue'

/**
 * The story hooks behind "Share with public radio" (`CDS-DISTRIBUTION.md`, sections 3 and 4).
 *
 * - `distributionDefaults` sets the share choices once, on a story's first save, from what the story is. After that they are the editor's.
 * - `stampEditorialModified` moves `editorialModifiedAt` only when something a reader sees changes, so CDS (and later the site's "Updated" line)
 *   is not told a story changed when only a sponsor setting or a system field did.
 * - `queueCdsSync` queues the sending job for a WUWF story whose published state may have changed. It never sends anything itself, never fails
 *   a save, and a burst of saves leaves one job per story (the task's `concurrency` supersedes older waiting jobs).
 */

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A value as it is stored: a populated relation compared by its id, so a depth difference is not a change. */
function normalise(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalise)
  if (isRec(value)) {
    if ('id' in value && ('createdAt' in value || 'updatedAt' in value)) return value.id
    const out: Rec = {}
    for (const [k, v] of Object.entries(value)) out[k] = normalise(v)
    return out
  }
  return value
}

export function readerChange(data: Rec, previous: Rec | undefined): boolean {
  if (!previous) return true
  return READER_FIELDS.some((field) => field in data && stableJson(normalise(data[field]) ?? null) !== stableJson(normalise(previous[field]) ?? null))
}

export const stampEditorialModified: CollectionBeforeChangeHook = ({ data, originalDoc, operation }) => {
  if (operation === 'create' || readerChange(data as Rec, originalDoc as Rec | undefined)) data.editorialModifiedAt = new Date().toISOString()
  return data
}

export const distributionDefaults: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  const existing = isRec(originalDoc?.distribution) ? originalDoc.distribution : null
  const given = isRec(data.distribution) ? data.distribution : {}
  if (operation !== 'create' && existing && typeof existing.share === 'boolean') return data
  if (typeof given.share === 'boolean') return data

  let partner = false
  const identity = data.publishingIdentity ?? originalDoc?.publishingIdentity
  if (identity) {
    try {
      const record = isRec(identity) ? identity : await req.payload.findByID({ collection: 'publishing-identities', id: identity as number, depth: 0, overrideAccess: true, req })
      partner = (record as Rec).kind === 'partner'
    } catch {
      // A missing identity is not a partner's.
    }
  }
  const membersOnly = Boolean(data.membersOnly ?? originalDoc?.membersOnly)
  const format = (data.format ?? originalDoc?.format ?? 'web') as 'web' | 'audio' | 'video' | 'live'
  const defaults = defaultDistribution({ partner, membersOnly, format })
  data.distribution = { ...given, share: defaults.share, offerToNprApps: typeof given.offerToNprApps === 'boolean' ? given.offerToNprApps : defaults.offerToNprApps }
  return data
}

/** Queues the sending job for a WUWF story that is, or was until this save, published. The job reads the live state and decides. */
export const queueCdsSync: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  // A bulk save (the importer, a repair, the shows move) sets `disableEmbedding`; it is not an editor's act and queues nothing here either.
  if (req.context.disableCdsSync || req.context.disableEmbedding) return doc
  const live = doc._status === 'published' || previousDoc?._status === 'published'
  // A story that was never WUWF's and never sent needs nothing; one that changed source after being sent still needs taking down.
  const wasWuwf = (previousDoc?.source ?? doc.source ?? 'wuwf') === 'wuwf' || (doc.source ?? 'wuwf') === 'wuwf'
  if (!live || !wasWuwf) return doc
  try {
    await req.payload.jobs.queue({ task: CDS_TASK, queue: CDS_QUEUE, input: { postId: String(doc.id), documentId: null }, req })
  } catch (error) {
    // The daily sweep finds what this missed.
    req.payload.logger.error(`Story ${doc.id} was saved but its NPR network update was not queued (${error instanceof Error ? error.message : 'unknown error'}).`)
  }
  return doc
}

/** Before a story is deleted, queues taking its document down, carrying the document id (the story will not be there to read). */
export const queueCdsDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  if (req.context.disableCdsSync) return
  try {
    const found = await req.payload.find({ collection: 'cds-deliveries', where: { post: { equals: id } }, limit: 1, depth: 0, overrideAccess: true, req })
    const delivery = found.docs[0] as { documentId?: string | null; status?: string } | undefined
    if (!delivery?.documentId || !['sent', 'failed', 'pending'].includes(delivery.status ?? '')) return
    await req.payload.jobs.queue({ task: CDS_TASK, queue: CDS_QUEUE, input: { postId: String(id), documentId: delivery.documentId }, req })
  } catch (error) {
    req.payload.logger.error(`Story ${id} is being deleted but taking its NPR network document down was not queued (${error instanceof Error ? error.message : 'unknown error'}).`)
  }
}
