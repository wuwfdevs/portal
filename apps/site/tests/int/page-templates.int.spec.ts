// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { loadRecordPage } from '@/lib/page-templates/load'
import { RECORD_LIST_SLUG } from '@/lib/page-templates/record'

// Templates (`PAGE-BLOCKS.md` → Templates): a page in a template set either names one record (its own page) or none (the set's template). One template per set, one page per
// record, exactly one Record list shown, no address of its own; a record is drawn with its own page, else the template, else (null) its coded page.

const run = Date.now().toString(36)
let payload: Payload
const made: Array<{ collection: 'pages' | 'categories'; id: number | string }> = []
const ctx = { disableRevalidate: true, disableEmbedding: true }
const list = { blockType: RECORD_LIST_SLUG, hidden: false }
let topicA: number | string
let topicB: number | string

const make = async (key: string, extra: Record<string, unknown> = {}) => {
  const page = await payload.create({
    collection: 'pages',
    draft: false,
    overrideAccess: true,
    context: ctx,
    data: { template: 'sections', pageSet: 'topic', sections: [list], title: `Template ${key} ${run}`, slug: `template-${key}-${run}`, _status: 'published', ...extra } as never,
  })
  made.push({ collection: 'pages', id: page.id })
  return page
}

describe('templates', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    // A template left by an earlier, interrupted run would make the set's one template someone else's.
    const stale = await payload.find({ collection: 'pages', where: { and: [{ pageSet: { equals: 'topic' } }, { title: { like: 'Template ' } }] }, limit: 50, depth: 0, overrideAccess: true, draft: true })
    for (const d of stale.docs) await payload.delete({ collection: 'pages', id: d.id, overrideAccess: true, context: ctx })
    for (const key of ['a', 'b']) {
      const t = await payload.create({ collection: 'categories', overrideAccess: true, context: ctx, data: { title: `Template topic ${key} ${run}`, slug: `template-topic-${key}-${run}` } as never })
      made.push({ collection: 'categories', id: t.id })
      if (key === 'a') topicA = t.id
      else topicB = t.id
    }
  }, 60_000)
  afterAll(async () => {
    for (const { collection, id } of [...made].reverse()) await payload.delete({ collection, id, overrideAccess: true, context: ctx }).catch(() => undefined)
  })

  it('draws a record with nothing when the set has no template, so its coded page stays', async () => {
    expect(await loadRecordPage('topic', topicA, false)).toBeNull()
  })

  it('takes the template for every record of its kind, and has no address of its own', async () => {
    const template = await make('t')
    expect(template.path ?? null).toBeNull()
    expect((await loadRecordPage('topic', topicA, false))?.id).toBe(template.id)
    expect((await loadRecordPage('topic', topicB, false))?.id).toBe(template.id)
  })

  it('refuses a second template in the set', async () => {
    await expect(make('t2')).rejects.toThrow(/already has a template/)
  })

  it('takes a record\'s own page over the template, for that record only, and refuses a second one', async () => {
    const own = await make('own', { topic: topicA })
    expect((await loadRecordPage('topic', topicA, false))?.id).toBe(own.id)
    expect((await loadRecordPage('topic', topicB, false))?.title).toBe(`Template t ${run}`)
    await expect(make('own2', { topic: topicA })).rejects.toThrow(/already has its own page/)
  })

  it('refuses to publish a page without exactly one shown Record list, and lets a draft be half made', async () => {
    await expect(make('none', { topic: topicB, sections: [] })).rejects.toThrow(/exactly one Record list/)
    await expect(make('two', { topic: topicB, sections: [list, list] })).rejects.toThrow(/exactly one Record list/)
    await expect(make('hidden', { topic: topicB, sections: [{ ...list, hidden: true }] })).rejects.toThrow(/exactly one Record list/)
    const draft = await make('draft', { topic: topicB, sections: [], _status: 'draft' })
    expect(draft.id).toBeDefined()
  })

  it('drops a record a page outside its set cannot use', async () => {
    const plain = await payload.create({
      collection: 'pages',
      draft: false,
      overrideAccess: true,
      context: ctx,
      data: { template: 'sections', sections: [], title: `Template plain ${run}`, slug: `template-plain-${run}`, topic: topicB, _status: 'published' } as never,
    })
    made.push({ collection: 'pages', id: plain.id })
    expect(plain.topic ?? null).toBeNull()
  })
})
