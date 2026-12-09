import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ListItem } from '@/lib/section-data/shape'

import { testContext } from '../testing'
import type { ClipView } from '@/lib/video/load'

import { OrderedSections } from '../RenderSections'
import { sectionEntry } from '../registry'
import type { SectionBlockEntry, SectionContext } from '../types'
import { ClipListView, LIST_CLAIM_EXTRA, listClaim, ListSection, ListView, postIdOf, withEpisodesMore } from './Component'

let items: ListItem[] = []
const loadList = vi.fn(async () => items)
let clips: ClipView[] = []
const loadClipList = vi.fn(async () => clips)
vi.mock('@/lib/section-data/load', () => ({
  loadList: (...a: unknown[]) => (loadList as unknown as (...x: unknown[]) => unknown)(...a),
  loadClipList: (...a: unknown[]) => (loadClipList as unknown as (...x: unknown[]) => unknown)(...a),
}))

const picture = { id: 5, url: '/media/a.jpg', alt: 'A guitar', width: 800, height: 600, mimeType: 'image/jpeg', updatedAt: null, focalX: null, focalY: null }
const entries: ListItem[] = [
  { id: 'post-1', title: 'First story', href: '/news/a', image: picture, meta: 'Story · Nov 1, 2026' },
  { id: 'post-2', title: 'Second story', href: '/news/b', image: null, meta: null },
  { id: 'post-3', title: 'No address', href: null, image: null, meta: 'Audio story' },
]
const view = (block: Record<string, unknown>, list: readonly ListItem[] = entries) =>
  renderToStaticMarkup(createElement(ListView, { block: { blockType: 'sectionList', ...block }, items: list }))
const draw = async (block: Record<string, unknown>) => {
  const out = await ListSection({ block: { blockType: 'sectionList', ...block } as never, context: testContext })
  return out ? renderToStaticMarkup(out as never) : ''
}
beforeEach(() => {
  items = entries
  loadList.mockClear()
})

describe('List section: what it reads', () => {
  it('reads nothing and draws nothing when the source needs a choice that is not made', async () => {
    expect(await draw({ source: 'stories', scope: 'section' })).toBe('')
    expect(await draw({ source: 'episodes' })).toBe('')
    expect(await draw({})).toBe('')
    expect(loadList).not.toHaveBeenCalled()
  })
  it('asks for the source it names and only that source\'s choice (a hidden variant\'s data is not read)', async () => {
    await draw({ source: 'stories', scope: 'section', section: { id: 4 }, topic: 9, show: 3 })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'section', id: 4, count: 6 })
    await draw({ source: 'episodes', show: 3, section: 4, count: 3 })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'episodes', id: 3, count: 3 })
  })
  it('draws nothing when nothing is published', async () => {
    items = []
    expect(await draw({ source: 'videos' })).toBe('')
  })
})

