import { describe, expect, it } from 'vitest'

import { owesWork, RetryableCdsError, syncOne, type Delivery, type DeliveryUpdate, type OutboundDeps } from './sync'
import { sweep, type SweepStore } from './sweep'
import type { SyncInput } from './sync'
import type { CdsWriter } from './writer'

const config = { serviceId: 's123', documentPrefix: 'wuwf', siteOrigin: 'https://www.wuwf.org', organizationApi: 'https://stage-organization.api.npr.org' }

const post = (over: Record<string, unknown> = {}) => ({
  id: 42,
  _status: 'published',
  title: 'County approves the bay plan',
  dek: 'The vote was 4-1.',
  path: '/local-news/2026-12-10/county-approves',
  source: 'wuwf',
  format: 'web',
  publishedAt: '2026-12-10T20:05:00.000Z',
  contributors: [{ id: 1, name: 'Sandra Averhart' }],
  content: { root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'Words.' }] }] } },
  distribution: { share: true, offerToNprApps: false },
  ...over,
})

function harness(opts: { post?: unknown; delivery?: Delivery | null; status?: number; mode?: OutboundDeps['mode'] } = {}) {
  const saved: { postId: string | null; update: DeliveryUpdate }[] = []
  const calls: string[] = []
  const writer: CdsWriter = {
    async put(id) {
      calls.push(`PUT ${id}`)
      return { ok: (opts.status ?? 201) < 300, status: opts.status ?? 201 }
    },
    async delete(id) {
      calls.push(`DELETE ${id}`)
      return { ok: (opts.status ?? 204) < 300, status: opts.status ?? 204 }
    },
    async held(ids) {
      calls.push(`GET ${ids.join(',')}`)
      return { ok: true, status: 200, held: new Set(ids) }
    },
  }
  const deps: OutboundDeps = {
    mode: opts.mode ?? 'send',
    config,
    writer,
    build: { toPicture: () => null, sanitizeHtml: (h) => h },
    now: () => new Date('2026-12-10T21:00:00Z'),
    store: {
      loadPost: async () => (opts.post === undefined ? post() : opts.post),
      loadDelivery: async () => opts.delivery ?? null,
      saveDelivery: async (postId, _existing, update) => {
        saved.push({ postId, update })
      },
    },
  }
  return { deps, saved, calls }
}

