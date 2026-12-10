import { describe, expect, it } from 'vitest'

import { bodyToParts, safeLinkHref, wordsIn } from './body'
import { storyChecklist } from './checklist'
import { buildDocument, documentIdFor, NPR_APPS_COLLECTION, NPR_APPS_FEATURED_COLLECTION, nprAudioType, recommendUntil } from './document'
import { defaultDistribution, desiredAction, nprChecklist, sendVerdict } from './eligibility'
import { documentHash, stableJson } from './hash'
import type { OutboundConfig, OutboundPicture, OutboundStory } from './types'
import { schemaProblems } from './validate'

// A built document is checked by its JSON shape, so the tests read it loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any

const config: OutboundConfig = {
  serviceId: 's123',
  documentPrefix: 'wuwf',
  siteOrigin: 'https://www.wuwf.org',
  organizationApi: 'https://organization.api.npr.org',
}

const crop = (w: number, h: number, name: string) => ({ url: `https://www.wuwf.org/api/media/file/${name}`, width: w, height: h, mimeType: 'image/jpeg' })

const picture = (id: number, rights: OutboundPicture['rights'] = 'yes'): OutboundPicture => ({
  id,
  alt: 'The bay at dawn',
  credit: 'Jane Doe / WUWF',
  source: null,
  caption: 'Pensacola Bay.',
  rights,
  crops: { standard: crop(1400, 933, `p${id}.jpg`), wide: crop(1200, 675, `p${id}-wide.jpg`), square: crop(1080, 1080, `p${id}-square.jpg`) },
})

const text = (t: string, format = 0) => ({ type: 'text', text: t, format })
const para = (...children: unknown[]) => ({ type: 'paragraph', children })
const block = (fields: Record<string, unknown>) => ({ type: 'block', fields })

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')

const body = {
  root: {
    type: 'root',
    children: [
      para(text('The county voted '), text('again', 1), text(' on '), { type: 'link', fields: { url: 'https://example.org/agenda' }, children: [text('the plan')] }, text('.')),
      { type: 'heading', tag: 'h2', children: [text('What happens next')] },
      { type: 'list', listType: 'bullet', children: [{ type: 'listitem', children: [text('One')] }, { type: 'listitem', children: [text('Two <b>')] }] },
      para({ type: 'link', fields: { url: 'javascript:alert(1)' }, children: [text('bad link')] }),
      para({ type: 'link', fields: { linkType: 'internal', doc: { relationTo: 'posts', value: { path: '/local-news/2026-12-01/earlier' } } }, children: [text('earlier story')] }),
      block({ blockType: 'mediaBlock', media: { id: 7 }, altText: 'A council meeting' }),
      block({ blockType: 'gallery', images: [{ image: { id: 8 } }, { image: { id: 9 } }, { image: 10 }] }),
      block({ blockType: 'pullQuote', text: 'We need it now.', attribution: 'A resident' }),
      block({ blockType: 'embed', url: 'https://example.org/map' }),
      block({ blockType: 'listeningAsk', query: 'abc' }),
      block({ blockType: 'legacyHtml', html: '<div><p>Old</p><script>x()</script></div>' }),
      block({ blockType: 'correction', kind: 'correction', date: '2026-12-09T15:00:00.000Z', text: 'An earlier version misspelled a name.' }),
      para(text(words(210))),
    ],
  },
}

const toPicture = (m: unknown): OutboundPicture | null => (m && typeof m === 'object' && 'id' in m ? picture((m as { id: number }).id) : null)
const sanitizeHtml = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, '')

const story = (over: Partial<OutboundStory> = {}): OutboundStory => ({
  id: 42,
  cdsId: null,
  title: 'County approves the bay plan',
  dek: 'The vote was 4-1.',
  description: null,
  path: '/local-news/2026-12-10/county-approves-the-bay-plan',
  status: 'published',
  source: 'wuwf',
  originalCdsId: null,
  migrated: false,
  membersOnly: false,
  format: 'audio',
  partner: false,
  publishedAt: '2026-12-10T14:05:00.000-06:00',
  editorialModifiedAt: '2026-12-10T21:00:00.000Z',
  bylines: ['Sandra Averhart', ' '],
  lead: picture(1),
  audio: { id: 5, url: 'https://www.wuwf.org/api/audio/file/plan.mp3', mimeType: 'audio/mpeg', durationSeconds: 241.4, fileSize: 3_900_000, membersOnly: false, rights: 'yes' },
  body,
  distribution: { share: true, offerToNprApps: true, featureInNprApps: false, recommendUntil: null, appeal: false },
  ...over,
})

