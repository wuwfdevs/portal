import { describe, expect, it } from 'vitest'

import { boxScoreUrl, parseBoxScore, parseStandings, seasonOf, standingsUrl } from './results'

const box = `<html><body>
<table class="sidearm-table"><caption>Team Score By Half</caption><thead><tr><th>Team</th><th>1</th><th>2</th><th>Total F</th><th>Records</th></tr></thead>
<tbody><tr><td>UWF West Florida</td><td>16</td><td>42</td><td>58</td><td>1-3</td></tr><tr><td>Winner FSU Florida St.</td><td>18</td><td>68</td><td>86</td><td>4-0</td></tr></tbody></table>
<table><caption>West Florida 58</caption><thead><tr><th>##</th><th>Player</th><th>PTS</th></tr></thead><tbody><tr><td>02</td><td>02 Tyre, Annarose</td><td>19</td></tr></tbody></table>
<table><thead><tr><th>Team Summary</th><th>FG</th></tr></thead><tbody><tr><td>1st</td><td>6-13</td></tr></tbody></table>
<table><caption>Play By Play - 1st</caption><thead><tr><th>Time</th><th>Play</th></tr></thead><tbody><tr><td>10:00</td><td>Jump ball</td></tr></tbody></table>
</body></html>`

describe('parseBoxScore', () => {
  it('keeps captioned tables, leaves out play-by-play and uncaptioned tables, and reads the final score', () => {
    const r = parseBoxScore(box)
    expect(r.tables.map((t) => t.title)).toEqual(['Team Score By Half', 'West Florida 58'])
    expect(r.tables[1]).toEqual({ title: 'West Florida 58', columns: ['##', 'Player', 'PTS'], rows: [['02', '02 Tyre, Annarose', '19']] })
    expect(r.scores).toEqual({ uwf: 58, opponent: 86 })
  })
  it('reads nothing from a page with no tables, and no score when the half table is missing', () => {
    expect(parseBoxScore('<html><body>Not found</body></html>')).toEqual({ tables: [], scores: null })
    expect(parseBoxScore(box.replace('Team Score By Half', 'Something else')).scores).toBeNull()
  })
  it('refuses a table larger than the page that was checked', () => {
    const rows = Array.from({ length: 200 }, (_, i) => `<tr><td>${i}</td><td>x</td></tr>`).join('')
    expect(parseBoxScore(`<table><caption>Big</caption><thead><tr><th>a</th><th>b</th></tr></thead><tbody>${rows}</tbody></table>`).tables).toEqual([])
  })
})

describe('parseStandings', () => {
  const html = `<table class="sidearm-standings-table"><caption>2026-27 Women's Basketball Standings</caption><thead><tr><th>School</th><th>School Name</th><th>Conf. W-L</th><th>W-L</th></tr></thead>
  <tbody><tr><td>North Florida</td><td>North Florida</td><td>0-0</td><td>8-5</td></tr><tr><td>West Florida</td><td>West Florida</td><td>0-0</td><td>5-7</td></tr></tbody></table>`
  it('drops the hidden duplicate school column and reads the season from the caption', () => {
    expect(parseStandings(html)).toEqual({
      seasonLabel: '2026-27', columns: ['School', 'Conf. W-L', 'W-L'],
      rows: [{ school: 'North Florida', cells: ['0-0', '8-5'] }, { school: 'West Florida', cells: ['0-0', '5-7'] }],
    })
  })
  it('refuses a page that is not a standings table', () => {
    expect(parseStandings('<html>500</html>')).toBeNull()
    expect(parseStandings(html.replace('Standings', 'Roster'))).toBeNull()
  })
})

describe('addresses', () => {
  it('builds the box score address from the sport, season and game id only', () => {
    expect(boxScoreUrl('womens-basketball', '2026-27', '10816')).toBe('https://goargos.com/sports/womens-basketball/stats/2026-27/x/boxscore/10816')
    expect(boxScoreUrl('../x', '2026-27', '1')).toBeNull()
    expect(boxScoreUrl('football', '2026', '1')).toBeNull()
    expect(boxScoreUrl('football', '2026-27', '1/../2')).toBeNull()
  })
  it('puts a game in the academic year it belongs to', () => {
    expect(seasonOf('2026-11-20T18:00:00Z')).toBe('2026-27')
    expect(seasonOf('2027-02-05T18:00:00Z')).toBe('2026-27')
    expect(seasonOf('2027-09-02T18:00:00Z')).toBe('2027-28')
  })
  it('knows a conference page only for a sport it was checked for', () => {
    expect(standingsUrl('ASUN', 'womens-basketball')).toBe('https://asunsports.org/standings.aspx?path=wbball')
    expect(standingsUrl('uac', 'football')).toBe('https://uacsports.com/standings.aspx?path=football')
    expect(standingsUrl('ASUN', 'football')).toBeNull()
    expect(standingsUrl(null, 'football')).toBeNull()
  })
})
