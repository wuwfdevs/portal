import { buildDocument, documentIdFor, type BuildOptions } from './document'
import { desiredAction, nprChecklist, type CdsState } from './eligibility'
import { documentHash } from './hash'
import type { OutboundMode } from './queue'
import { storyOf } from './shape'
import type { OutboundConfig } from './types'
import { schemaProblems } from './validate'
import type { CdsWriter } from './writer'

/**
 * Brings one story's CDS document in step with the story (`CDS-DISTRIBUTION.md`, sections 3 and 6). Orchestration only: the database and CDS
 * are injected (`syncOne.test.ts` runs it with neither). The sending job calls it; so will the daily sweep.
 *
 * - Mode `off`: nothing is read or written.
 * - Mode `dryRun`: the document is built and checked against NPR's schemas, and the delivery records what would be sent. Nothing reaches CDS.
 * - Mode `send`: the same, then `PUT` or `DELETE`. An unchanged document is not sent again. A refusal (4xx) is recorded for staff; a server
 *   error or a timeout throws, so the job retries it.
 */

export type Delivery = {
  id?: number | string
  documentId: string | null
  status: CdsState['status']
  lastSentHash: string | null
}

export type DeliveryUpdate = {
  documentId?: string | null
  /** Left out by a trial run over a real record: the status says what CDS may hold, and a trial changes nothing there. */
  status?: NonNullable<CdsState['status']>
  lastSentAt?: string
  lastSentHash?: string | null
  message: string | null
  document?: unknown
}

export interface OutboundStore {
  /** The story as stored, published state at depth 2, or null when it no longer exists. */
  loadPost(postId: string): Promise<unknown | null>
  loadDelivery(where: { postId: string } | { documentId: string }): Promise<Delivery | null>
  saveDelivery(postId: string | null, existing: Delivery | null, update: DeliveryUpdate): Promise<void>
}

export type OutboundDeps = {
  mode: OutboundMode
  /** Null when the Site settings lack WUWF's service ID or the document prefix. */
  config: OutboundConfig | null
  /** Null when there is no write key; required only to send. */
  writer: CdsWriter | null
  store: OutboundStore
  build: BuildOptions
  now?: () => Date
}

export type OutboundResult =
  | { outcome: 'off' | 'not-configured' | 'unchanged' | 'not-eligible' | 'dry-run' | 'sent' | 'removed' | 'refused' | 'invalid' | 'no-key' | 'nothing'; documentId: string | null }

/** Thrown for an answer worth retrying (a server error, a timeout). The job's retries take it from there. */
export class RetryableCdsError extends Error {}

/** Statuses that record what really happened in CDS. A trial run never overwrites them (or the hash that goes with `sent`). */
const REAL: ReadonlyArray<CdsState['status']> = ['sent', 'failed', 'pending', 'removed']

/** What a trial run records: over a real record only its words and the document it would send; otherwise the trial's own status. */
function trialUpdate(delivery: Delivery | null, update: DeliveryUpdate): DeliveryUpdate {
  if (!delivery || !REAL.includes(delivery.status)) return update
  return { message: update.message, ...(update.document !== undefined ? { document: update.document } : {}) }
}

const summarise = (items: string[], max = 5) => (items.length > max ? [...items.slice(0, max), `and ${items.length - max} more`] : items).join('; ')

function refusal(status: number): string {
  if (status === 401 || status === 403) return `NPR refused the write key (${status}). Check the key and that its document prefix and services match the Site settings.`
  return `NPR refused the document (${status}). Check the story; the trial-run document is kept below for comparison.`
}

/** What the sweep (`sweep.ts`) and the job hand in: the story, the id a delete carried, and `force` to send an unchanged document again. */
export type SyncInput = { postId: string; documentId: string | null; force?: boolean }

