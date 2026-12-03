// Attention seconds: which piece of content each active second of a tab belongs to, and in which bucket. Pure; the clock that feeds it is
// `attention-clock.ts`, and the page wires it to the browser in `components/Analytics/AttentionClock.tsx`. `ANALYTICS.md`, "Attention".
//
// Each active second is counted once per tab, in one bucket, in this order:
// 1. **watching**: a clip's video is playing in a visible tab (a video in a hidden tab is not being watched);
// 2. **listening**: the site's player is playing on-demand audio that came from a story or an episode (live streams are not credited);
// 3. **reading**: the tab is visible and the reader did something (scroll, pointer, key, touch, or arriving) within the last `ACTIVE_WINDOW_MS`.
// Watching and listening seconds go to the content that is playing, wherever the reader is on the site; reading seconds go to the page's own
// content, or, on a page that is not content (the home page, a section's page, a hub), to that page, sent as `page_attention` and kept apart from
// content. A second with none of these (a hidden tab with nothing playing, a reader gone quiet, a page nobody named) is not counted.
//
// Seconds are kept in milliseconds while they build and sent as whole seconds; the part of a second not yet sent stays for the next event, so
// nothing is counted twice and nothing is lost to rounding. A custom measure, not an audited standard.

import { MAX_LISTEN_SECONDS, type AttentionKind, type PageKind } from './events'

/** How long after the reader's last sign of life a visible page still counts as being read: Chartbeat's engaged-time window. */
export const ACTIVE_WINDOW_MS = 5_000
/** How often attention is sent while audio or video plays (a reading-only page sends when it is hidden or left). */
export const PLAYING_FLUSH_MS = 60_000

export type AttentionBucket = 'read' | 'listen' | 'watch'

/** The content a second is credited to. A clip is its own kind here: it is not a story, an episode or a show. */
export interface AttentionRef {
  content_id: string
  content_kind: AttentionKind
}

/** A page that is not content (`PageSeen`): it earns reading only, never listening or watching. */
export interface PageAttentionRef {
  page_id: string
  page_kind: PageKind
}

/** What a page view's reading is credited to: its content, or the page itself. */
export type ReadRef = AttentionRef | PageAttentionRef

export const isPageRef = (ref: ReadRef | null | undefined): ref is PageAttentionRef => !!ref && 'page_kind' in ref

/** One key per content or page, never the same for both. */
export const refKey = (ref: ReadRef): string => (isPageRef(ref) ? `page|${ref.page_kind}:${ref.page_id}` : `${ref.content_kind}:${ref.content_id}`)

/** What the tab is doing over a stretch of time in which nothing changed. */
export interface AttentionState {
  visible: boolean
  /** When the reader last scrolled, pointed, typed or touched (or arrived), in milliseconds; null before anything. */
  lastActivityAt: number | null
  /** The page's own content, or the page itself when it is not content; null when nothing named it. */
  page: ReadRef | null
  /** The content whose audio is playing in the player; null when nothing plays, or a live stream does. */
  audio: AttentionRef | null
  /** The clip whose video is playing on this page; null when none plays. */
  video: AttentionRef | null
}

export type Credit = { bucket: 'read'; ref: ReadRef; ms: number } | { bucket: 'listen' | 'watch'; ref: AttentionRef; ms: number }

/**
 * The credit for the stretch from `from` to `to` (milliseconds), during which the state did not change: one bucket and one piece of content, or
 * null. Reading runs only until `ACTIVE_WINDOW_MS` after the last activity, so a page left open untouched stops earning at once.
 */
export function creditFor(state: AttentionState, from: number, to: number): Credit | null {
  const span = to - from
  if (!(span > 0)) return null
  if (state.video && state.visible) return { bucket: 'watch', ref: state.video, ms: span }
  if (state.audio) return { bucket: 'listen', ref: state.audio, ms: span }
  if (!state.visible || !state.page || state.lastActivityAt === null) return null
  const ms = Math.min(to, state.lastActivityAt + ACTIVE_WINDOW_MS) - from
  return ms > 0 ? { bucket: 'read', ref: state.page, ms } : null
}