describe('a story as a CDS document', () => {
  const built = buildDocument(story(), config, { toPicture, sanitizeHtml })
  const doc = built.document as Record<string, Loose>

  it('passes NPR\'s own schemas for every profile it lists, and every asset', () => {
    expect(schemaProblems(doc)).toEqual([])
  })

  it('is owned, branded and editable by WUWF\'s service only, with the canonical page on wuwf.org', () => {
    expect(doc.id).toBe('wuwf-42')
    expect(doc.owners).toEqual([{ href: 'https://organization.api.npr.org/v4/services/s123' }])
    expect(doc.brandings).toEqual(doc.owners)
    expect(doc.authorizedOrgServiceIds).toEqual(['s123'])
    expect(doc.webPages).toEqual([{ href: 'https://www.wuwf.org/local-news/2026-12-10/county-approves-the-bay-plan', rels: ['canonical'] }])
  })

  it('writes every date in UTC, and recommends for seven days by default', () => {
    expect(doc.publishDateTime).toBe('2026-12-10T20:05:00Z')
    expect(doc.editorialLastModifiedDateTime).toBe('2026-12-10T21:00:00Z')
    expect(doc.recommendUntilDateTime).toBe('2026-12-17T20:05:00Z')
  })

  it('gives the lead picture separate wide and square crops, marked primary', () => {
    expect(doc.images[0]).toEqual({ href: '#/assets/wuwf-42-image-1', rels: ['primary'] })
    const rels = doc.assets['wuwf-42-image-1'].enclosures.map((e: { rels: string[] }) => e.rels)
    expect(rels).toEqual([['primary', 'image-standard'], ['image-wide'], ['image-square']])
    expect(doc.assets['wuwf-42-image-1'].producer).toBe('Jane Doe / WUWF')
  })

  it('sends audio the listening mix can play: primary, not streamable, a known type and a length', () => {
    expect(doc.audio).toEqual([{ href: '#/assets/wuwf-42-audio-5', rels: ['headline', 'primary'] }])
    const audio = doc.assets['wuwf-42-audio-5']
    expect(audio).toMatchObject({ isStreamable: false, isAvailable: true, isDownloadable: true, isEmbeddable: false, duration: 241 })
    expect(audio.enclosures[0]).toEqual({ href: 'https://www.wuwf.org/api/audio/file/plan.mp3', type: 'audio/mpeg', fileSize: 3_900_000 })
    const hrefs = doc.profiles.map((p: { href: string }) => p.href)
    expect(hrefs).toContain('/v1/profiles/has-audio')
    expect(hrefs).toContain('/v1/profiles/listenable')
  })

  it('offers the story to NPR\'s apps through collection 319418027 only when asked', () => {
    expect(doc.collections).toEqual([{ href: `/v1/documents/${NPR_APPS_COLLECTION}`, rels: ['collection'] }])
    const featured = buildDocument(story({ distribution: { share: true, offerToNprApps: true, featureInNprApps: true, recommendUntil: null, appeal: false } }), config, { toPicture, sanitizeHtml })
    expect((featured.document as Loose).collections.map((c: { href: string }) => c.href)).toEqual([`/v1/documents/${NPR_APPS_COLLECTION}`, `/v1/documents/${NPR_APPS_FEATURED_COLLECTION}`])
    const none = buildDocument(story({ distribution: { share: true, offerToNprApps: false, featureInNprApps: false, recommendUntil: null, appeal: false } }), config, { toPicture, sanitizeHtml })
    expect((none.document as Loose).collections).toBeUndefined()
  })

  it('lists the body in order, drops empty bylines, and sends corrections apart from the layout', () => {
    expect(doc.bylines).toEqual([{ href: '#/assets/wuwf-42-byline-1' }])
    expect(doc.assets['wuwf-42-byline-1'].name).toBe('Sandra Averhart')
    expect(doc.corrections).toHaveLength(1)
    expect(doc.assets['wuwf-42-correction-1']).toMatchObject({ text: 'Correction: An earlier version misspelled a name.', dateTime: '2026-12-09T15:00:00Z' })
    const layoutTexts = doc.layout.map((l: { href: string }) => doc.assets[l.href.slice('#/assets/'.length)]).map((a: Loose) => a.text ?? a.html ?? a.id)
    expect(layoutTexts[0]).toBe('<p>The county voted <strong>again</strong> on <a href="https://example.org/agenda">the plan</a>.</p>')
    expect(layoutTexts[1]).toBe('<h2>What happens next</h2>')
    expect(layoutTexts[2]).toBe('<ul><li>One</li><li>Two &lt;b&gt;</li></ul>')
    expect(layoutTexts[3]).toBe('<p>bad link</p>')
    expect(layoutTexts[4]).toBe('<p><a href="https://www.wuwf.org/local-news/2026-12-01/earlier">earlier story</a></p>')
    expect(JSON.stringify(doc)).not.toContain('script')
  })

  it('turns what cannot travel into a link back, and says so', () => {
    const all = JSON.stringify(doc.assets)
    expect(all).toContain('See all 3 photos at wuwf.org')
    expect(all).toContain('See the interactive version at wuwf.org')
    expect(built.notes.join(' ')).toContain('gallery')
    expect(built.notes.join(' ')).toContain('listeningAsk')
  })

  it('sends a picture other stations may not use as a restricted asset, and says so', () => {
    const restricted = buildDocument(story({ lead: picture(1, 'unknown') }), config, { toPicture, sanitizeHtml })
    const asset = (restricted.document as Loose).assets['wuwf-42-image-1']
    expect(asset.isRestrictedToAuthorizedOrgServiceIds).toBe(true)
    expect(asset.authorizedOrgServiceIds).toEqual(['s123'])
    expect(restricted.notes[0]).toContain('restricted')
    expect(schemaProblems(restricted.document)).toEqual([])
  })

  it('keeps a Grove-era id when the story has one, and never sends members-only audio', () => {
    const b = buildDocument(story({ cdsId: 'g-s123-15973', audio: { ...story().audio!, membersOnly: true } }), config, { toPicture, sanitizeHtml })
    expect(b.id).toBe('g-s123-15973')
    expect((b.document as Loose).audio).toBeUndefined()
    expect(schemaProblems(b.document)).toEqual([])
  })

  it('gives a story with no body a one-line layout, still valid', () => {
    const b = buildDocument(story({ body: { root: { children: [] } }, lead: null }), config, { toPicture, sanitizeHtml })
    expect(schemaProblems(b.document)).toEqual([])
    expect(JSON.stringify(b.document)).toContain('Listen at wuwf.org')
  })

  it('refuses a story with no address and a bad prefix', () => {
    expect(() => buildDocument(story({ path: null }), config, { toPicture, sanitizeHtml })).toThrow(/address/)
    expect(() => documentIdFor({ id: 1, cdsId: null }, { documentPrefix: 'WUWF' })).toThrow(/prefix/)
  })

  it('the schema check catches what CDS would refuse', () => {
    const broken = { ...doc, title: undefined, webPages: [] }
    const problems = schemaProblems(broken)
    expect(problems.some((p) => p.profile === '/v1/profiles/publishable')).toBe(true)
    expect(problems.some((p) => p.profile === '/v1/profiles/renderable')).toBe(true)
  })

  it('hashes the same document the same way whatever the key order', () => {
    expect(stableJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}')
    expect(documentHash({ a: 1, b: 2 })).toBe(documentHash({ b: 2, a: 1 }))
  })
})

