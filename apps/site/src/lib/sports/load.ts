/**
 * The database reads behind the public Sports pages. Every read goes through access control (`overrideAccess: false`), is shaped into plain JSON
 * (`GameView`), and is cached under the `sports` tag the Sports collections already revalidate on save. The cache is also short, because a score the
 * desk types is news within a minute and the clock moves a game from "upcoming" to "live" without anyone saving.
 */
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Where } from 'payload'

import { trackFromAudio, type Track } from '@/lib/player/track'
import type { Game, GameUpdate, Post, Standing, Team } from '@/payload-types'

import { SPORTS_TAG } from '@/collections/Sports/hooks'

import { formatRecord, recordOf, type TeamRecord } from './record'
import type { BoxTable, GameView, MediaMode } from './view'

const REVALIDATE = 60

export interface TeamView {
  id: number
  name: string
  slug: string
  sport: string
  gender: 'men' | 'women' | 'coed'
  kind: 'contest' | 'meet'
  conference: string | null
  summary: string | null
  rosterUrl: string | null
}

export interface StoryView {
  id: number
  title: string
  dek: string | null
  href: string
  publishedAt: string | null
  teamId: number | null
  gameId: number | null
  image: { url: string; alt: string } | null
  byline: string | null
  track: Track | null
}

const rel = <T extends object>(v: T | number | null | undefined): T | null => (v && typeof v === 'object' ? v : null)
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const iso = (v: unknown): string | null => {
  const t = typeof v === 'string' || typeof v === 'number' || v instanceof Date ? new Date(v).getTime() : NaN
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

export function toTeamView(t: Team): TeamView {
  return {
    id: t.id, name: t.name, slug: t.slug, sport: t.sport, gender: (t.gender ?? 'women') as TeamView['gender'], kind: (t.kind ?? 'contest') as TeamView['kind'],
    conference: text(t.conference), summary: text(t.summary), rosterUrl: text(t.rosterUrl),
  }
}

/** Box score tables as stored (`{ title, columns, rows }`), kept only where they have the right shape: a malformed table is dropped, not guessed at. */
export function boxTablesOf(value: unknown): BoxTable[] {
  const list = Array.isArray(value) ? value : value && typeof value === 'object' && Array.isArray((value as { tables?: unknown }).tables) ? (value as { tables: unknown[] }).tables : []
  return list.flatMap((t): BoxTable[] => {
    if (!t || typeof t !== 'object') return []
    const { title, columns, rows } = t as { title?: unknown; columns?: unknown; rows?: unknown }
    if (!Array.isArray(columns) || !Array.isArray(rows)) return []
    return [{ title: text(title) ?? '', columns: columns.map(String), rows: rows.filter(Array.isArray).map((r) => (r as unknown[]).map((c) => (c === null || c === undefined ? '' : String(c)))) }]
  })
}

export function toGameView(g: Game): GameView | null {
  const team = rel<Team>(g.team)
  const startsAt = iso(g.startsAt)
  if (!team || !startsAt) return null
  const media = g.media ?? {}
  const mode = (['wuwf-video', 'embed', 'external', 'audio', 'none'] as const).find((m) => m === media.mode) ?? 'none'
  return {
    id: g.id, teamId: team.id, teamName: team.name, teamSlug: team.slug, kind: (team.kind ?? 'contest') as GameView['kind'],
    opponent: text(g.opponent), eventName: text(g.eventName), homeAway: (g.homeAway ?? null) as GameView['homeAway'], startsAt, allDay: Boolean(g.allDay),
    status: g.status as GameView['status'], statusUpdatedAt: iso(g.statusUpdatedAt), venue: text(g.venue), location: text(g.location), isConference: Boolean(g.isConference),
    uwfScore: num(g.result?.uwfScore), opponentScore: num(g.result?.opponentScore), outcome: (g.result?.outcome ?? null) as GameView['outcome'], note: text(g.result?.note),
    periods: (g.result?.periods ?? []).flatMap((p) => (p.label && num(p.uwf) !== null && num(p.opponent) !== null ? [{ label: p.label, uwf: p.uwf, opponent: p.opponent }] : [])),
    meetSummary: text(g.meet?.summary), mediaMode: mode as MediaMode, externalUrl: text(media.externalUrl), externalLabel: text(media.externalLabel), audioChannel: text(media.audioChannel),
    ticketsUrl: text(g.ticketsUrl), boxScore: boxTablesOf(g.boxScore), boxScoreSource: (g.boxScoreSource ?? null) as GameView['boxScoreSource'],
    gameDay: { doors: text(g.gameDay?.doors), parking: text(g.gameDay?.parking), students: text(g.gameDay?.students) },
  }
}

const sitePath = (v: unknown): string | null => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : null)
/** The id of a story's lead picture: its first featured picture block, else the first slide of a featured gallery. Bare ids only (the read is depth 0). */
function leadMediaId(p: Post): number | null {
  for (const item of p.featuredMedia ?? []) {
    if (item.blockType === 'mediaBlock' && typeof item.media === 'number') return item.media
    if (item.blockType === 'gallery') for (const slide of item.images ?? []) if (typeof slide.image === 'number') return slide.image
  }
  return null
}
const idOf = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'number' ? (v as { id: number }).id : null)
function toStory(p: Post): StoryView | null {
  const href = sitePath((p as { path?: unknown }).path)
  return href && p.title ? { id: p.id, title: p.title, dek: text((p as { dek?: unknown }).dek), href, publishedAt: iso((p as { publishedAt?: unknown }).publishedAt), teamId: idOf(p.team), gameId: idOf(p.game), image: null, byline: null, track: null } : null
}

