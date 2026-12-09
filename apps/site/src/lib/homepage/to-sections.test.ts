import { describe, expect, it } from 'vitest'

import { SECTION_BLOCKS } from '@/blocks/sections/registry'

import { homepageToSections, homeStarterFields, type HomepageFields } from './to-sections'

const full: HomepageFields = {
  lead: { id: 11 },
  leadKicker: ' After Isaias ',
  topStories: [{ id: 12 }, 13],
  fellowshipFeature: { enabled: true, fellowship: { id: 5 }, story: 14 },
  newsModules: [
    { id: 'a', heading: 'Local News', section: { id: 1 }, count: 6, enabled: true },
    { id: 'b', heading: 'Held', section: 2, count: 5, enabled: false },
    { id: 'c', heading: 'Music & Arts', section: 3, count: 4 },
  ],
  videoRow: { enabled: true, series: 4, count: 8 },
  podcasts: { enabled: true, featuredShow: 21 },
  radioLive: { enabled: true },
  unearthing: { enabled: true, episode: 31 },
}

describe('homepageToSections', () => {
  const { sections, notCarried } = homepageToSections(full)
  const of = (blockType: string) => sections.filter((s) => s.blockType === blockType)

  it('writes the rethink\'s order: lead, Listens, feature, videos, the first news run, Most popular, the other runs, podcasts, and no panels', () => {
    expect(sections.map((s) => s.blockType)).toEqual(['sectionFrontPage', 'sectionListeningOpen', 'sectionFellowshipFeature', 'sectionList', 'sectionNewsRun', 'sectionList', 'sectionNewsRun', 'sectionShowSpotlight'])
  })
  it('puts Most popular after the first full run and before the rows: the site\'s stories over 3 days, numbered, five', () => {
    expect(sections[5]).toMatchObject({ id: 'home-most-popular', variant: 'numbered', source: 'stories', scope: 'latest', order: 'popular', popularDays: '3', count: 5, heading: { title: 'Most popular' } })
    expect(sections[4]).toMatchObject({ blockType: 'sectionNewsRun', variant: 'lead' })
    expect(sections[6]).toMatchObject({ blockType: 'sectionNewsRun', variant: 'row' })
  })
  it('puts WUWF Listens second, as the reporters\' questions on the soft lime ground, in the hub\'s own words', () => {
    expect(sections[1]).toMatchObject({ blockType: 'sectionListeningOpen', tone: 'softlime', variant: 'reporters', heading: { eyebrow: 'WUWF Listens', title: 'A reporter would like to hear from you' } })
  })
  it('shares the news out: the first section a full run, the next two a row each, up to three more as headline columns, and says what is past them', () => {
    const many = homepageToSections({ newsModules: Array.from({ length: 7 }, (_, i) => ({ id: `n${i}`, heading: `Section ${i + 1}`, section: i + 1, count: 6 })) })
    const runs = many.sections.filter((s) => s.blockType === 'sectionNewsRun')
    expect(runs.map((s) => [s.variant, s.section])).toEqual([['lead', 1], ['row', 2], ['row', 3]])
    expect(runs[0]).toMatchObject({ count: 6 })
    expect(many.sections.find((s) => s.blockType === 'sectionHeadlines')).toMatchObject({ sections: [4, 5, 6], count: 4 })
    expect(many.notCarried.join(' ')).toContain('Section 7')
  })
  it('says the RadioLive and Unearthing panels are left off, when they were on', () => {
    expect(notCarried.join(' ')).toContain('RadioLive and Unearthing Florida panels are left off')
  })
  it('keeps the lead, the kicker and every top story, as ids', () => {
    expect(of('sectionFrontPage')[0]).toMatchObject({ lead: 11, leadKicker: 'After Isaias', topStories: [12, 13] })
  })
  it('holds a news section\'s count to what a News run takes (3 to 7), so an old count of 8 still saves', () => {
    const big = homepageToSections({ ...full, newsModules: [{ id: 'x', heading: 'Big', section: 1, count: 8 }] }).sections.find((s) => s.blockType === 'sectionNewsRun')
    const small = homepageToSections({ ...full, newsModules: [{ id: 'y', heading: 'Small', section: 2, count: 1 }] }).sections.find((s) => s.blockType === 'sectionNewsRun')
    const none = homepageToSections({ ...full, newsModules: [{ id: 'z', heading: 'None', section: 3 }] }).sections.find((s) => s.blockType === 'sectionNewsRun')
    expect([big?.count, small?.count, none?.count]).toEqual([7, 3, 5])
  })
  it('loses no news section that is switched on, keeps its heading and count, and leaves a held one out', () => {
    expect(of('sectionNewsRun').map((s) => [s.heading, s.section, s.variant])).toEqual([[{ title: 'Local News' }, 1, 'lead'], [{ title: 'Music & Arts' }, 3, 'row']])
  })
  it('carries the feature, the videos and the podcasts\' choices', () => {
    expect(of('sectionFellowshipFeature')[0]).toMatchObject({ fellowship: 5, story: 14 })
    expect(of('sectionList')[0]).toMatchObject({ source: 'clips', count: 8, moreHref: '/video', series: 4 })
    expect(of('sectionList')[1]).toMatchObject({ order: 'popular' })
    expect(of('sectionShowSpotlight')[0]).toMatchObject({ featuredShow: 21 })
    expect(of('sectionFeaturePanels')).toEqual([])
  })
  it('leaves out what is switched off, and a section that has no section or heading', () => {
    const off = homepageToSections({ fellowshipFeature: { enabled: false, fellowship: 5 }, videoRow: { enabled: false }, podcasts: { enabled: false }, radioLive: { enabled: false }, unearthing: { enabled: false }, newsModules: [{ heading: 'No section' }, { section: 4, heading: ' ' }] })
    expect(off.sections.map((s) => s.blockType)).toEqual(['sectionFrontPage', 'sectionListeningOpen', 'sectionList'])
  })
  it('writes only block types that are registered, each for the home set, with unique ids', () => {
    for (const s of sections) {
      const entry = SECTION_BLOCKS.find((e) => e.block.slug === s.blockType)
      expect(entry, s.blockType).toBeDefined()
      if (entry?.sets) expect(entry.sets, s.blockType).toContain('home')
    }
    expect(new Set(sections.map((s) => s.id)).size).toBe(sections.length)
  })
  it('says what the blocks do not carry over (the "Latest stories" stand-in), and carries a pinned video series', () => {
    expect(notCarried.join(' ')).toContain('Latest stories')
    expect(notCarried.join(' ')).not.toContain('series')
    expect(homepageToSections(null).sections.map((s) => s.blockType)).toEqual(['sectionFrontPage', 'sectionListeningOpen', 'sectionList', 'sectionList', 'sectionShowSpotlight'])
  })
})

describe('homeStarterFields', () => {
  it('takes the news sections in order, as many as the tiers hold, and skips one with no title', () => {
    const list = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, title: i === 2 ? ' ' : `Section ${i + 1}` }))
    const fields = homeStarterFields(list)
    expect(fields.newsModules?.map((m) => m.section)).toEqual([1, 2, 4, 5, 6, 7])
    const { sections } = homepageToSections(fields)
    expect(sections.filter((s) => s.blockType === 'sectionNewsRun')).toHaveLength(3)
    expect(sections.some((s) => s.blockType === 'sectionList' && s.source === 'clips')).toBe(true)
  })
})
