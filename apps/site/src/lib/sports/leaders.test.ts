import { describe, expect, it } from 'vitest'

import { gameLeaders, seasonLeaders, uwfPlayers } from './leaders'
import type { BoxTable } from './view'

const cols = ['##', 'Player', 'GS', 'MIN', 'FG', '3PT', 'FT', 'ORB-DRB', 'REB', 'PF', 'A', 'TO', 'BLK', 'STL', 'PTS']
const row = (name: string, three: string, reb: string, a: string, pts: string): string[] => ['1', name, '*', '30', '4-9', three, '0-0', '1-3', reb, '2', a, '1', '0', '1', pts]
const table = (rows: string[][]): BoxTable[] => [
  { title: 'Team Score By Half', columns: ['Team', '1', '2', 'Total'], rows: [['West Florida', '20', '30', '50']] },
  { title: 'West Florida 58', columns: cols, rows: [...rows, ['', 'Totals', '', '200', '', '', '', '', '30', '', '', '', '', '', '58']] },
  { title: 'Florida St. 86', columns: cols, rows: [row('Other Player', '9-9', '99', '99', '99')] },
]

describe('uwfPlayers', () => {
  it('reads only the West Florida player table and drops totals', () => {
    expect(uwfPlayers(table([row('A. Smith', '2-5', '6', '3', '14')])).map((p) => p.name)).toEqual(['A. Smith'])
  })
  it('returns nothing without a usable table', () => expect(uwfPlayers([{ title: 'Points in Paint', columns: ['Team', 'Total'], rows: [] }])).toEqual([]))
})

describe('gameLeaders', () => {
  it('names the top scorer, rebounder and passer', () => {
    const g = gameLeaders({ boxScore: table([row('A. Smith', '2-5', '6', '3', '14'), row('B. Jones', '0-3', '9', '5', '8')]) })
    expect([g.points?.who, g.rebounds?.who, g.assists?.who]).toEqual(['A. Smith', 'B. Jones', 'B. Jones'])
    expect(g.points?.text).toBe('14')
  })
})

describe('seasonLeaders', () => {
  const games = [
    { status: 'final' as const, boxScore: table([row('A. Smith', '2-5', '6', '3', '14'), row('B. Jones', '0-3', '9', '5', '8')]) },
    { status: 'final' as const, boxScore: table([row('A. Smith', '1-2', '4', '1', '10'), row('C. Rare', '3-3', '20', '9', '30')]) },
    { status: 'final' as const, boxScore: [] },
    { status: 'final' as const, boxScore: table([row('A. Smith', '3-4', '2', '2', '12')]) },
  ]
  it('averages over the games with a box score and needs half of them', () => {
    const l = seasonLeaders(games)
    expect(l.games).toBe(3)
    expect(l.ppg).toMatchObject({ who: 'A. Smith', text: '12.0' })
    expect(l.threes).toMatchObject({ who: 'A. Smith', text: '6' })
    expect(l.rpg?.who).toBe('A. Smith')
  })
  it('is empty with no box scores', () => expect(seasonLeaders([{ status: 'final', boxScore: [] }])).toMatchObject({ games: 0, ppg: null }))
})