describe('List section: the four layouts', () => {
  it('grid: a card each, one link per card, the title unlinked without an address', () => {
    const out = view({ variant: 'grid', tone: 'grey', anchor: 'news', heading: { title: 'Latest' }, moreLabel: 'All stories', moreHref: '/latest' })
    expect(out).toContain('data-tone="grey"')
    expect(out).toContain('id="news"')
    expect(out.match(/<li/g)?.length).toBe(3)
    expect(out.match(/href="\/news\//g)?.length).toBe(2)
    expect(out).toContain('No address')
    expect(out).toContain('All stories')
    expect(out).toContain('href="/latest"')
    expect(out.match(/<img/g)?.length).toBe(1)
  })
  it('rail: a scrollable region a keyboard can reach', () => {
    const out = view({ variant: 'rail', heading: { title: 'Recent sets' } })
    expect(out).toContain('role="region"')
    expect(out).toContain('tabindex="0"')
    expect(out).toContain('aria-label="Recent sets"')
    expect(out).toContain('overflow-x-auto')
  })
  it('numbered: an ordered list with the numbers drawn from position', () => {
    const out = view({ variant: 'numbered' })
    expect(out).toContain('<ol')
    expect(out).toContain('>1<')
    expect(out).toContain('>3<')
  })
  it('lead: the first entry large, the others beside it; one entry alone has no side list', () => {
    const out = view({ variant: 'lead' })
    expect(out).toContain('text-3xl')
    expect(out.match(/<li/g)?.length).toBe(2)
    expect(view({ variant: 'lead' }, [entries[0]!])).not.toContain('<ul')
  })
  it('draws no more link for an unsafe address, and nothing for no entries', () => {
    expect(view({ moreLabel: 'More', moreHref: 'javascript:x' })).not.toContain('More')
    expect(view({}, [])).toBe('')
  })
})

describe('List section: tiles and rows (the podcast directory)', () => {
  const shows: ListItem[] = [
    { id: 'show-1', title: 'Gulf Coast Reports', href: '/shows/gulf-coast', image: picture, meta: '12 episodes · latest Nov 3, 2026', summary: 'Stories from the shore\nWeekly reporting.' },
    { id: 'show-2', title: 'No cover', href: '/shows/none', image: null, meta: '1 episode', summary: null },
  ]
  it('tiles: a square picture, the show as one link, its lines and its count', () => {
    const html = view({ variant: 'tiles' }, shows)
    expect(html).toContain('aspect-square')
    expect(html).toContain('Stories from the shore')
    expect(html).toContain('Weekly reporting.')
    expect(html).toContain('12 episodes · latest Nov 3, 2026')
    expect(html.match(/<a /g)).toHaveLength(2)
  })
  it('rows: the details line first, then the title, and no picture', () => {
    const html = view({ variant: 'rows' }, entries)
    expect(html).not.toContain('<img')
    expect(html.indexOf('Story · Nov 1, 2026')).toBeLessThan(html.indexOf('First story'))
    expect(html).toContain('<ol')
  })
  it('asks for every listed show, and for episodes across all shows only when told', async () => {
    await draw({ source: 'shows', count: 3, show: 2 })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'shows' })
    await draw({ source: 'episodes', allShows: true, show: 2, count: 4 })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'episodes', all: true, count: 4 })
  })
})

const clip = (over: Partial<ClipView> = {}): ClipView => ({
  id: 1, videoId: 3, slug: 'a-clip', title: 'A clip', description: null, videoUrl: '/v.mp4', mimeType: 'video/mp4', posterUrl: '/p.jpg', durationSeconds: 75, by: 'Leigh Ostrander', publishedAt: null,
  series: null, story: null, sectionId: 7, captionsHref: '/video/a-clip/captions.vtt', voyager: false, ...over,
})

describe('List section: short videos', () => {
  it('reads the clips (all, or a section\'s) and not the stories', async () => {
    clips = [clip()]
    await draw({ source: 'clips' })
    expect(loadClipList).toHaveBeenLastCalledWith({ source: 'clips', scope: 'latest', count: 6 })
    await draw({ source: 'clips', scope: 'section', section: { id: 7 }, count: 4 })
    expect(loadClipList).toHaveBeenLastCalledWith({ source: 'clips', scope: 'section', id: 7, count: 4 })
    expect(await draw({ source: 'clips', scope: 'section' })).toBe('')
    await draw({ source: 'clips', series: { id: 9 }, count: 3 })
    expect(loadClipList).toHaveBeenLastCalledWith({ source: 'clips', scope: 'latest', count: 3, firstSeries: 9 })
  })
  it('draws the poster rail in the band, with the more link in the header, and nothing without clips', async () => {
    const out = renderToStaticMarkup(createElement(ClipListView, { block: { blockType: 'sectionList', heading: { title: 'Watch' }, moreLabel: 'All videos', moreHref: '/video' }, clips: [clip()] }))
    expect(out).toContain('href="/video/a-clip"')
    expect(out).toContain('--tone-muted')
    expect(out.indexOf('/video"')).toBeLessThan(out.indexOf('/video/a-clip'))
    expect(renderToStaticMarkup(createElement(ClipListView, { block: { blockType: 'sectionList' }, clips: [] }))).toBe('')
  })
})