/** What one piece of content has earned in this page view and not yet sent, plus the deepest scroll if it is the page's own content. */
export interface LedgerEntry {
  ref: ReadRef
  readMs: number
  listenMs: number
  watchMs: number
  /** How far down the page the reader has been, 0 to 100, for the page's own content; null for content that only played here. */
  maxScrollPct: number | null
  /** Whether the deepest scroll changed since the last event. */
  scrollChanged: boolean
}

export type Ledger = ReadonlyMap<string, LedgerEntry>

const keyOf = refKey

const emptyEntry = (ref: ReadRef): LedgerEntry => ({ ref, readMs: 0, listenMs: 0, watchMs: 0, maxScrollPct: null, scrollChanged: false })

/** The ledger with a credit added. */
export function addCredit(ledger: Ledger, credit: Credit | null): Ledger {
  if (!credit) return ledger
  const key = keyOf(credit.ref)
  const entry = ledger.get(key) ?? emptyEntry(credit.ref)
  const next = new Map(ledger)
  const field = credit.bucket === 'read' ? 'readMs' : credit.bucket === 'listen' ? 'listenMs' : 'watchMs'
  next.set(key, { ...entry, [field]: entry[field] + credit.ms })
  return next
}

/** The ledger with the page's deepest scroll raised to `depth` (0 to 1). Only ever raised. */
export function noteScroll(ledger: Ledger, page: ReadRef, depth: number): Ledger {
  const pct = Math.round(Math.min(1, Math.max(0, Number.isFinite(depth) ? depth : 0)) * 100)
  const key = keyOf(page)
  const entry = ledger.get(key) ?? emptyEntry(page)
  if (entry.maxScrollPct !== null && entry.maxScrollPct >= pct) return ledger
  const next = new Map(ledger)
  next.set(key, { ...entry, maxScrollPct: pct, scrollChanged: true })
  return next
}

/** The `content_attention` event's fields, without the name and the page view's id. */
export interface AttentionFields extends AttentionRef {
  read_seconds: number
  listen_seconds: number
  watch_seconds: number
  max_scroll_pct: number | null
}

/** The `page_attention` event's fields, without the name and the page view's id. */
export interface PageAttentionFields extends PageAttentionRef {
  read_seconds: number
  max_scroll_pct: number
}

const whole = (ms: number) => Math.min(MAX_LISTEN_SECONDS, Math.floor(ms / 1000))

/**
 * What to send now, one entry per piece of content or page with at least one whole second earned (or, for the page's own content or the page,
 * a deeper scroll), and the ledger left after it: the part of each second not yet whole stays. An entry with nothing to send sends nothing.
 */
export function drain(ledger: Ledger): { events: (AttentionFields | PageAttentionFields)[]; rest: Ledger } {
  const events: (AttentionFields | PageAttentionFields)[] = []
  const rest = new Map<string, LedgerEntry>()
  for (const [key, entry] of ledger) {
    const read = whole(entry.readMs)
    const listen = whole(entry.listenMs)
    const watch = whole(entry.watchMs)
    if (read + listen + watch > 0 || (entry.scrollChanged && entry.maxScrollPct !== null && entry.maxScrollPct > 0)) {
      const ref = entry.ref
      if (isPageRef(ref)) events.push({ page_id: ref.page_id, page_kind: ref.page_kind, read_seconds: read, max_scroll_pct: entry.maxScrollPct ?? 0 })
      else events.push({ ...ref, read_seconds: read, listen_seconds: listen, watch_seconds: watch, max_scroll_pct: entry.maxScrollPct })
    }
    rest.set(key, {
      ...entry,
      readMs: entry.readMs - read * 1000,
      listenMs: entry.listenMs - listen * 1000,
      watchMs: entry.watchMs - watch * 1000,
      scrollChanged: false,
    })
  }
  return { events, rest }
}

/** A page view's id: 16 random characters from the id alphabet, so `parseEvent` takes it as an id and it says nothing about the visitor. */
export function newViewId(random: (n: number) => Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from(random(16), (b) => alphabet[b % alphabet.length]).join('')
}
