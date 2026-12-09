import { describe, expect, it } from 'vitest'

import { creditedIds, peopleCards, surnameOf } from './index'

const person = (id: number, name: string, slug: string = name.toLowerCase().replace(/\s+/g, '-')) => ({ id, name, slug, title: null, initials: null, photo: null })

describe('the people index', () => {
  it('sorts by surname, ignoring a suffix', () => {
    expect(surnameOf('Martin Luther King Jr.')).toBe('King')
    expect(surnameOf('Cher')).toBe('Cher')
    const cards = peopleCards([person(1, 'Sandra Averhart'), person(2, 'Dave Dunwoody'), person(3, 'Bob Barrett')], new Set([1, 2, 3]))
    expect(cards.map((c) => c.name)).toEqual(['Sandra Averhart', 'Bob Barrett', 'Dave Dunwoody'])
  })
  it('lists only credited people who have a page', () => {
    const cards = peopleCards([person(1, 'A One'), person(2, 'B Two'), person(3, 'C Three', '')], new Set([1, 3]))
    expect(cards.map((c) => c.id)).toEqual([1])
    expect(cards[0]!.initials).toBe('AO')
  })
  it('reads credited ids from ids or records, once each', () => {
    expect([...creditedIds([{ contributors: [1, { id: 2 }] }, { contributors: [2, null, 'x'] }, {}])]).toEqual([1, 2])
  })
})