describe('keeping one story in step with CDS', () => {
  it('does nothing at all when sending is off', async () => {
    const h = harness({ mode: 'off' })
    expect(await syncOne({ postId: '42', documentId: null }, h.deps)).toEqual({ outcome: 'off', documentId: null })
    expect(h.calls).toEqual([])
    expect(h.saved).toEqual([])
  })

  it('in a trial run builds, checks and records the document, and sends nothing', async () => {
    const h = harness({ mode: 'dryRun' })
    const r = await syncOne({ postId: '42', documentId: null }, h.deps)
    expect(r).toEqual({ outcome: 'dry-run', documentId: 'wuwf-42' })
    expect(h.calls).toEqual([])
    expect(h.saved[0].update).toMatchObject({ status: 'dry-run', documentId: 'wuwf-42' })
    expect((h.saved[0].update.document as { owners: unknown }).owners).toEqual([{ href: 'https://stage-organization.api.npr.org/v4/services/s123' }])
  })

  it('sends a shared story, and does not send it again unchanged', async () => {
    const h = harness()
    expect((await syncOne({ postId: '42', documentId: null }, h.deps)).outcome).toBe('sent')
    expect(h.calls).toEqual(['PUT wuwf-42'])
    const hash = h.saved.at(-1)!.update.lastSentHash ?? null
    const again = harness({ delivery: { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash } })
    expect((await syncOne({ postId: '42', documentId: null }, again.deps)).outcome).toBe('unchanged')
    expect(again.calls).toEqual([])
    // The sweep found it missing from CDS: send it again although it has not changed.
    expect((await syncOne({ postId: '42', documentId: null, force: true }, again.deps)).outcome).toBe('sent')
    expect(again.calls).toEqual(['PUT wuwf-42'])
  })

  it('takes a sent story down when it is unpublished or sharing is turned off', async () => {
    const h = harness({ post: post({ distribution: { share: false } }), delivery: { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: 'x' } })
    expect((await syncOne({ postId: '42', documentId: null }, h.deps)).outcome).toBe('removed')
    expect(h.calls).toEqual(['DELETE wuwf-42'])
    expect(h.saved[0].update.status).toBe('removed')
  })

  it('takes a deleted story\'s document down by the id the hook carried; a 404 means it is already gone', async () => {
    const h = harness({ post: null, status: 404, delivery: { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: 'x' } })
    expect((await syncOne({ postId: '42', documentId: 'wuwf-42' }, h.deps)).outcome).toBe('removed')
    expect(h.calls).toEqual(['DELETE wuwf-42'])
  })

  it('records a refusal for staff, and retries a server error', async () => {
    const refused = harness({ status: 400 })
    expect((await syncOne({ postId: '42', documentId: null }, refused.deps)).outcome).toBe('refused')
    expect(refused.saved.at(-1)!.update).toMatchObject({ status: 'failed' })
    expect(refused.saved.at(-1)!.update.message).toContain('400')
    const down = harness({ status: 503 })
    await expect(syncOne({ postId: '42', documentId: null }, down.deps)).rejects.toBeInstanceOf(RetryableCdsError)
  })

  it('never sends a story that is not WUWF\'s own, and tells staff why a WUWF story is not shared', async () => {
    const npr = harness({ post: post({ source: 'npr' }) })
    expect((await syncOne({ postId: '42', documentId: null }, npr.deps)).outcome).toBe('not-eligible')
    expect(npr.calls).toEqual([])
    expect(npr.saved).toEqual([])
    const members = harness({ post: post({ membersOnly: true }) })
    expect((await syncOne({ postId: '42', documentId: null }, members.deps)).outcome).toBe('not-eligible')
    expect(members.saved[0].update.message).toContain('Members-only')
  })

  it('waits, without failing, when there is no write key or no settings', async () => {
    const noKey = harness()
    noKey.deps.writer = null
    expect((await syncOne({ postId: '42', documentId: null }, noKey.deps)).outcome).toBe('no-key')
    expect(noKey.saved[0].update.status).toBe('pending')
    const noConfig = harness()
    noConfig.deps.config = null
    expect((await syncOne({ postId: '42', documentId: null }, noConfig.deps)).outcome).toBe('not-configured')
  })
})

describe('what the record says CDS may hold', () => {
  it('records the attempt before the first send, so a lost answer still leaves a trace to take down', async () => {
    const h = harness()
    h.deps.writer = { ...h.deps.writer!, put: async () => { throw new Error('timeout') } }
    await expect(syncOne({ postId: '42', documentId: null }, h.deps)).rejects.toThrow('timeout')
    expect(h.saved).toEqual([{ postId: '42', update: { documentId: 'wuwf-42', status: 'pending', message: 'Sending to NPR.' } }])
    // And pending is a status the take-down honours.
    const later = harness({ post: post({ distribution: { share: false } }), delivery: { id: 1, documentId: 'wuwf-42', status: 'pending', lastSentHash: null } })
    expect((await syncOne({ postId: '42', documentId: null }, later.deps)).outcome).toBe('removed')
    expect(later.calls).toEqual(['DELETE wuwf-42'])
  })

  it('never lets a trial run overwrite a record of what was really sent', async () => {
    const sent: Delivery = { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: 'real' }
    const changed = harness({ mode: 'dryRun', post: post({ title: 'A new headline' }), delivery: sent })
    expect((await syncOne({ postId: '42', documentId: null }, changed.deps)).outcome).toBe('dry-run')
    expect(changed.saved[0].update.status).toBeUndefined()
    expect(changed.saved[0].update.lastSentHash).toBeUndefined()
    expect(changed.saved[0].update.message).toMatch(/^Trial run/)
    const unpublished = harness({ mode: 'dryRun', post: post({ _status: 'draft' }), delivery: sent })
    await syncOne({ postId: '42', documentId: null }, unpublished.deps)
    expect(unpublished.saved[0].update.status).toBeUndefined()
    const deleted = harness({ mode: 'dryRun', post: null, delivery: sent })
    await syncOne({ postId: '42', documentId: 'wuwf-42' }, deleted.deps)
    expect(deleted.saved[0].update.status).toBeUndefined()
    // Back to sending, the real record still says CDS holds the document, so the take-down happens.
    const back = harness({ post: post({ _status: 'draft' }), delivery: sent })
    expect((await syncOne({ postId: '42', documentId: null }, back.deps)).outcome).toBe('removed')
  })
})

