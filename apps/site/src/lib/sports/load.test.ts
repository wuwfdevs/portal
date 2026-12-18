import { describe, expect, it } from 'vitest'

import { boxTablesOf, recordText } from './load'
import type { GameView } from './view'

describe('boxTablesOf', () => {
  it('keeps well-formed tables and drops the rest instead of guessing', () => {
    const tables = boxTablesOf([{ title: 'West Florida', columns: ['Player', 'Pts'], rows: [['A. Smith', 12], ['B. Jones', null]] }, { title: 'bad' }, 7, null])
    expect(tables).toEqual([{ title: 'West Florida', columns: ['Player', 'Pts'], rows: [['A. Smith', '12'], ['B. Jones', '']] }])
  })
  it('accepts the { tables } wrapper and nothing stored', () => {
    expect(boxTablesOf({ tables: [{ title: 'T', columns: ['a'], rows: [] }] })).toHaveLength(1)
    expect(boxTablesOf(null)).toEqual([])
  })
})

describe('recordText', () => {
  const g = (o: Partial<GameView>) => ({ kind: 'contest', status: 'final', outcome: 'win', isConference: false, ...o }) as GameView
  it('counts only finished head-to-head games with an outcome', () => {
    const r = recordText([g({}), g({}), g({ outcome: 'loss' }), g({ status: 'scheduled', outcome: null }), g({ kind: 'meet' })])
    expect(r.text).toBe('2-1')
    expect(r.played).toBe(3)
  })
})

import { toStandingsView } from './load'
import { bodyBlocks } from '@/blocks/body'

describe('toStandingsView', () => {
  it('flattens the stored table and keeps West Florida as the highlight', () => {
    const v = toStandingsView({ id: 1, team: 1, seasonLabel: '2026-27', conference: 'ASUN', highlight: null, columns: [{ label: 'School' }, { label: 'Conf' }], rows: [{ school: 'West Florida', cells: [{ value: '5-1' }, { value: null }] }], source: 'desk', sourceUrl: null, note: ' ', updatedAt: '', createdAt: '' } as never)
    expect(v).toMatchObject({ highlight: 'West Florida', columns: ['School', 'Conf'], rows: [{ school: 'West Florida', cells: ['5-1', ''] }], source: 'desk', note: null })
  })
})

describe('story blocks', () => {
  it('offers the three sports blocks to editors', () => {
    const slugs = bodyBlocks.map((b) => b.slug)
    expect(slugs).toEqual(expect.arrayContaining(['sportsGameBand', 'sportsBoxScore', 'sportsStandings']))
  })
})
