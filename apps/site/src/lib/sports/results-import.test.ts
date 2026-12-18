import { describe, expect, it } from 'vitest'

import { boxScoreDue } from './results-store'
import { runResultsImport, type BoxCandidate, type ResultsStore } from './results-import'

const half = (uwf: number, opp: number) => `<table><caption>Team Score By Half</caption><thead><tr><th>Team</th><th>Total F</th></tr></thead><tbody><tr><td>UWF West Florida</td><td>${uwf}</td></tr><tr><td>Them</td><td>${opp}</td></tr></tbody></table>`
const standings = `<table><caption>2026-27 Women's Basketball Standings</caption><thead><tr><th>School</th><th>W-L</th></tr></thead><tbody><tr><td>A</td><td>1-0</td></tr><tr><td>West Florida</td><td>0-1</td></tr></tbody></table>`

function fake(candidates: BoxCandidate[], pages: Record<string, { status: number; text: string }>, standingResult: 'created' | 'kept-desk' = 'created') {
  const log = { saved: [] as string[], tried: [] as string[], urls: [] as string[], sleeps: [] as number[], standings: 0 }
  let clock = 0
  const store: ResultsStore = {
    boxScoreCandidates: async () => candidates,
    saveBoxScore: async (id) => { log.saved.push(String(id)) },
    markBoxScoreTried: async (id) => { log.tried.push(String(id)) },
    standingsTargets: async () => [{ teamId: 1, teamSlug: 'womens-basketball', conference: 'ASUN' }, { teamId: 2, teamSlug: 'womens-golf', conference: 'ASUN' }],
    saveStandings: async () => { log.standings += 1; return standingResult },
  }
  const deps = {
    store,
    fetchText: async (url: string) => { log.urls.push(url); return pages[url] ?? { status: 404, text: '' } },
    sleep: async (ms: number) => { log.sleeps.push(ms); clock += ms },
    now: () => new Date(clock),
  }
  return { deps, log }
}
const cand = (id: number, uwf = 58, opp = 86): BoxCandidate => ({ id, athleticsGameId: String(id), teamSlug: 'womens-basketball', startsAt: '2027-01-09T18:00:00Z', uwfScore: uwf, opponentScore: opp })
const url = (id: number) => `https://goargos.com/sports/womens-basketball/stats/2026-27/x/boxscore/${id}`

describe('runResultsImport', () => {
  it('saves a box score whose score agrees, pauses between requests, and reads only teams it knows a page for', async () => {
    const { deps, log } = fake([cand(1)], { 'https://asunsports.org/standings.aspx?path=wbball': { status: 200, text: standings }, [url(1)]: { status: 200, text: half(58, 86) } })
    const r = await runResultsImport(deps, { delayMs: 30_000, budgetMs: 230_000, maxBoxScores: 6 })
    expect(r.boxScores.saved).toBe(1)
    expect(r.standings.saved).toBe(1)
    expect(log.urls).toHaveLength(2)
    expect(log.sleeps).toEqual([30_000])
  })
  it('refuses a page whose score is another game\'s, and marks the game tried', async () => {
    const { deps, log } = fake([cand(2)], { [url(2)]: { status: 200, text: half(70, 60) } })
    const r = await runResultsImport(deps, { delayMs: 0, budgetMs: 1e9, maxBoxScores: 6 })
    expect(r.boxScores.saved).toBe(0)
    expect(r.boxScores.skipped[0]!.reason).toMatch(/not the game's/)
    expect(log.tried).toEqual(['2'])
  })
  it('skips a missing page and a page with no tables, without stopping the next game', async () => {
    const { deps, log } = fake([cand(3), cand(4), cand(5)], { [url(4)]: { status: 200, text: '<html>soon</html>' }, [url(5)]: { status: 200, text: half(58, 86) } })
    const r = await runResultsImport(deps, { delayMs: 0, budgetMs: 1e9, maxBoxScores: 6 })
    expect(r.boxScores.saved).toBe(1)
    expect(log.tried).toEqual(['3', '4'])
  })
  it('stops when the time budget is spent and says so', async () => {
    const { deps, log } = fake([cand(6), cand(7), cand(8)], { [url(6)]: { status: 200, text: half(58, 86) }, [url(7)]: { status: 200, text: half(58, 86) }, [url(8)]: { status: 200, text: half(58, 86) } })
    const r = await runResultsImport(deps, { delayMs: 30_000, budgetMs: 70_000, maxBoxScores: 6 })
    expect(r.stoppedEarly).toBe(true)
    expect(log.urls.length).toBeLessThan(4)
  })
  it('counts a desk-entered standings table as kept', async () => {
    const { deps } = fake([], { 'https://asunsports.org/standings.aspx?path=wbball': { status: 200, text: standings } }, 'kept-desk')
    expect((await runResultsImport(deps)).standings.keptDesk).toBe(1)
  })
})

describe('boxScoreDue', () => {
  const now = new Date('2027-01-10T12:00:00Z')
  it('is due when never tried, and waits six hours after a try with nothing to show', () => {
    expect(boxScoreDue({ hasBoxScore: false, triedAt: null, startsAt: '2027-01-09T18:00:00Z' }, now)).toBe(true)
    expect(boxScoreDue({ hasBoxScore: false, triedAt: '2027-01-10T10:00:00Z', startsAt: '2027-01-09T18:00:00Z' }, now)).toBe(false)
    expect(boxScoreDue({ hasBoxScore: false, triedAt: '2027-01-10T05:00:00Z', startsAt: '2027-01-09T18:00:00Z' }, now)).toBe(true)
  })
  it('re-reads a fresh box score once for corrections, and an old one never', () => {
    expect(boxScoreDue({ hasBoxScore: true, triedAt: '2027-01-10T05:00:00Z', startsAt: '2027-01-09T18:00:00Z' }, now)).toBe(true)
    expect(boxScoreDue({ hasBoxScore: true, triedAt: '2027-01-02T05:00:00Z', startsAt: '2026-12-20T18:00:00Z' }, now)).toBe(false)
  })
})