describe('the daily sweep', () => {
  const sentHash = async () => {
    const h = harness()
    await syncOne({ postId: '42', documentId: null }, h.deps)
    return h.saved.at(-1)!.update.lastSentHash ?? null
  }

  it('says a story is in step only when what was last sent is what would be sent now', async () => {
    const h = harness()
    const hash = await sentHash()
    expect(owesWork(post(), null, h.deps)).toBe(true)
    expect(owesWork(post(), { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash }, h.deps)).toBe(false)
    expect(owesWork(post({ title: 'County approves the bay plan, 4-1' }), { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash }, h.deps)).toBe(true)
    // In a trial run a real record is left alone, so it is matched as it stands; with no real record, the trial's own is matched.
    expect(owesWork(post(), { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash }, harness({ mode: 'dryRun' }).deps)).toBe(false)
    expect(owesWork(post(), { id: 1, documentId: 'wuwf-42', status: 'dry-run', lastSentHash: hash }, harness({ mode: 'dryRun' }).deps)).toBe(false)
    expect(owesWork(post(), { id: 1, documentId: 'wuwf-42', status: 'dry-run', lastSentHash: 'older' }, harness({ mode: 'dryRun' }).deps)).toBe(true)
    // Left the rules after it was sent: a take-down is owed. Never sent and not eligible: nothing.
    expect(owesWork(post({ membersOnly: true }), { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash }, h.deps)).toBe(true)
    expect(owesWork(post({ membersOnly: true }), null, h.deps)).toBe(false)
    expect(owesWork(post(), null, harness({ mode: 'off' }).deps)).toBe(false)
  })

  function store(over: Partial<{ candidates: string[]; orphans: string[]; sent: { postId: string; documentId: string }[] }> = {}) {
    const queued: SyncInput[] = []
    const s: SweepStore = {
      async *candidates() {
        yield* over.candidates ?? []
      },
      orphans: async () => over.orphans ?? [],
      async *sent() {
        if (over.sent?.length) yield over.sent
      },
      queue: async (input) => {
        queued.push(input)
      },
    }
    return { s, queued }
  }

  it('queues what is owed, the take-down of a deleted story, and a document CDS no longer holds', async () => {
    const hash = await sentHash()
    const h = harness({ delivery: { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash } })
    h.deps.writer = { ...h.deps.writer!, held: async (ids) => ({ ok: true, status: 200, held: new Set(ids.filter((id) => id !== 'wuwf-43')) }) }
    const { s, queued } = store({ candidates: ['42'], orphans: ['wuwf-7'], sent: [{ postId: '42', documentId: 'wuwf-42' }, { postId: '43', documentId: 'wuwf-43' }] })
    const result = await sweep(h.deps, s)
    expect(queued).toEqual([
      { postId: 'deleted:wuwf-7', documentId: 'wuwf-7' },
      { postId: '43', documentId: null, force: true },
    ])
    expect(result).toEqual({ status: 'swept', checked: 1, queued: 2, orphans: 1, missing: 1, heldCheck: 'done' })
  })

  it('sends nothing again when CDS cannot say what it holds, and does nothing while sharing is off', async () => {
    const h = harness()
    h.deps.writer = { ...h.deps.writer!, held: async () => ({ ok: false, status: 503 }) }
    const { s, queued } = store({ sent: [{ postId: '43', documentId: 'wuwf-43' }] })
    expect(await sweep(h.deps, s)).toMatchObject({ heldCheck: 'failed', missing: 0 })
    expect(queued).toEqual([])
    expect(await sweep(harness({ mode: 'off' }).deps, store({ candidates: ['42'] }).s)).toEqual({ status: 'off' })
  })

  it('does not ask CDS anything in a trial run', async () => {
    const h = harness({ mode: 'dryRun' })
    const { s } = store({ sent: [{ postId: '43', documentId: 'wuwf-43' }] })
    expect(await sweep(h.deps, s)).toMatchObject({ heldCheck: 'skipped' })
    expect(h.calls).toEqual([])
  })
})
