// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { nprChecklistEndpoint } from '@/collections/Posts/nprChecklistEndpoint'
import { CDS_QUEUE } from '@/lib/network/outbound/queue'

// Sharing a story with public radio, against a real database and no network: the story's hooks set the defaults, stamp the reader-visible
// change time and queue one waiting job per story; the job, in a trial run, records the document it would send in `cds-deliveries` and never
// saves the story; unpublishing queues the take-down. Nothing is sent: the settings say trial run, and there is no write key.

type Doc = { id: number; [key: string]: unknown }

const run = Date.now().toString(36)
let payload: Payload
let section: number | string
const cleanup: { collection: string; id: number | string }[] = []
// An editor's save: `disableEmbedding` marks a bulk save, which queues nothing (and there is no provider key here, so nothing is embedded).
const ctx = { disableRevalidate: true }
let savedSettings: Record<string, unknown> | null = null

const para = (text: string) => ({ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, children: [{ type: 'text', version: 1, text, format: 0, mode: 'normal', style: '', detail: 0 }] })
const body = (text: string) => ({ root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: [para(text)] } })

async function story(data: Record<string, unknown> = {}): Promise<Doc> {
  const doc = (await payload.create({
    collection: 'posts',
    overrideAccess: true,
    context: ctx,
    data: { title: `Bay plan ${run}`, dek: 'The vote was 4-1.', content: body('The county voted.'), section, source: 'wuwf', _status: 'published', publishedAt: '2090-01-02T12:00:00.000Z', ...data } as never,
  })) as unknown as Doc
  cleanup.push({ collection: 'posts', id: doc.id })
  return doc
}

const waiting = async (postId: number) =>
  (await payload.find({ collection: 'payload-jobs', where: { and: [{ queue: { equals: CDS_QUEUE } }, { completedAt: { exists: false } }, { 'input.postId': { equals: String(postId) } }] }, limit: 50, depth: 0, overrideAccess: true })).docs

// Other test files publish stories too and leave their own waiting jobs in the queue, so run this story's jobs by id, not the queue's oldest.
const runFor = async (postId: number) => {
  for (const job of await waiting(postId)) await payload.jobs.runByID({ id: job.id })
}