describe('List cards with audio', () => {
  const audio = { id: 9, url: 'https://files.example/ep.mp3', title: 'The council house', credit: null, durationSeconds: 600 }
  const withAudio: ListItem[] = [
    { id: 'post-1', title: 'Heard episode', href: '/shows/uf/2026-11-04/a', image: null, meta: null, audio },
    { id: 'post-2', title: 'Silent episode', href: '/shows/uf/2026-11-03/b', image: null, meta: null },
    { id: 'post-3', title: 'Members only', href: '/shows/uf/2026-11-02/c', image: null, meta: null, audio: { ...audio, id: 10, url: null } },
  ]
  for (const variant of ['grid', 'tiles', 'rows', 'rail', 'numbered', 'lead']) {
    it(`draws the site's play button for an entry with audio the public may play, in the ${variant} layout, and for no other`, () => {
      const out = view({ variant }, withAudio)
      expect(out).toContain('Listen: Heard episode')
      expect(out).not.toContain('Listen: Silent episode')
      expect(out).not.toContain('Listen: Members only')
    })
  }
})

describe('List cards with no picture', () => {
  const bare: ListItem[] = [
    { id: 'post-1', title: 'With a picture', href: '/a', image: { id: 5, url: '/media/a.jpg', alt: 'A guitar', width: 800, height: 600, mimeType: 'image/jpeg', updatedAt: null, focalX: null, focalY: null }, meta: null },
    { id: 'post-2', title: 'Without one', href: '/b', image: null, meta: null },
  ]
  for (const variant of ['grid', 'tiles', 'rail', 'lead']) {
    it(`keeps the frame with the placeholder in it for an entry with no picture, in the ${variant} layout, so the cards have one shape`, () => {
      // The lead layout draws a picture for its first entry only, so the entry with no picture goes first there.
      const out = view({ variant }, variant === 'lead' ? [bare[1]!] : bare)
      expect((out.match(/data-placeholder="picture"/g) ?? []).length).toBe(1)
      expect((out.match(/<img/g) ?? []).length).toBe(variant === 'lead' ? 0 : 1)
    })
  }
  for (const variant of ['rows', 'numbered']) {
    it(`draws no picture frame at all in the ${variant} layout, which has none by design`, () => {
      expect(view({ variant }, bare)).not.toContain('data-placeholder')
    })
  }
})

describe('List: Most popular', () => {
  it('asks for the popular order with its window and left-out stories, and for newest first otherwise', async () => {
    await draw({ source: 'stories', scope: 'topic', topic: 9, order: 'popular', popularDays: '7', leaveOut: [{ id: 3 }] })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'topic', id: 9, count: 6, popular: { days: 7, leaveOut: [3] } })
    await draw({ source: 'stories', scope: 'topic', topic: 9, order: 'newest', popularDays: '7' })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'topic', id: 9, count: 6 })
    await draw({ source: 'clips', order: 'popular', series: 4 })
    expect(loadClipList).toHaveBeenLastCalledWith({ source: 'clips', scope: 'latest', count: 6, popular: { days: 3, leaveOut: [] } })
  })
  it('leaves out the story the page is about, on a story\'s page', async () => {
    await ListSection({ block: { blockType: 'sectionList', source: 'stories', order: 'popular', leaveOut: [3] } as never, context: { ...testContext, story: { id: 12 } } })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'latest', count: 6, popular: { days: 3, leaveOut: [3, 12] } })
    await ListSection({ block: { blockType: 'sectionList', source: 'stories' } as never, context: { ...testContext, story: { id: 12 } } })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'latest', count: 6 })
  })
  it('draws nothing when nothing ranks (never the newest instead)', async () => {
    items = []
    expect(await draw({ source: 'stories', order: 'popular', heading: { title: 'Most popular' } })).toBe('')
  })
  it('shows no counts: the numbered layout\'s rank is the only number', () => {
    const out = view({ variant: 'numbered', heading: { title: 'Most popular' } }, entries)
    expect(out.replace(/Nov 1, 2026/g, '').match(/>\s*\d[\d,]*\s*</g)).toEqual(['>1<', '>2<', '>3<'])
  })
})