describe('the parts of the converter', () => {
  it('accepts only http, https and mailto links', () => {
    expect(safeLinkHref('/x', 'https://www.wuwf.org')).toBe('https://www.wuwf.org/x')
    expect(safeLinkHref('mailto:news@wuwf.org', 'https://www.wuwf.org')).toBe('mailto:news@wuwf.org')
    expect(safeLinkHref('javascript:alert(1)', 'https://www.wuwf.org')).toBeNull()
    expect(safeLinkHref('data:text/html,x', 'https://www.wuwf.org')).toBeNull()
  })

  it('counts words, not tags', () => {
    expect(wordsIn('<p>One <strong>two</strong> &amp; three.</p>')).toBe(3)
    expect(bodyToParts(body, { canonicalUrl: 'https://www.wuwf.org/x', siteOrigin: 'https://www.wuwf.org', toPicture, sanitizeHtml }).wordCount).toBeGreaterThan(200)
  })

  it('maps audio types to the ones NPR lists', () => {
    expect(nprAudioType('audio/x-m4a')).toBe('audio/mp4')
    expect(nprAudioType('audio/mpeg')).toBe('audio/mpeg')
    expect(nprAudioType('audio/wav')).toBe('audio/wav')
  })

  it('recommends until the editor\'s date when there is one', () => {
    expect(recommendUntil({ publishedAt: '2026-12-10T00:00:00Z', distribution: { share: true, offerToNprApps: true, featureInNprApps: false, recommendUntil: '2026-12-12T06:00:00-06:00', appeal: false } })).toBe('2026-12-12T12:00:00Z')
  })
})

