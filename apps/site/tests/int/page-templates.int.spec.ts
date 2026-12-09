// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { loadRecordPage } from '@/lib/page-templates/load'
import { loadRecordPages } from '@/lib/page-templates/states-load'

// Templates (`PAGE-BLOCKS.md` → Templates): a page in a template set either names one record (its own page) or none (the set's template). One template per set, one page per
// record, no address of its own, sections below the list only on a section's or topic's page; a record is drawn with its own page, else the template, else (null) its coded page.

const run = Date.now().toString(36)
let payload: Payload
const made: Array<{ collection: 'pages' | 'categories' | 'productions'; id: number | string }> = []
const ctx = { disableRevalidate: true, disableEmbedding: true }
let topicA: number | string
let topicB: number | string

const make = async (key: string, extra: Record<string, unknown> = {}) => {
  const page = await payload.create({
    collection: 'pages',
    draft: false,
    overrideAccess: true,
    context: ctx,
    data: { template: 'sections', pageSet: 'topic', sections: [], title: `Template ${key} ${run}`, slug: `template-${key}-${run}`, _status: 'published', ...extra } as never,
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

  it('keeps the sections below the list on a topic\'s page and drops them on any other', async () => {
    const below = [{ blockType: 'sectionText', hidden: false, tone: 'plain' }]
    const topicPage = await make('below', { topic: topicB, sectionsBelow: below, _status: 'draft' })
    expect((topicPage as { sectionsBelow?: unknown[] }).sectionsBelow).toHaveLength(1)
    const person = await payload.create({
      collection: 'pages',
      draft: true,
      overrideAccess: true,
      context: ctx,
      data: { template: 'sections', pageSet: 'person', sections: [], sectionsBelow: below, title: `Template person ${run}`, slug: `template-person-${run}`, _status: 'draft' } as never,
    })
    made.push({ collection: 'pages', id: person.id })
    expect((person as { sectionsBelow?: unknown[] }).sectionsBelow ?? []).toHaveLength(0)
  })

  it('lets only a publisher change a template; an editor edits a record\'s own page', async () => {
    const editor = { id: 1, collection: 'users', email: 'e@wuwf.org', roles: ['editor'] } as never
    const publisher = { id: 2, collection: 'users', email: 'p@wuwf.org', roles: ['editor', 'publisher'] } as never
    const template = (await loadRecordPage('topic', topicB, false))!
    expect(template.topic ?? null).toBeNull()
    await expect(payload.update({ collection: 'pages', id: template.id, draft: true, overrideAccess: false, user: editor, context: ctx, data: { title: `Edited ${run}` } as never })).rejects.toThrow()
    await expect(
      payload.create({ collection: 'pages', draft: true, overrideAccess: false, user: editor, context: ctx, data: { template: 'sections', pageSet: 'topic', sections: [], title: `Editor template ${run}`, slug: `editor-template-${run}`, _status: 'draft' } as never }),
    ).rejects.toThrow(/Only a publisher can change the topic template/)
    const own = await payload.create({ collection: 'pages', draft: true, overrideAccess: false, user: editor, context: ctx, data: { template: 'sections', pageSet: 'topic', topic: topicB, sections: [], title: `Editor own ${run}`, slug: `editor-own-${run}`, _status: 'draft' } as never })
    made.push({ collection: 'pages', id: own.id })
    const edited = await payload.update({ collection: 'pages', id: own.id, draft: true, overrideAccess: false, user: editor, context: ctx, data: { title: `Editor own edited ${run}` } as never })
    expect(edited.title).toBe(`Editor own edited ${run}`)
    const byPublisher = await payload.update({ collection: 'pages', id: template.id, draft: true, overrideAccess: false, user: publisher, context: ctx, data: { title: template.title } as never })
    expect(byPublisher.id).toBe(template.id)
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

  it('keeps a page on its record: an own page cannot be moved to another record, nor the template turned into one', async () => {
    const editor = { id: 1, collection: 'users', email: 'e@wuwf.org', roles: ['editor', 'publisher'] } as never
    const own = (await loadRecordPage('topic', topicA, false))!
    const moved = await payload.update({ collection: 'pages', id: own.id, draft: true, overrideAccess: false, user: editor, context: ctx, data: { topic: topicB } as never })
    const topic = moved.topic as { id?: unknown } | number | string | null
    expect(topic && typeof topic === 'object' ? topic.id : topic).toBe(topicA)
  })

  it('gives a show one page: never an own page beside a home page in another set, nor the other way round', async () => {
    const show = async (key: string) => {
      const p = await payload.create({ collection: 'productions', overrideAccess: true, context: ctx, data: { title: `Template show ${key} ${run}`, slug: `template-show-${key}-${run}`, path: `/shows/template-show-${key}-${run}`, kind: 'original' } as never })
      made.push({ collection: 'productions', id: p.id })
      return p.id
    }
    const hub = await show('hub')
    const plain = await show('plain')
    const page = async (data: Record<string, unknown>) => {
      const p = await payload.create({ collection: 'pages', draft: false, overrideAccess: true, context: ctx, data: { template: 'sections', sections: [], _status: 'published', ...data } as never })
      made.push({ collection: 'pages', id: p.id })
      return p
    }
    const home = await page({ title: `Hub home ${run}`, slug: `hub-home-${run}`, pageSet: 'unearthing', show: hub, isShowHome: true })
    await expect(page({ title: `Hub own ${run}`, slug: `hub-own-${run}`, pageSet: 'show', show: hub })).rejects.toThrow(/already shows its home page/)
    await page({ title: `Plain own ${run}`, slug: `plain-own-${run}`, pageSet: 'show', show: plain })
    await expect(page({ title: `Plain home ${run}`, slug: `plain-home-${run}`, pageSet: 'unearthing', show: plain, isShowHome: true })).rejects.toThrow(/already has its own page in Show pages/)
    const states = await loadRecordPages(payload, 'show')
    expect(states.rows.find((r) => r.id === hub)).toMatchObject({ state: 'home', page: { id: home.id, setName: 'Unearthing Florida' } })
    expect(states.rows.find((r) => r.id === plain)?.state).toBe('own')
  })
})
