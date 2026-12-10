import { owesWork, type OutboundDeps, type SyncInput } from './sync'
import { HELD_BATCH } from './writer'

/**
 * The daily sweep (`CDS-DISTRIBUTION.md`, sections 3 and 6): what the story hooks missed. Orchestration only; the database is injected.
 *
 * 1. Every candidate story (WUWF's own and published, or with a delivery that says CDS may hold it) is compared with what was last sent or
 *    recorded (`owesWork`): a story whose picture or audio record changed, a job that failed for good, a hook that could not queue, a story
 *    that left the rules (made members-only by a bulk save). Each difference queues the ordinary `cdsSync` job; the sweep writes nothing itself.
 * 2. A delivery whose story was deleted, with a document CDS may still hold, queues the take-down by its document id.
 * 3. When the station is sending, it asks CDS which of our sent documents it still holds; one that is gone is sent again (`force`).
 *
 * Nothing happens while sharing is off or the Site settings lack the service id and prefix.
 */

export type SentDocument = { postId: string; documentId: string }

export interface SweepStore {
  /** Post ids worth checking, each once. */
  candidates(): AsyncIterable<string>
  /** Deliveries whose story no longer exists and whose document CDS may hold. */
  orphans(): Promise<string[]>
  /** Our sent documents, in batches of at most `HELD_BATCH`. */
  sent(): AsyncIterable<SentDocument[]>
  queue(input: SyncInput): Promise<void>
}

export type SweepResult =
  | { status: 'off' | 'not-configured' }
  | { status: 'swept'; checked: number; queued: number; orphans: number; missing: number; heldCheck: 'done' | 'skipped' | 'failed' }

export async function sweep(deps: OutboundDeps, store: SweepStore): Promise<SweepResult> {
  if (deps.mode === 'off') return { status: 'off' }
  if (!deps.config) return { status: 'not-configured' }

  const queued = new Set<string>()
  let checked = 0
  for await (const postId of store.candidates()) {
    checked += 1
    const post = await deps.store.loadPost(postId)
    if (!post) continue
    const delivery = await deps.store.loadDelivery({ postId })
    if (!owesWork(post, delivery, deps)) continue
    await store.queue({ postId, documentId: null })
    queued.add(postId)
  }

  const orphans = await store.orphans()
  for (const documentId of orphans) await store.queue({ postId: `deleted:${documentId}`, documentId })

  let missing = 0
  let heldCheck: 'done' | 'skipped' | 'failed' = 'skipped'
  if (deps.mode === 'send' && deps.writer) {
    heldCheck = 'done'
    for await (const batch of store.sent()) {
      const ask = batch.slice(0, HELD_BATCH)
      const answer = await deps.writer.held(ask.map((d) => d.documentId))
      if (!answer.ok) {
        // Not knowing is not the same as missing: send nothing again on a refusal or an outage.
        heldCheck = 'failed'
        break
      }
      for (const doc of ask) {
        if (answer.held.has(doc.documentId) || queued.has(doc.postId)) continue
        await store.queue({ postId: doc.postId, documentId: null, force: true })
        queued.add(doc.postId)
        missing += 1
      }
    }
  }

  return { status: 'swept', checked, queued: queued.size + orphans.length, orphans: orphans.length, missing, heldCheck }
}