const readTeams = async (): Promise<TeamView[]> => {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'teams', depth: 0, limit: 100, pagination: false, overrideAccess: false, where: { active: { equals: true } }, sort: ['sortOrder', 'name'] })
  return found.docs.map(toTeamView)
}
export const loadTeams = unstable_cache(readTeams, ['sports-teams'], { revalidate: REVALIDATE, tags: [SPORTS_TAG] })

const readGames = async (where: 'all' | number): Promise<GameView[]> => {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({
    collection: 'games', depth: 1, limit: 1000, pagination: false, overrideAccess: false, sort: 'startsAt',
    ...(where === 'all' ? {} : { where: { team: { equals: where } } }),
  })
  return found.docs.flatMap((g) => toGameView(g) ?? [])
}
/** Every game of every active team (the landing page), or one team's games. */
export const loadGames = unstable_cache(readGames, ['sports-games'], { revalidate: REVALIDATE, tags: [SPORTS_TAG] })

const readGame = async (id: number): Promise<GameView | null> => {
  const payload = await getPayload({ config: configPromise })
  try {
    return toGameView(await payload.findByID({ collection: 'games', id, depth: 1, overrideAccess: false }))
  } catch {
    return null
  }
}
export const loadGame = unstable_cache(readGame, ['sports-game'], { revalidate: REVALIDATE, tags: [SPORTS_TAG] })

/** Stories that name a game, or a team, newest first. Published only. */
const readStories = async (by: { game?: number; team?: number; topic?: string; limit?: number }): Promise<StoryView[]> => {
  const payload = await getPayload({ config: configPromise })
  const where: Where = by.topic ? { 'categories.slug': { equals: by.topic } } : by.game ? { game: { equals: by.game } } : by.team ? { or: [{ team: { equals: by.team } }, { 'game.team': { equals: by.team } }] } : { or: [{ game: { exists: true } }, { team: { exists: true } }] }
  const found = await payload.find({ collection: 'posts', depth: 0, draft: false, limit: by.limit ?? 12, overrideAccess: false, sort: '-publishedAt', where })
  const stories = found.docs.flatMap((p) => {
    const st = toStory(p)
    return st ? [{ st, p, mediaId: leadMediaId(p) }] : []
  })
  const ids = [...new Set(stories.flatMap((x) => (x.mediaId ? [x.mediaId] : [])))]
  const pics = new Map<number, { url: string; alt: string }>()
  if (ids.length > 0) {
    const media = await payload.find({ collection: 'media', depth: 0, limit: ids.length, pagination: false, overrideAccess: false, where: { id: { in: ids } } })
    for (const m of media.docs) {
      const url = m.sizes?.large?.url ?? m.sizes?.medium?.url ?? m.url
      if (url) pics.set(m.id, { url, alt: typeof m.alt === 'string' ? m.alt : '' })
    }
  }
  const audioIds = [...new Set(stories.flatMap((x) => (typeof x.p.featuredAudio === 'number' ? [x.p.featuredAudio] : [])))]
  const audio = new Map<number, Track>()
  if (audioIds.length > 0) {
    const found2 = await payload.find({ collection: 'audio', depth: 0, limit: audioIds.length, pagination: false, overrideAccess: false, where: { id: { in: audioIds } } })
    for (const a of found2.docs) {
      const owner = stories.find((x) => x.p.featuredAudio === a.id)
      const t = trackFromAudio(a, { title: owner?.st.title, href: owner?.st.href })
      if (t) audio.set(a.id, t)
    }
  }
  const authorIds = [...new Set(stories.flatMap((x) => (x.p.contributors ?? []).filter((c): c is number => typeof c === 'number').slice(0, 2)))]
  const names = new Map<number, string>()
  if (authorIds.length > 0) {
    const people = await payload.find({ collection: 'contributors', depth: 0, limit: authorIds.length, pagination: false, overrideAccess: false, where: { id: { in: authorIds } } })
    for (const c of people.docs) names.set(c.id, c.name)
  }
  return stories.map(({ st, p, mediaId }) => ({
    ...st,
    image: mediaId ? (pics.get(mediaId) ?? null) : null,
    track: typeof p.featuredAudio === 'number' ? (audio.get(p.featuredAudio) ?? null) : null,
    byline: (p.contributors ?? []).flatMap((c) => (typeof c === 'number' && names.get(c) ? [names.get(c) as string] : [])).slice(0, 2).join(' and ') || null,
  }))
}
export const loadStories = unstable_cache(readStories, ['sports-stories'], { revalidate: REVALIDATE, tags: [SPORTS_TAG, 'posts'] })