const delivery = async (postId: number) =>
  (await payload.find({ collection: 'cds-deliveries', where: { post: { equals: postId } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as unknown as Doc | undefined

beforeAll(async () => {
  payload = await getPayload({ config: await config })
  const { ensureTestSection } = await import('../helpers/section')
  section = await ensureTestSection(payload)
  savedSettings = (await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })) as unknown as Record<string, unknown>
  await payload.updateGlobal({ slug: 'site-settings', overrideAccess: true, context: ctx, data: { cds: { outbound: 'dryRun', serviceId: 's123', documentPrefix: 'wuwf' } } as never })
  delete process.env.NPR_CDS_WRITE_TOKEN
  process.env.CDS_SITE_ORIGIN = 'https://www.wuwf.org'
}, 90_000)

afterAll(async () => {
  await payload.delete({ collection: 'payload-jobs', where: { queue: { equals: CDS_QUEUE } }, overrideAccess: true }).catch(() => undefined)
  for (const c of [...cleanup].reverse()) {
    await payload.delete({ collection: 'cds-deliveries', where: { post: { equals: c.id } }, overrideAccess: true }).catch(() => undefined)
    await payload.delete({ collection: c.collection as never, id: c.id, overrideAccess: true, context: { ...ctx, disableCdsSync: true } }).catch(() => undefined)
  }
  await payload.updateGlobal({ slug: 'site-settings', overrideAccess: true, context: ctx, data: { cds: (savedSettings?.cds as object) ?? { outbound: 'off' } } as never })
  delete process.env.CDS_SITE_ORIGIN
})

describe('sharing a story with public radio', () => {
  it('starts on for WUWF\'s own reporting and off for a members-only story, and stamps the change time', async () => {
    const own = await story()
    expect(own.distribution).toMatchObject({ share: true, offerToNprApps: true })
    expect(typeof own.editorialModifiedAt).toBe('string')
    const members = await story({ membersOnly: true, title: `Members ${run}` })
    expect((members.distribution as { share: boolean }).share).toBe(false)
  })

  it('moves the change time only when a reader would see the change', async () => {
    const doc = await story({ title: `Stamp ${run}` })
    const first = doc.editorialModifiedAt as string
    await new Promise((r) => setTimeout(r, 20))
    const quiet = (await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, data: { noPlacements: true } as never })) as unknown as Doc
    expect(quiet.editorialModifiedAt).toBe(first)
    const loud = (await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, data: { title: `Stamp changed ${run}` } as never })) as unknown as Doc
    expect(Date.parse(loud.editorialModifiedAt as string)).toBeGreaterThan(Date.parse(first))
  })

  it('leaves one waiting job per story however many saves, and the trial run records the document without saving the story', async () => {
    const doc = await story({ title: `Queue ${run}` })
    await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, data: { dek: 'Second.' } as never })
    await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, data: { dek: 'Third.' } as never })
    expect(await waiting(doc.id)).toHaveLength(1)

    const before = (await payload.findByID({ collection: 'posts', id: doc.id, depth: 0, overrideAccess: true })) as unknown as Doc
    await runFor(doc.id)
    const after = (await payload.findByID({ collection: 'posts', id: doc.id, depth: 0, overrideAccess: true })) as unknown as Doc
    expect(after.updatedAt).toBe(before.updatedAt)

    const row = await delivery(doc.id)
    expect(row).toMatchObject({ status: 'dry-run', documentId: `wuwf-${doc.id}` })
    const sent = row!.document as Record<string, unknown>
    expect(sent.teaser).toBe('Third.')
    expect(sent.webPages).toEqual([{ href: `https://www.wuwf.org${after.path}`, rels: ['canonical'] }])
    expect(sent.owners).toEqual([{ href: 'https://stage-organization.api.npr.org/v4/services/s123' }])
  })

  it('queues the take-down when a story is unpublished, and the trial run says it would take it down', async () => {
    const doc = await story({ title: `Unpublish ${run}` })
    await runFor(doc.id)
    await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, data: { _status: 'draft' } as never })
    expect(await waiting(doc.id)).toHaveLength(1)
    await runFor(doc.id)
    const row = await delivery(doc.id)
    expect(row?.status).toBe('not-eligible')
  })

  it('does nothing for a story from NPR', async () => {
    const doc = await story({ source: 'npr', title: `From NPR ${run}` })
    await runFor(doc.id)
    expect(await delivery(doc.id)).toBeUndefined()
  })

  it('gives the editor the checklist for the story as last saved, and refuses staff who cannot edit stories', async () => {
    const doc = await story({ title: `Checklist ${run}` })
    await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: ctx, draft: true, data: { dek: 'x'.repeat(171) } as never })
    const as = (role: string) => ({ id: 1, collection: 'users', email: `${role}@wuwf.org`, roles: [role] })
    const call = (role: string) =>
      nprChecklistEndpoint.handler({ user: as(role), payload, url: `http://localhost/api/posts/npr-checklist?id=${doc.id}` } as never) as Promise<Response>

    expect((await call('sponsorship')).status).toBe(403)
    const res = await call('editor')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.mode).toBe('dryRun')
    expect(body.checklist.notShared).toBeNull()
    // The draft's long teaser, not the published one, is what the editor is told about.
    expect(body.checklist.headlines.find((c: { key: string }) => c.key === 'teaser').ok).toBe(false)
    expect(body.checklist.listening).toBeNull()
    expect(JSON.stringify(body)).not.toContain('"document"')
  })

  it('the daily sweep queues what a bulk save left behind, and nothing for a story in step', async () => {
    const { outboundDeps, payloadSweepStore } = await import('@/lib/network/outbound/payload-store')
    const { sweep } = await import('@/lib/network/outbound/sweep')
    const doc = await story({ title: `Sweep ${run}` })
    await runFor(doc.id)
    expect(await delivery(doc.id)).toMatchObject({ status: 'dry-run' })

    const before = await sweep(await outboundDeps(payload), payloadSweepStore(payload))
    expect(before.status).toBe('swept')
    expect(await waiting(doc.id)).toHaveLength(0)

    // A bulk save (the importer, a repair) queues nothing; the sweep finds the change.
    await payload.update({ collection: 'posts', id: doc.id, overrideAccess: true, context: { ...ctx, disableEmbedding: true }, data: { dek: 'Changed in bulk.' } as never })
    expect(await waiting(doc.id)).toHaveLength(0)
    await sweep(await outboundDeps(payload), payloadSweepStore(payload))
    expect(await waiting(doc.id)).toHaveLength(1)
    await runFor(doc.id)
    expect(((await delivery(doc.id))!.document as Record<string, unknown>).teaser).toBe('Changed in bulk.')
  })

  it('reads an uploaded MP3\'s length, and keeps a length the editor typed', async () => {
    // 100 silent frames of MPEG-1 Layer III, 128 kbps, 44.1 kHz: 2.6 seconds.
    const frame = Buffer.alloc(417)
    frame.set([0xff, 0xfb, 0x90, 0x00])
    const data = Buffer.concat(Array.from({ length: 100 }, () => frame))
    const file = { data, mimetype: 'audio/mpeg', name: `length-${run}.mp3`, size: data.length }
    const read = (await payload.create({ collection: 'audio', overrideAccess: true, file, data: { title: `Length ${run}` } as never })) as unknown as Doc
    cleanup.push({ collection: 'audio', id: read.id })
    expect(read.durationSeconds).toBe(2.6)
    const typed = (await payload.create({ collection: 'audio', overrideAccess: true, file: { ...file, name: `typed-${run}.mp3` }, data: { title: `Typed ${run}`, durationSeconds: 3 } as never })) as unknown as Doc
    cleanup.push({ collection: 'audio', id: typed.id })
    expect(typed.durationSeconds).toBe(3)
  })
})