describe('which stories go out', () => {
  it('sends only WUWF\'s own published, public, shared stories', () => {
    expect(sendVerdict(story())).toEqual({ send: true })
    expect(sendVerdict(story({ source: 'npr' })).send).toBe(false)
    expect(sendVerdict(story({ originalCdsId: 'nprx-1' })).send).toBe(false)
    // A Grove-migrated story is in the network already, as Grove's document: not again under a new id, only under the Grove-era id NPR hands over.
    expect(sendVerdict(story({ migrated: true })).send).toBe(false)
    expect(sendVerdict(story({ migrated: true, cdsId: 'g-s123-15973' })).send).toBe(true)
    expect(sendVerdict(story({ status: 'draft' })).send).toBe(false)
    expect(sendVerdict(story({ membersOnly: true })).send).toBe(false)
    expect(sendVerdict(story({ distribution: { ...story().distribution, appeal: true } })).send).toBe(false)
    expect(sendVerdict(story({ distribution: { ...story().distribution, share: false } })).send).toBe(false)
  })

  it('takes a story down when it stops qualifying, and does nothing for one never sent', () => {
    const off = story({ status: 'draft' })
    expect(desiredAction(off, { status: 'sent', lastSentHash: 'x' }).action).toBe('delete')
    expect(desiredAction(off, { status: 'failed', lastSentHash: null }).action).toBe('delete')
    expect(desiredAction(off, { status: null, lastSentHash: null }).action).toBe('none')
    expect(desiredAction(story(), { status: null, lastSentHash: null }).action).toBe('put')
  })

  it('starts sharing on for original reporting only', () => {
    expect(defaultDistribution({ partner: false, membersOnly: false, format: 'web' })).toEqual({ share: true, offerToNprApps: true, featureInNprApps: false })
    expect(defaultDistribution({ partner: true, membersOnly: false, format: 'web' }).share).toBe(false)
    expect(defaultDistribution({ partner: false, membersOnly: true, format: 'audio' }).share).toBe(false)
    expect(defaultDistribution({ partner: false, membersOnly: false, format: 'live' }).share).toBe(false)
  })

  it('checks NPR\'s documented minimums', () => {
    const { headlines, listening } = nprChecklist(story(), 230)
    expect(headlines.every((c) => c.ok)).toBe(true)
    expect(listening.every((c) => c.ok)).toBe(true)
    const thin = nprChecklist(story({ dek: 'x'.repeat(171), lead: null, audio: null }), 120)
    expect(thin.headlines.filter((c) => !c.ok).map((c) => c.key)).toEqual(['teaser', 'picture', 'square', 'wide', 'words'])
    expect(thin.listening.filter((c) => !c.ok).map((c) => c.key)).toEqual(['audio', 'audioType', 'duration', 'audioRights'])
  })
})

describe('the editor\'s checklist beside the switch', () => {
  const options = { toPicture, sanitizeHtml, siteOrigin: 'https://www.wuwf.org' }

  it('counts a draft as if published, and names what travels as a link back or is left out', () => {
    const list = storyChecklist(story({ status: 'draft' }), options)
    expect(list.notShared).toBeNull()
    expect(list.headlines.every((c) => c.ok)).toBe(true)
    expect(list.listening?.every((c) => c.ok)).toBe(true)
    expect(list.wordCount).toBeGreaterThanOrEqual(200)
    expect(list.linkedBack).toEqual(['a gallery (its first photo goes, with a link to the rest)', 'an embed'])
    expect(list.leftOut).toEqual(['a listening question'])
  })

  it('says why a story would not be shared, and asks nothing about audio it does not have', () => {
    const members = storyChecklist(story({ membersOnly: true, audio: null }), options)
    expect(members.notShared).toMatch(/Members-only/)
    expect(members.listening).toBeNull()
  })
})
