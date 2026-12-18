/**
 * Reading results from pages the athletics department and the conferences publish (agreed with UWF Athletics, 2026-12-18): a game's box score from the
 * athletics site, and a conference's standings from the conference's site. Pure: no network, no database. A page is read only for the plain HTML tables it
 * already prints; anything that does not look like what was checked (Dec 2026) is refused, never guessed at, so a redesign leaves the desk's entries standing
 * instead of putting wrong numbers on the page.
 *
 * What was checked: a GoArgos box score is server-rendered `<table>`s with captions ("Team Score By Half", one player table per team captioned "West Florida 58",
 * small team-stat tables, and "Play By Play" tables that are left out here); its address needs only the sport, the season and the game's id (the opponent's slug in
 * the address is ignored). The ASUN and UAC standings are one `sidearm-standings-table` each, with a hidden duplicate "School Name" column.
 */
import { parseHTML } from 'linkedom'

import type { BoxTable } from './view'

export const GOARGOS = 'https://goargos.com'

/** Most rows and columns one stored table may have, and the longest cell: a page that prints more is not the page that was checked. */
const MAX_ROWS = 80
const MAX_COLS = 24
const MAX_CELL = 120

const clean = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim()

/** The address of a game's box score on the athletics site. `sportSlug` is the team's slug ("womens-basketball"), `season` "2026-27". */
export function boxScoreUrl(sportSlug: string, season: string, athleticsGameId: string): string | null {
  if (!/^[a-z][a-z-]{1,60}$/.test(sportSlug) || !/^\d{4}-\d{2}$/.test(season) || !/^\d{1,9}$/.test(athleticsGameId)) return null
  return `${GOARGOS}/sports/${sportSlug}/stats/${season}/x/boxscore/${athleticsGameId}`
}

/** The season a game is in, by the academic year: a game in August to December belongs to the year starting then, anything else to the year before. "2026-27". */
export function seasonOf(startsAt: string | Date): string {
  const d = new Date(startsAt)
  const y = d.getUTCMonth() >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`
}

interface RawTable {
  caption: string
  rows: string[][]
}

function tablesOf(html: string): RawTable[] {
  const { document } = parseHTML(html)
  return [...document.querySelectorAll('table')].map((t) => ({
    caption: clean(t.querySelector('caption')?.textContent),
    rows: [...t.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th,td')].map((c) => clean(c.textContent))),
  }))
}

const fits = (t: RawTable): boolean => t.rows.length >= 2 && t.rows.length <= MAX_ROWS && t.rows.every((r) => r.length <= MAX_COLS && r.every((c) => c.length <= MAX_CELL))

export interface ParsedBoxScore {
  tables: BoxTable[]
  /** From the "Team Score By Half" table: the two final scores, West Florida's first. Null when that table is absent or unreadable. */
  scores: { uwf: number; opponent: number } | null
}

const isUwf = (s: string) => /\bUWF\b|West Florida/i.test(s)

/** The box score's tables, in the page's order, without the play-by-play, and the final score it prints. Empty `tables` when the page holds nothing usable. */
export function parseBoxScore(html: string): ParsedBoxScore {
  const kept = tablesOf(html).filter((t) => t.caption && !/^play[- ]by[- ]play/i.test(t.caption) && fits(t))
  const tables: BoxTable[] = kept.map((t) => ({ title: t.caption, columns: t.rows[0]!, rows: t.rows.slice(1) }))
  let scores: ParsedBoxScore['scores'] = null
  const half = kept.find((t) => /score by (half|period|quarter|inning)/i.test(t.caption))
  if (half) {
    const col = half.rows[0]!.findIndex((c) => /^total/i.test(c))
    const val = (r: string[] | undefined) => (r && col > 0 && /^\d{1,3}$/.test(r[col] ?? '') ? Number(r[col]) : null)
    const body = half.rows.slice(1)
    const uwfRow = body.find((r) => isUwf(r[0] ?? ''))
    const other = body.find((r) => r !== uwfRow)
    const a = val(uwfRow)
    const b = val(other)
    if (a !== null && b !== null) scores = { uwf: a, opponent: b }
  }
  return { tables, scores }
}

export interface ParsedStandings {
  seasonLabel: string
  columns: string[]
  rows: { school: string; cells: string[] }[]
}

/** A conference's standings table: its season from its caption, its header and a row per school. The hidden duplicate "School Name" column is dropped. Null when it is not that table. */
export function parseStandings(html: string): ParsedStandings | null {
  const t = tablesOf(html).find((x) => /standings/i.test(x.caption) && x.rows.length >= 3)
  if (!t || !fits(t)) return null
  const seasonLabel = /^(\d{4}-\d{2})\b/.exec(t.caption)?.[1]
  if (!seasonLabel) return null
  const header = t.rows[0]!
  const dup = header[1] && /^school name$/i.test(header[1]) ? 1 : -1
  const drop = (r: string[]) => r.filter((_, i) => i !== dup)
  const columns = drop(header)
  if (columns.length < 2) return null
  const rows = t.rows
    .slice(1)
    .map(drop)
    .filter((r) => r.length === columns.length && r[0])
    .map((r) => ({ school: r[0]!, cells: r.slice(1) }))
  return rows.length >= 2 ? { seasonLabel, columns, rows } : null
}

/** The conference sites' sport codes, by the team's slug. A team with no entry for its conference is not read: it is entered by the desk. */
const CODES: Record<string, Record<string, string>> = {
  ASUN: {
    baseball: 'baseball', 'mens-basketball': 'mbball', 'womens-basketball': 'wbball', softball: 'softball', 'womens-volleyball': 'wvball',
    'mens-tennis': 'mten', 'womens-tennis': 'wten', 'mens-soccer': 'msoc', 'womens-soccer': 'wsoc', 'mens-lacrosse': 'mlax', 'womens-lacrosse': 'wlax',
  },
  UAC: { football: 'football', baseball: 'baseball', 'mens-basketball': 'mbball', 'womens-basketball': 'wbball', softball: 'softball', 'womens-soccer': 'wsoc', 'womens-tennis': 'wten', 'womens-volleyball': 'wvball' },
}
const HOSTS: Record<string, string> = { ASUN: 'https://asunsports.org', UAC: 'https://uacsports.com' }

export function standingsUrl(conference: string | null | undefined, teamSlug: string): string | null {
  const key = (conference ?? '').trim().toUpperCase()
  const code = CODES[key]?.[teamSlug]
  return code ? `${HOSTS[key]}/standings.aspx?path=${code}` : null
}
