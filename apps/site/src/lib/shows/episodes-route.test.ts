import { describe, expect, it } from 'vitest'

import { episodesHref, parseEpisodesPath } from './episodes-route'

describe('a show’s episodes list', () => {
  it('reads the first page and later pages', () => {
    expect(parseEpisodesPath('/shows/unearthing-florida/episodes')).toEqual({ showPath: '/shows/unearthing-florida', page: 1 })
    expect(parseEpisodesPath('/shows/unearthing-florida/episodes/page/3')).toEqual({ showPath: '/shows/unearthing-florida', page: 3 })
  })
  it('is nothing else: page 1 by number, a bad number, an episode, the show itself', () => {
    for (const p of ['/shows/x/episodes/page/1', '/shows/x/episodes/page/abc', '/shows/x/episodes/extra', '/shows/x/2026-01-01/episodes', '/shows/x', '/episodes', '/shows/x/episodes/episodes'])
      expect(parseEpisodesPath(p), p).toBeNull()
  })
  it('builds the addresses', () => {
    expect(episodesHref('/shows/x')).toBe('/shows/x/episodes')
    expect(episodesHref('/shows/x', 2)).toBe('/shows/x/episodes/page/2')
  })
})
