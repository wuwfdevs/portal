import { describe, expect, it } from 'vitest'

import { RetryableCdsError, syncOne, type Delivery, type DeliveryUpdate, type OutboundDeps } from './sync'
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
    const hash = h.saved[0].update.lastSentHash ?? null
    const again = harness({ delivery: { id: 1, documentId: 'wuwf-42', status: 'sent', lastSentHash: hash } })
    expect((await syncOne({ postId: '42', documentId: null }, again.deps)).outcome).toBe('unchanged')
    expect(again.calls).toEqual([])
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
    expect(refused.saved[0].update).toMatchObject({ status: 'failed' })
    expect(refused.saved[0].update.message).toContain('400')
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
