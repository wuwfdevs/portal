import type { BoxTable, GameView } from './view'

/**
 * Leaders read from the box scores already stored on games (basketball-shaped player tables: columns Player, REB, A, PTS, 3PT as "made-attempted"). Nothing is
 * typed or guessed: a game with no box score adds nothing, a table without those columns is skipped, and a leader needs at least one game.
 */
export interface Leader {
  who: string
  value: number
  /** Per-game average over the games the player appeared in, one decimal; for single-game leaders the plain value. */
  text: string
}
export interface GameLeaders { points: Leader | null; rebounds: Leader | null; assists: Leader | null }
export interface SeasonLeaders { ppg: Leader | null; rpg: Leader | null; apg: Leader | null; threes: Leader | null; games: number }

const num = (s: string | undefined): number | null => {
  if (s === undefined) return null
  const n = Number(s.replace(/[^\d.-]/g, ''))
  return s.trim() !== '' && Number.isFinite(n) ? n : null
}
const made = (s: string | undefined): number | null => {
  const m = /^(\d+)\s*-\s*\d+$/.exec((s ?? '').trim())
  return m ? Number(m[1]) : null
}
const NOT_PLAYERS = /^(total|totals|team|deadball|bench|starters)\b/i

export interface PlayerLine { name: string; points: number; rebounds: number; assists: number; threes: number }

/** The UWF player table of a game: the table named for West Florida that has the columns a leader needs. */
export function uwfPlayers(boxScore: readonly BoxTable[]): PlayerLine[] {
  const t = boxScore.find((x) => /^west florida\b/i.test(x.title) && x.columns.some((c) => /^player$/i.test(c)) && x.columns.some((c) => /^pts$/i.test(c)))
  if (!t) return []
  const col = (re: RegExp) => t.columns.findIndex((c) => re.test(c.trim()))
  const iName = col(/^player$/i), iPts = col(/^pts$/i), iReb = col(/^reb$/i), iAst = col(/^(a|ast)$/i), i3 = col(/^3pt$/i)
  return t.rows.flatMap((r): PlayerLine[] => {
    const name = (r[iName] ?? '').trim()
    if (!name || NOT_PLAYERS.test(name)) return []
    const points = num(r[iPts])
    if (points === null) return []
    return [{ name, points, rebounds: num(r[iReb]) ?? 0, assists: iAst >= 0 ? num(r[iAst]) ?? 0 : 0, threes: made(r[i3]) ?? 0 }]
  })
}

const top = (lines: PlayerLine[], by: (p: PlayerLine) => number): Leader | null => {
  let best: PlayerLine | null = null
  for (const p of lines) if (by(p) > 0 && (!best || by(p) > by(best))) best = p
  return best ? { who: best.name, value: by(best), text: String(by(best)) } : null
}

export function gameLeaders(game: Pick<GameView, 'boxScore'>): GameLeaders {
  const lines = uwfPlayers(game.boxScore)
  return { points: top(lines, (p) => p.points), rebounds: top(lines, (p) => p.rebounds), assists: top(lines, (p) => p.assists) }
}

/** Per-game averages across finished games with a stored box score; a player must have appeared in at least half of those games to lead an average. */
export function seasonLeaders(games: readonly Pick<GameView, 'boxScore' | 'status'>[]): SeasonLeaders {
  const tally = new Map<string, { gp: number; pts: number; reb: number; ast: number; three: number }>()
  let counted = 0
  for (const g of games) {
    if (g.status !== 'final') continue
    const lines = uwfPlayers(g.boxScore)
    if (lines.length === 0) continue
    counted++
    for (const p of lines) {
      const t = tally.get(p.name) ?? { gp: 0, pts: 0, reb: 0, ast: 0, three: 0 }
      t.gp++; t.pts += p.points; t.reb += p.rebounds; t.ast += p.assists; t.three += p.threes
      tally.set(p.name, t)
    }
  }
  const eligible = [...tally.entries()].filter(([, t]) => t.gp * 2 >= counted)
  const best = (value: (t: { gp: number; pts: number; reb: number; ast: number; three: number }) => number, text: (v: number) => string): Leader | null => {
    let who: string | null = null
    let v = 0
    for (const [name, t] of eligible) if (value(t) > v) { v = value(t); who = name }
    return who ? { who, value: v, text: text(v) } : null
  }
  const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1)
  return {
    games: counted,
    ppg: best((t) => t.pts / t.gp, one),
    rpg: best((t) => t.reb / t.gp, one),
    apg: best((t) => t.ast / t.gp, one),
    threes: best((t) => t.three, (v) => String(v)),
  }
}