describe('List: the page\'s ordered pass', () => {
  const posts = (ids: number[]): ListItem[] => ids.map((n) => ({ id: `post-${n}`, title: `Story ${n}`, href: `/news/${n}`, image: null, meta: null }))

  it('reads a post id from an entry, and nothing from another kind', () => {
    expect(postIdOf('post-12')).toBe(12)
    expect(postIdOf('show-12')).toBeNull()
    expect(postIdOf('post-x')).toBeNull()
  })
  it('asks for more than it shows, in its own order, for stories, episodes and video stories, in either order', async () => {
    items = posts([5, 3, 8])
    expect(await listClaim({ blockType: 'sectionList', source: 'stories', count: 2 })).toEqual({ candidates: [5, 3, 8], take: 2 })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'latest', count: 2 + LIST_CLAIM_EXTRA })
    await listClaim({ blockType: 'sectionList', source: 'stories', count: 2, order: 'popular' })
    expect(loadList).toHaveBeenLastCalledWith({ source: 'stories', scope: 'latest', count: 2 + LIST_CLAIM_EXTRA, popular: { days: 3, leaveOut: [] } })
    expect(await listClaim({ blockType: 'sectionList', source: 'videos' })).toEqual({ candidates: [5, 3, 8], take: 6 })
    expect(await listClaim({ blockType: 'sectionList', source: 'episodes', show: 4 })).not.toBeNull()
    expect(await listClaim({ blockType: 'sectionList', source: 'episodes', allShows: true })).not.toBeNull()
  })
  it('takes no part for short videos (another collection: a clip\'s id could match a post\'s), shows, artists or performances', async () => {
    loadList.mockClear()
    for (const source of ['clips', 'shows', 'artists', 'performances']) expect(await listClaim({ blockType: 'sectionList', source, order: 'popular' })).toBeNull()
    expect(await listClaim({ blockType: 'sectionList', source: 'stories', scope: 'section' })).toBeNull()
    expect(loadList).not.toHaveBeenCalled()
  })
  it('draws exactly the stories the pass gave it, in that order, and nothing when it was given none', async () => {
    items = posts([1, 2, 3, 4])
    const block = { blockType: 'sectionList', id: 'pop', source: 'stories', order: 'popular', heading: { title: 'Most popular' } }
    const with_ = async (claims: Map<string, number[]>) => {
      const out = await ListSection({ block: block as never, context: { ...testContext, claims } })
      return out ? renderToStaticMarkup(out as never) : ''
    }
    const out = await with_(new Map([['pop', [3, 1]]]))
    expect(out.indexOf('Story 3')).toBeLessThan(out.indexOf('Story 1'))
    expect(out).not.toContain('Story 2')
    expect(await with_(new Map([['pop', []]]))).toBe('')
  })

  describe('on a home page', () => {
    const run = (label: string, candidates: number[], take: number): SectionBlockEntry => ({
      dir: label,
      block: { slug: `section${label}`, fields: [] },
      Component: ({ block, context }: { block: { id?: string }; context: SectionContext }) => createElement('section', null, `${label}:${(context.claims?.get(block.id ?? '') ?? []).join(',')}`),
      claimRequest: async () => ({ candidates, take }),
    })
    const listEntry = sectionEntry('sectionList')!
    // The real List entry (its claim request and its component); the pass is rendered synchronously, so the List's context is caught there and the
    // async List is drawn after it with exactly that context.
    const page = async (list: Record<string, unknown>, setId: SectionContext['setId'] = 'home') => {
      let caught: SectionContext | null = null
      const block = { blockType: 'sectionList', id: 'pop', heading: { title: 'Most popular' }, ...list }
      const catching: SectionBlockEntry = { ...listEntry, Component: ({ context }: { context: SectionContext }) => ((caught = context), createElement('i', null, 'LIST')) }
      const above = renderToStaticMarkup(
        (await OrderedSections({
          drawn: [
            { block: { blockType: 'sectionLead', id: 'lead' }, key: 'lead', entry: run('Lead', [1, 2], 2) },
            { block: { blockType: 'sectionRun', id: 'run' }, key: 'run', entry: run('Run', [3, 4, 5, 6], 3) },
            { block, key: 'pop', entry: catching },
          ],
          context: { ...testContext, setId },
        })) as never,
      )
      const drawnList = await listEntry.Component({ block, context: caught! })
      return above.replace('<i>LIST</i>', drawnList ? renderToStaticMarkup(drawnList as never) : '')
    }

    it('skips what the lead and the runs above took, and fills its count from further down its ranking', async () => {
      // The popular order: 4 and 1 are already on the page above it.
      items = posts([4, 1, 9, 2, 7, 8, 10])
      const out = await page({ source: 'stories', order: 'popular', count: 3 })
      expect(out).toContain('Lead:1,2')
      expect(out).toContain('Run:3,4,5')
      for (const shown of ['Story 9', 'Story 7', 'Story 8']) expect(out).toContain(shown)
      for (const taken of ['Story 4<', 'Story 1<', 'Story 2<']) expect(out).not.toContain(taken)
      expect(out.indexOf('Story 9')).toBeLessThan(out.indexOf('Story 7'))
    })
    it('does the same for a newest-first story List (the change for an existing List on a home-set page)', async () => {
      items = posts([6, 5, 4, 3, 11])
      const out = await page({ source: 'stories', count: 2 })
      expect(out).toContain('Story 6')
      expect(out).toContain('Story 11')
      expect(out).not.toContain('Story 5<')
    })
    it('leaves the short-video row as it was: it claims nothing and draws its own clips', async () => {
      clips = [clip({ id: 3, slug: 'clip-3', title: 'Clip three' })]
      const out = await page({ source: 'clips', count: 4 })
      expect(out).toContain('Clip three')
      expect(out).toContain('Run:3,4,5')
    })
    it('draws its own list on a page that does not hand stories out in order', async () => {
      items = posts([4, 1, 9])
      const out = await page({ source: 'stories', order: 'popular', count: 3 }, 'sponsor')
      for (const shown of ['Story 4', 'Story 1', 'Story 9']) expect(out).toContain(shown)
    })
  })
})

describe('List: a show template\'s "All episodes"', () => {
  const ctx = (path: string | null): SectionContext => ({ ...testContext, show: { id: 7, path } })
  it('links to the page\'s show\'s episodes when it names no show and no address', () => {
    expect(withEpisodesMore({ blockType: 'sectionList', source: 'episodes', moreLabel: 'All episodes' }, ctx('/shows/coastal')).moreHref).toBe('/shows/coastal/episodes')
  })
  it('keeps a typed address, a chosen show, and a list that is not of episodes', () => {
    expect(withEpisodesMore({ blockType: 'sectionList', source: 'episodes', moreLabel: 'All', moreHref: '/x' }, ctx('/shows/coastal')).moreHref).toBe('/x')
    expect(withEpisodesMore({ blockType: 'sectionList', source: 'episodes', moreLabel: 'All', show: 3 }, ctx('/shows/coastal')).moreHref).toBeUndefined()
    expect(withEpisodesMore({ blockType: 'sectionList', source: 'stories', moreLabel: 'All' }, ctx('/shows/coastal')).moreHref).toBeUndefined()
    expect(withEpisodesMore({ blockType: 'sectionList', source: 'episodes', moreLabel: 'All' }, ctx(null)).moreHref).toBeUndefined()
  })
})