export async function syncOne(input: SyncInput, deps: OutboundDeps): Promise<OutboundResult> {
  if (deps.mode === 'off') return { outcome: 'off', documentId: null }
  const now = (deps.now ?? (() => new Date()))().toISOString()
  const { store } = deps

  const post = await store.loadPost(input.postId)

  // The story is gone: take its document down, by the id the delete hook carried.
  if (!post) {
    const documentId = input.documentId
    if (!documentId) return { outcome: 'nothing', documentId: null }
    const delivery = await store.loadDelivery({ documentId })
    if (deps.mode === 'dryRun') {
      await store.saveDelivery(null, delivery, trialUpdate(delivery, { status: 'removed', message: 'Trial run: the story was deleted, so its document would be taken down.' }))
      return { outcome: 'dry-run', documentId }
    }
    if (!deps.writer) return { outcome: 'no-key', documentId }
    const res = await deps.writer.delete(documentId)
    if (res.ok || res.status === 404) {
      await store.saveDelivery(null, delivery, { status: 'removed', lastSentAt: now, message: 'The story was deleted; its document was taken down.' })
      return { outcome: 'removed', documentId }
    }
    if (res.status >= 500 || res.status === 429) throw new RetryableCdsError(`NPR CDS answered ${res.status}.`)
    await store.saveDelivery(null, delivery, { status: 'failed', message: refusal(res.status) })
    return { outcome: 'refused', documentId }
  }

  if (!deps.config) return { outcome: 'not-configured', documentId: null }
  const config = deps.config
  let delivery = await store.loadDelivery({ postId: input.postId })
  const story = storyOf(post, { siteOrigin: config.siteOrigin, cdsId: delivery?.documentId ?? null })
  const state: CdsState = { status: delivery?.status ?? null, lastSentHash: delivery?.lastSentHash ?? null }
  const decision = desiredAction(story, state)

  if (decision.action === 'none') {
    // Never sent and not to be sent. A non-WUWF story gets no row at all; a WUWF one is told why.
    if (story.source !== 'wuwf' && !delivery) return { outcome: 'not-eligible', documentId: null }
    if (delivery?.status !== 'not-eligible' || delivery === null) await store.saveDelivery(input.postId, delivery, { status: 'not-eligible', message: decision.reason })
    return { outcome: 'not-eligible', documentId: delivery?.documentId ?? null }
  }

  if (decision.action === 'delete') {
    const documentId = delivery?.documentId ?? documentIdFor(story, config)
    if (deps.mode === 'dryRun') {
      await store.saveDelivery(input.postId, delivery, trialUpdate(delivery, { status: 'not-eligible', message: `Trial run: would take the document down. ${decision.reason}` }))
      return { outcome: 'dry-run', documentId }
    }
    if (!deps.writer) return { outcome: 'no-key', documentId }
    const res = await deps.writer.delete(documentId)
    if (res.ok || res.status === 404) {
      await store.saveDelivery(input.postId, delivery, { status: 'removed', lastSentAt: now, lastSentHash: null, message: `Taken down. ${decision.reason}` })
      return { outcome: 'removed', documentId }
    }
    if (res.status >= 500 || res.status === 429) throw new RetryableCdsError(`NPR CDS answered ${res.status}.`)
    await store.saveDelivery(input.postId, delivery, { status: 'failed', message: refusal(res.status) })
    return { outcome: 'refused', documentId }
  }

  // Write.
  let built
  try {
    built = buildDocument(story, config, deps.build)
  } catch (error) {
    await store.saveDelivery(input.postId, delivery, { status: 'failed', message: error instanceof Error ? error.message : 'The document could not be built.' })
    return { outcome: 'invalid', documentId: null }
  }
  const problems = schemaProblems(built.document)
  if (problems.length) {
    await store.saveDelivery(input.postId, delivery, {
      documentId: built.id,
      status: 'failed',
      message: `Not sent: the document breaks NPR's schemas (${summarise(problems.map((p) => `${p.where} ${p.message}`))}).`,
      document: built.document,
    })
    return { outcome: 'invalid', documentId: built.id }
  }

  const hash = documentHash(built.document)
  // An unchanged document is not sent again, unless the sweep found it missing from CDS (`force`).
  if (deps.mode === 'send' && !input.force && delivery?.status === 'sent' && delivery.lastSentHash === hash) return { outcome: 'unchanged', documentId: built.id }

  const notes = [...built.notes]
  if (story.distribution.offerToNprApps) {
    const { headlines, listening } = nprChecklist(story, built.body.wordCount)
    const missing = headlines.filter((c) => !c.ok).map((c) => c.label.toLowerCase())
    if (missing.length) notes.push(`NPR's local headlines also want: ${missing.join('; ')}.`)
    if (story.audio && listening.some((c) => !c.ok)) notes.push(`The NPR app's listening mix also wants: ${listening.filter((c) => !c.ok).map((c) => c.label.toLowerCase()).join('; ')}.`)
  }
  const message = notes.length ? notes.join(' ') : null

  if (deps.mode === 'dryRun') {
    await store.saveDelivery(input.postId, delivery, trialUpdate(delivery, { documentId: built.id, status: 'dry-run', lastSentHash: hash, message: message ? `Trial run. ${message}` : 'Trial run.', document: built.document }))
    return { outcome: 'dry-run', documentId: built.id }
  }
  if (!deps.writer) {
    await store.saveDelivery(input.postId, delivery, { documentId: built.id, status: 'pending', message: 'Waiting for the site\'s NPR write key.', document: built.document })
    return { outcome: 'no-key', documentId: built.id }
  }
  // Record the attempt first: if NPR takes the document but the answer is lost (a timeout), the record still says CDS may hold it, so a
  // later take-down or the sweep can find it. `pending` keeps the last hash, so an unchanged story is still recognised after a good answer.
  if (delivery?.status !== 'sent' || delivery.documentId !== built.id) {
    await store.saveDelivery(input.postId, delivery, { documentId: built.id, status: 'pending', message: 'Sending to NPR.' })
    delivery = (await store.loadDelivery({ postId: input.postId })) ?? delivery
  }
  const res = await deps.writer.put(built.id, built.document)
  if (res.ok) {
    await store.saveDelivery(input.postId, delivery, { documentId: built.id, status: 'sent', lastSentAt: now, lastSentHash: hash, message, document: built.document })
    return { outcome: 'sent', documentId: built.id }
  }
  if (res.status >= 500 || res.status === 429) throw new RetryableCdsError(`NPR CDS answered ${res.status}.`)
  await store.saveDelivery(input.postId, delivery, { documentId: built.id, status: 'failed', message: refusal(res.status), document: built.document })
  return { outcome: 'refused', documentId: built.id }
}

