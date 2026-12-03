// The attention clock for one tab: it keeps what the tab is doing (`attention.ts` has the rules), credits each stretch of time as the state
// changes, and sends `content_attention` (and, for a page that is not content, `page_attention`) through `analytics.track` when the tab is hidden, the page is left or the reader moves to another
// page, and every `PLAYING_FLUSH_MS` while audio or video plays. No DOM here: the browser is wired to it in
// `components/Analytics/AttentionClock.tsx`, and the parts are passed in so tests drive it with a fake clock.
//
// A page view is one address (the path) from arriving to leaving; its id is random and new for each, and every event sent during it carries
// that id. Content that keeps playing as the reader moves on is credited in each page view it plays through.

import {
  addCredit,
  creditFor,
  drain,
  newViewId,
  PLAYING_FLUSH_MS,
  noteScroll,
  isPageRef,
  refKey,
  type AttentionRef,
  type AttentionState,
  type Ledger,
  type ReadRef,
} from './attention'
import type { ContentAttentionEvent, PageAttentionEvent } from './events'

export interface AttentionClockDeps {
  now: () => number
  /** Sends one event (the dispatcher's `track`, which checks it and holds it to the visitor's choice). */
  send: (event: ContentAttentionEvent | PageAttentionEvent) => void
  random: (n: number) => Uint8Array
  path: string
  visible: boolean
}

export interface AttentionClock {
  /** The reader is on this path now; a different path is a new page view (the last one is sent first). */
  navigate(path: string): void
  /** This page's own content, or the page itself when it is not content, on `path`. Starts a new page view if the path changed and nobody said so yet. */
  setPage(ref: ReadRef, path: string): void
  /** The page's content (or the page) is going away (the page unmounts); only clears it if it is still the one set. */
  clearPage(ref: ReadRef): void
  setVisible(visible: boolean): void
  /** The reader scrolled, pointed, typed or touched. */
  activity(): void
  /** How far down the page the reader is now, 0 to 1. */
  scroll(depth: number): void
  setAudio(ref: AttentionRef | null): void
  setVideo(ref: AttentionRef | null): void
  /** Called every few seconds: credits the time so far, and sends while something plays and a minute has passed. */
  tick(): void
  /** Credit the time so far and send everything earned (the tab is hidden or the page is left). */
  flush(): void
  /** The current page view's id. */
  readonly viewId: string
}

const same = (a: ReadRef | null, b: ReadRef | null) => (a === null || b === null ? a === b : refKey(a) === refKey(b))

export function createAttentionClock(deps: AttentionClockDeps): AttentionClock {
  let path = deps.path
  let viewId = newViewId(deps.random)
  let ledger: Ledger = new Map()
  let lastAt = deps.now()
  let lastSentAt = lastAt
  // Arriving on a page counts as a sign of life: a reader reads before they scroll.
  const state: AttentionState = { visible: deps.visible, lastActivityAt: lastAt, page: null, audio: null, video: null }

  const advance = () => {
    const now = deps.now()
    ledger = addCredit(ledger, creditFor(state, lastAt, now))
    lastAt = now
  }

  const send = () => {
    advance()
    const { events, rest } = drain(ledger)
    ledger = rest
    lastSentAt = lastAt
    for (const fields of events) {
      try {
        if ('page_kind' in fields) deps.send({ name: 'page_attention', view_id: viewId, ...fields })
        else deps.send({ name: 'content_attention', view_id: viewId, ...fields })
      } catch {
        // Never let measurement break the page.
      }
    }
  }

  const startView = (next: string) => {
    send()
    path = next
    viewId = newViewId(deps.random)
    ledger = new Map()
    state.lastActivityAt = lastAt
  }

  return {
    navigate(next) {
      if (next !== path) startView(next)
    },
    setPage(ref, at) {
      if (at !== path) startView(at)
      if (same(state.page, ref)) return
      advance()
      state.page = ref
    },
    clearPage(ref) {
      if (!same(state.page, ref)) return
      advance()
      state.page = null
    },
    setVisible(visible) {
      if (visible === state.visible) return
      advance()
      state.visible = visible
      if (visible) state.lastActivityAt = lastAt
      else send()
    },
    activity() {
      advance()
      state.lastActivityAt = lastAt
    },
    scroll(depth) {
      if (state.page) ledger = noteScroll(ledger, state.page, depth)
    },
    setAudio(ref) {
      if (same(state.audio, ref)) return
      advance()
      state.audio = ref
    },
    setVideo(ref) {
      if (same(state.video, ref)) return
      advance()
      state.video = ref
    },
    tick() {
      advance()
      const playing = state.audio !== null || (state.video !== null && state.visible)
      if (playing && lastAt - lastSentAt >= PLAYING_FLUSH_MS) send()
    },
    flush: send,
    get viewId() {
      return viewId
    },
  }
}
