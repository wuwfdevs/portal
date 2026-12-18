/**
 * Sports email signups, the pure rules: what a signup is, how an address is checked, how a token is made and read, and which signups are due a message.
 * Three kinds, all by email, none needing an account ("Nobody must register to ... subscribe to a newsletter"):
 *   newsletter  the Friday digest of the week in Argonaut sports
 *   reminder    one email shortly before one game starts
 *   alerts      one email on the morning of each game day for one team
 * Every signup confirms by link first (double opt-in) and every message carries a link that ends it.
 */
export const SIGNUP_KINDS = ['newsletter', 'reminder', 'alerts'] as const
export type SignupKind = (typeof SIGNUP_KINDS)[number]

export const REMINDER_LEAD_MINUTES = 15
/** Game-day alerts go out from 8 a.m. station time on the day of a game. */
export const ALERT_HOUR = 8
/** The digest goes out on Fridays from 12 noon station time. */
export const DIGEST_DAY = 5
export const DIGEST_HOUR = 12

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/

/** A tidy address, or null. Lower-cased, trimmed, one address only, at most 254 characters. */
export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim().toLowerCase()
  return v.length <= 254 && EMAIL.test(v) ? v : null
}

export const isKind = (v: unknown): v is SignupKind => typeof v === 'string' && (SIGNUP_KINDS as readonly string[]).includes(v)

/** A token: 32 hex characters from the platform's random source. */
export function newToken(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return [...random(16)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export const isToken = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)

export interface SignupRow {
  id: number
  kind: SignupKind
  email: string
  token: string
  confirmedAt: string | null
  unsubscribedAt: string | null
  lastSentAt: string | null
  teamId: number | null
  gameId: number | null
}

const stationParts = (d: Date): { y: number; m: number; day: number; weekday: number; hour: number } => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23', weekday: 'short' })
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]))
  return { y: Number(p.year), m: Number(p.month), day: Number(p.day), weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(String(p.weekday)), hour: Number(p.hour) }
}
export const stationDay = (d: Date): string => {
  const s = stationParts(d)
  return `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.day).padStart(2, '0')}`
}

const live = (s: SignupRow): boolean => Boolean(s.confirmedAt) && !s.unsubscribedAt

/** Reminders to send now: confirmed, not sent, and the game starts within the lead time (and has not started). */
export function remindersDue(signups: readonly SignupRow[], gameStart: (gameId: number) => Date | null, now: Date): SignupRow[] {
  return signups.filter((s) => {
    if (s.kind !== 'reminder' || !live(s) || s.lastSentAt || s.gameId === null) return false
    const start = gameStart(s.gameId)
    if (!start) return false
    const minutes = (start.getTime() - now.getTime()) / 60_000
    return minutes <= REMINDER_LEAD_MINUTES && minutes > -5
  })
}

/** Alerts to send now: confirmed, not yet sent today, it is past 8 a.m. station time, and the team plays today. */
export function alertsDue(signups: readonly SignupRow[], teamPlaysToday: (teamId: number) => boolean, now: Date): SignupRow[] {
  if (stationParts(now).hour < ALERT_HOUR) return []
  const today = stationDay(now)
  return signups.filter((s) => s.kind === 'alerts' && live(s) && s.teamId !== null && teamPlaysToday(s.teamId) && (!s.lastSentAt || stationDay(new Date(s.lastSentAt)) !== today))
}

/** Digest subscribers to send to now: confirmed, it is Friday past noon station time, and nothing was sent today. */
export function digestDue(signups: readonly SignupRow[], now: Date): SignupRow[] {
  const p = stationParts(now)
  if (p.weekday !== DIGEST_DAY || p.hour < DIGEST_HOUR) return []
  const today = stationDay(now)
  return signups.filter((s) => s.kind === 'newsletter' && live(s) && (!s.lastSentAt || stationDay(new Date(s.lastSentAt)) !== today))
}