/**
 * Whether the story owes CDS anything now: the question the daily sweep asks of every candidate, answered without writing anything. True when
 * `syncOne` would change what CDS holds or what the delivery records; false when they are in step (and always when sharing is off).
 */
export function owesWork(post: unknown, delivery: Delivery | null, deps: Pick<OutboundDeps, 'mode' | 'config' | 'build'>): boolean {
  if (deps.mode === 'off' || !deps.config) return false
  const story = storyOf(post, { siteOrigin: deps.config.siteOrigin, cdsId: delivery?.documentId ?? null })
  const decision = desiredAction(story, { status: delivery?.status ?? null, lastSentHash: delivery?.lastSentHash ?? null })
  if (decision.action === 'delete') return true
  if (decision.action === 'none') return delivery !== null && delivery.status !== 'not-eligible' && delivery.status !== 'removed'
  let hash: string
  try {
    hash = documentHash(buildDocument(story, deps.config, deps.build).document)
  } catch {
    // A story that cannot be built is recorded as failed by the job; asking again daily is how a fixed story gets through.
    return true
  }
  // A trial run leaves a real record alone (`trialUpdate`), so over one it is in step when the real record matches.
  const settled = deps.mode === 'send' || (delivery && REAL.includes(delivery.status)) ? 'sent' : 'dry-run'
  return !(delivery?.status === settled && delivery.lastSentHash === hash)
}