/** A team's record in words, "7–3" (with ties "7–3–1"), from its finished games. */
export function recordText(games: readonly GameView[]): { record: TeamRecord; text: string; played: number } {
  const finals = games.filter((g) => g.kind === 'contest' && g.status === 'final' && g.outcome)
  const record = recordOf(finals.map((g) => ({ kind: g.kind, status: g.status, outcome: g.outcome, isConference: g.isConference })))
  return { record, played: finals.length, text: formatRecord(record.wins, record.losses, record.ties) }
}

export interface StandingsView {
  id: number
  conference: string
  seasonLabel: string
  highlight: string
  columns: string[]
  rows: { school: string; cells: string[] }[]
  source: 'feed' | 'desk'
  sourceUrl: string | null
  note: string | null
}

export function toStandingsView(s: Standing): StandingsView {
  return {
    id: s.id, conference: s.conference, seasonLabel: s.seasonLabel, highlight: text(s.highlight) ?? 'West Florida',
    columns: (s.columns ?? []).map((c) => c.label), rows: (s.rows ?? []).map((r) => ({ school: r.school, cells: (r.cells ?? []).map((c) => c.value ?? '') })),
    source: s.source === 'feed' ? 'feed' : 'desk', sourceUrl: text(s.sourceUrl), note: text(s.note),
  }
}

/** The newest table for a team (by season), or null when no one has entered one: the page then shows nothing, not a guess. */
const readStandings = async (teamId: number): Promise<StandingsView | null> => {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'standings', depth: 0, limit: 1, overrideAccess: false, sort: '-seasonLabel', where: { team: { equals: teamId } } })
  return found.docs[0] ? toStandingsView(found.docs[0]) : null
}
export const loadStandings = unstable_cache(readStandings, ['sports-standings'], { revalidate: REVALIDATE, tags: [SPORTS_TAG] })

export interface UpdateView {
  id: number
  clock: string | null
  headline: string
  text: string | null
  author: string | null
  postedAt: string
}

export function toUpdateView(u: GameUpdate): UpdateView | null {
  const postedAt = iso(u.postedAt)
  return postedAt && u.headline ? { id: u.id, clock: text(u.clock), headline: u.headline, text: text(u.text), author: text(u.author), postedAt } : null
}

/** The desk's live lines for a game, newest first. */
const readUpdates = async (gameId: number): Promise<UpdateView[]> => {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'game-updates', depth: 0, limit: 200, overrideAccess: false, sort: '-postedAt', where: { game: { equals: gameId } } })
  return found.docs.flatMap((u) => toUpdateView(u) ?? [])
}
export const loadUpdates = unstable_cache(readUpdates, ['sports-updates'], { revalidate: 30, tags: [SPORTS_TAG] })

/** Published short videos tagged with a game or a team (or any game or team when none is given), newest first. Reads through the video loader's one cached list. */
export async function loadSportsClips(by: { game?: number; team?: number; limit?: number } = {}): Promise<import('@/lib/video/load').ClipView[]> {
  const { loadClips } = await import('@/lib/video/load')
  const all = await loadClips()
  const hit = all.filter((c) => (by.game ? c.gameId === by.game : by.team ? c.teamId === by.team : c.gameId != null || c.teamId != null))
  return hit.slice(0, by.limit ?? 24)
}
