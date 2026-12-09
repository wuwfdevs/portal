import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RecordListView } from '@/components/Templates/RecordListView'
import type { StoryListData } from '@/lib/lists/load'
import { RECORD_LIST_SLUG, laterPageSections, shownRecordLists, splitAroundBand, type SectionRecord } from '@/lib/page-templates/record'
import type { PlacementTile } from '@/lib/placements/tiles'
import type { Media } from '@/payload-types'

import { testContext } from '../testing'
import { RecordListSection } from './Component'

const story = (n: number) => ({ id: n, title: `Story ${n}`, path: `/local/2026-12-0${(n % 9) + 1}/story-${n}`, publishedAt: '2026-12-01T12:00:00.000Z' })
const list = (over: Partial<StoryListData> = {}): StoryListData => ({
  kind: 'section',
  slug: 'local',
  title: 'Local News',
  blurb: null,
  swatch: 'blue',
  bio: null,
  profile: null,
  listeningQuestion: null,
  targetId: 4,
  stories: Array.from({ length: 12 }, (_, i) => story(i + 1)) as never,
  page: 1,
  totalPages: 3,
  totalDocs: 30,
  ...over,
})
const media = { id: 1, alt: 'Tile', url: '/media/tile.png', width: 880, height: 704, updatedAt: '2026-11-18T00:00:00.000Z', createdAt: '2026-11-18T00:00:00.000Z' } as Media
const tile: PlacementTile<Media> = {
  key: 'list.rail.1',
  placementId: '1',
  sponsorId: '7',
  zone: 'list.rail',
  kind: 'sponsor',
  label: 'Sponsor message',
  sponsor: 'Acme',
  name: 'Acme: tickets',
  href: 'https://acme.example/',
  rel: 'sponsored noopener noreferrer',
  image: media,
  phoneImage: null,
}
const block = { blockType: RECORD_LIST_SLUG, tone: 'dark' }
const draw = (record: SectionRecord, b: Record<string, unknown> = block) => renderToStaticMarkup(RecordListView({ block: b as never, record }) as never)

describe('the pure rules', () => {
  it('counts only the shown Record lists', () => {
    expect(shownRecordLists([{ blockType: RECORD_LIST_SLUG }, { blockType: RECORD_LIST_SLUG, hidden: true }, { blockType: 'sectionText' }])).toBe(1)
    expect(shownRecordLists(undefined)).toBe(0)
  })
  it('keeps only the list on a later page', () => {
    expect(laterPageSections([{ blockType: 'sectionFeature' }, { blockType: RECORD_LIST_SLUG }, { blockType: 'sectionSupport' }])).toEqual([{ blockType: RECORD_LIST_SLUG }])
  })
  it('puts two rows of three before the band, and splits nothing without one', () => {
    expect(splitAroundBand([1, 2, 3, 4, 5, 6, 7, 8], true)).toEqual([[1, 2, 3, 4, 5, 6], [7, 8]])
    expect(splitAroundBand([1, 2, 3], false)).toEqual([[1, 2, 3], []])
  })
})

describe('Record list on a section, topic or person page', () => {
  it('draws the lead, two rows, the set\'s sponsor band, the rest and the pager, on the page\'s own ground', () => {
    const html = draw({ kind: 'section', list: list(), clips: [], rail: [tile] })
    expect(html).toContain('Story 1')
    expect(html).toContain('Sponsor messages')
    expect(html).toContain('data-placement="list.rail.1"')
    // Story 8 is the seventh in the grid: after the band.
    expect(html.indexOf('Sponsor messages')).toBeLessThan(html.indexOf('Story 8'))
    expect(html.indexOf('Story 7')).toBeLessThan(html.indexOf('Sponsor messages'))
    expect(html).toContain('href="/local/page/2"')
    expect(html).not.toContain('data-tone="dark"')
  })
  it('draws no band when nothing is aimed at the list', () => {
    expect(draw({ kind: 'topic', list: list({ kind: 'topic' }), clips: [], rail: [] })).not.toContain('Sponsor messages')
  })
  it('draws no band and no lead on a later page', () => {
    const html = draw({ kind: 'section', list: list({ page: 2 }), clips: [], rail: [tile] })
    expect(html).not.toContain('Sponsor messages')
    expect(html).not.toContain('sm:text-3xl')
  })
  it('says so plainly when there are no stories', () => {
    expect(draw({ kind: 'person', list: list({ kind: 'person', stories: [], totalDocs: 0, totalPages: 1 }), clips: [], rail: [] })).toContain('There are no published stories here yet.')
  })
})

describe('Record list on a show or fellowship page', () => {
  const show = { show: { id: 3, title: 'Unearthing Florida', path: '/shows/unearthing-florida' }, episodes: [{ id: 9, title: 'The shell mound', path: '/shows/unearthing-florida/2026-12-01/shell-mound' }], totalEpisodes: 40 }
  it('lists a show\'s episodes under "All episodes" and links to every one', () => {
    const html = draw({ kind: 'show', show: show as never })
    expect(html).toContain('All episodes')
    expect(html).toContain('The shell mound')
    expect(html).toContain('href="/shows/unearthing-florida/episodes"')
  })
  it('keeps an editor\'s heading', () => {
    expect(draw({ kind: 'show', show: show as never }, { ...block, heading: { title: 'Every dig' } })).toContain('Every dig')
  })
  it('lists a fellowship\'s work', () => {
    const fellowship = { fellowship: { id: 1, title: 'Environment fellowship' }, stories: [story(1)], counts: { stories: 1, episodes: 0, videos: 0 } }
    expect(draw({ kind: 'fellowship', fellowship: fellowship as never })).toContain('All Environment fellowship work')
  })
})

describe('the section', () => {
  it('draws nothing without a record (a template on its own, the sample page) or inside Columns', async () => {
    expect(await RecordListSection({ block: block as never, context: testContext })).toBeNull()
    expect(await RecordListSection({ block: { ...block, inline: true } as never, context: { ...testContext, record: { kind: 'show', show: show() } } })).toBeNull()
  })
})

function show() {
  return { show: { id: 3, title: 'A show' }, episodes: [], totalEpisodes: 0 } as never
}
