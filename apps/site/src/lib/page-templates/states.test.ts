import { describe, expect, it } from 'vitest'

import { drawsTemplate, hasLivePage, mayGetOwnPage, recordPageStates, templateCounts } from './states'

const show = (id: number, over: Record<string, unknown> = {}) => ({ id, name: `Show ${id}`, path: `/shows/s${id}`, kind: 'original', theme: null, ...over })

describe('which page draws a record', () => {
  it('puts a show\'s home page in another set before its own page, and counts it as its one page', () => {
    const rows = recordPageStates(
      'show',
      [show(7)],
      [{ id: 55, title: 'Unearthing Florida', record: 7, live: false }],
      [{ id: 41, title: 'Unearthing Florida', record: 7, live: true, setName: 'Unearthing Florida' }],
    )
    expect(rows[0]).toMatchObject({ state: 'home', page: { id: 41, setName: 'Unearthing Florida' } })
    expect(mayGetOwnPage(rows[0].state)).toBe(false)
    expect(hasLivePage(rows[0].state)).toBe(true)
  })

  it('tells a published own page from a draft one, which still draws the template', () => {
    const rows = recordPageStates('show', [show(1), show(2), show(3)], [
      { id: 10, title: 'One', record: 1, live: true },
      { id: 11, title: 'Two', record: 2, live: false },
    ])
    expect(rows.map((r) => r.state)).toEqual(['own', 'own-draft', 'template'])
    expect(drawsTemplate('own-draft')).toBe(true)
    expect(mayGetOwnPage('own-draft')).toBe(false)
    expect(templateCounts(rows)).toEqual({ drawn: 2, own: 1, drafts: 1 })
  })

  it('keeps a themed show, a syndicated program and a show with no address out of the template', () => {
    const rows = recordPageStates('show', [show(1, { theme: 'barefoot' }), show(2, { kind: 'syndicated' }), show(3, { path: null })], [])
    expect(rows.map((r) => r.state)).toEqual(['coded', 'syndicated', 'no-address'])
    expect(templateCounts(rows)).toEqual({ drawn: 0, own: 0, drafts: 0 })
  })

  it('ignores a home page that is not published, and home pages for anything but a show', () => {
    expect(recordPageStates('show', [show(7)], [], [{ id: 41, title: 'x', record: 7, live: false }])[0].state).toBe('template')
    expect(recordPageStates('section', [{ id: 7, name: 'News', slug: 'news' }], [], [{ id: 41, title: 'x', record: 7, live: true }])[0]).toMatchObject({ state: 'template', address: '/news' })
  })

  it('prefers the live page when a record has a live page and a draft', () => {
    const rows = recordPageStates('topic', [{ id: 3, name: 'Storms', slug: 'storms' }], [
      { id: 20, title: 'draft', record: 3, live: false },
      { id: 21, title: 'live', record: 3, live: true },
    ])
    expect(rows[0]).toMatchObject({ state: 'own', page: { id: 21 } })
  })
})
