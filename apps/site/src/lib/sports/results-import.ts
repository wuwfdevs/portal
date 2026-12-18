import { boxScoreUrl, parseBoxScore, parseStandings, seasonOf, standingsUrl, type ParsedStandings } from './results'
import type { BoxTable } from './view'

/**
 * The results import: the box scores of games that have finished and the conference standings. One page per request, a pause between requests (the athletics site's
 * robots.txt asks for 30 seconds), and a time budget, so a run reads a few pages and the next run reads the next few. The store is the database; this file holds the order
 * of work and the rules, so it is tested with a fake one and a fake fetch.
 *
 * Rules: a box score the desk entered (`boxScoreSource: desk`) and a standings table the desk entered are never overwritten; a box score whose final score does not agree with
 * the game's is refused, because the page read was not that game's; a page that does not parse is skipped and counted, never half-written.
 */
export interface BoxCandidate {
  id: number | string
  athleticsGameId: string
  teamSlug: string
  startsAt: string
  uwfScore: number | null
  opponentScore: number | null
}
export interface StandingsTarget {
  teamId: number | string
  teamSlug: string
  conference: string | null
}
export interface ResultsStore {
  /** Final games with an athletics id whose box score is missing or due for a re-read, newest first. Never one the desk entered. */
  boxScoreCandidates(limit: number): Promise<BoxCandidate[]>
  saveBoxScore(gameId: number | string, tables: BoxTable[], at: Date): Promise<void>
  /** Notes that the page was tried and had nothing usable, so the game waits a few hours before the next try and does not hold up the games behind it. */
  markBoxScoreTried(gameId: number | string, at: Date): Promise<void>
  standingsTargets(): Promise<StandingsTarget[]>
  /** Writes the table for the team and season, unless the desk entered it. */
  saveStandings(teamId: number | string, parsed: ParsedStandings, sourceUrl: string, at: Date): Promise<'created' | 'updated' | 'kept-desk' | 'unchanged'>
}
export interface ResultsDeps {
  store: ResultsStore
  /** The page's text, or null for any failure (not found, blocked, timed out). */
  fetchText(url: string): Promise<{ status: number; text: string } | null>
  sleep(ms: number): Promise<void>
  now(): Date
}
export interface ResultsOptions {
  /** Pause between two requests to the same site. */
  delayMs: number
  /** Stop starting new requests after this long. */
  budgetMs: number
  maxBoxScores: number
}
export const DEFAULTS: ResultsOptions = { delayMs: 30_000, budgetMs: 230_000, maxBoxScores: 6 }

export interface ResultsResult {
  boxScores: { saved: number; skipped: { gameId: string; reason: string }[] }
  standings: { saved: number; unchanged: number; keptDesk: number; skipped: { team: string; reason: string }[] }
  /** True when the budget ended the run with work left for the next one. */
  stoppedEarly: boolean
}

export async function runResultsImport(deps: ResultsDeps, options: ResultsOptions = DEFAULTS): Promise<ResultsResult> {
  const started = deps.now().getTime()
  const out: ResultsResult = { boxScores: { saved: 0, skipped: [] }, standings: { saved: 0, unchanged: 0, keptDesk: 0, skipped: [] }, stoppedEarly: false }
  let requests = 0
  const outOfTime = () => deps.now().getTime() - started + options.delayMs > options.budgetMs
  const get = async (url: string) => {
    if (requests > 0) await deps.sleep(options.delayMs)
    requests += 1
    return deps.fetchText(url)
  }

  const targets = await deps.store.standingsTargets()
  for (const t of targets) {
    const url = standingsUrl(t.conference, t.teamSlug)
    if (!url) continue
    if (outOfTime()) { out.stoppedEarly = true; break }
    const res = await get(url)
    if (!res || res.status !== 200) { out.standings.skipped.push({ team: t.teamSlug, reason: `page not read (${res?.status ?? 'no answer'})` }); continue }
    const parsed = parseStandings(res.text)
    if (!parsed) { out.standings.skipped.push({ team: t.teamSlug, reason: 'not a standings table' }); continue }
    try {
      const r = await deps.store.saveStandings(t.teamId, parsed, url, deps.now())
      if (r === 'kept-desk') out.standings.keptDesk += 1
      else if (r === 'unchanged') out.standings.unchanged += 1
      else out.standings.saved += 1
    } catch (e) {
      out.standings.skipped.push({ team: t.teamSlug, reason: e instanceof Error ? e.message : String(e) })
    }
  }

  const games = await deps.store.boxScoreCandidates(options.maxBoxScores)
  for (const g of games) {
    if (outOfTime()) { out.stoppedEarly = true; break }
    const url = boxScoreUrl(g.teamSlug, seasonOf(g.startsAt), g.athleticsGameId)
    if (!url) { out.boxScores.skipped.push({ gameId: String(g.id), reason: 'no address' }); continue }
    const res = await get(url)
    const tried = async (reason: string) => {
      out.boxScores.skipped.push({ gameId: String(g.id), reason })
      await deps.store.markBoxScoreTried(g.id, deps.now()).catch(() => undefined)
    }
    if (!res || res.status !== 200) { await tried(`page not read (${res?.status ?? 'no answer'})`); continue }
    const parsed = parseBoxScore(res.text)
    if (parsed.tables.length === 0) { await tried('no box score on the page yet'); continue }
    if (parsed.scores && g.uwfScore !== null && g.opponentScore !== null && (parsed.scores.uwf !== g.uwfScore || parsed.scores.opponent !== g.opponentScore)) {
      await tried(`page's score ${parsed.scores.uwf}-${parsed.scores.opponent} is not the game's ${g.uwfScore}-${g.opponentScore}`)
      continue
    }
    try {
      await deps.store.saveBoxScore(g.id, parsed.tables, deps.now())
      out.boxScores.saved += 1
    } catch (e) {
      out.boxScores.skipped.push({ gameId: String(g.id), reason: e instanceof Error ? e.message : String(e) })
    }
  }
  return out
}
