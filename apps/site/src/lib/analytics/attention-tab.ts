// This tab's one attention clock (`attention-clock.ts`), made on first use in the browser and shared by everything that tells it something: the
// layout's `AttentionClock` (visibility, activity, scroll, leaving), `ContentSeen` (the page's own content), the player (what audio plays) and a
// clip's video. Null on the server, which never measures.

import { createAttentionClock, type AttentionClock } from './attention-clock'
import { isPageRef, refKey, type AttentionRef, type PageAttentionRef, type ReadRef } from './attention'
import { analytics } from './dispatch'
import { scrollDepth } from './engagement'

let clock: AttentionClock | null = null
let pageRef: ReadRef | null = null

export function attentionClock(): AttentionClock | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  if (!clock) {
    clock = createAttentionClock({
      now: () => Date.now(),
      send: (event) => {
        analytics.track(event)
      },
      random: (n) => crypto.getRandomValues(new Uint8Array(n)),
      path: window.location.pathname,
      visible: document.visibilityState === 'visible',
    })
  }
  return clock
}

/** Tell the clock this page's own content (`ContentSeen` does, on mount), or the page itself when it is not content (`PageSeen`). */
export function setAttentionPage(ref: ReadRef): void {
  pageRef = ref
  const clock = attentionClock()
  if (!clock) return
  clock.setPage(ref, window.location.pathname)
  // Where the reader starts: a page no taller than the window is read to the end before any scroll.
  clock.scroll(scrollDepth(window.scrollY, window.innerHeight, document.documentElement.scrollHeight))
}

/** The page's content is going away. */
export function clearAttentionPage(ref: ReadRef): void {
  if (pageRef && refKey(pageRef) === refKey(ref)) pageRef = null
  attentionClock()?.clearPage(ref)
}

/** The page's own content, if it is a piece of content: the player credits audio started from a button that does not know its story to it. */
export const attentionPage = (): AttentionRef | null => (pageRef && !isPageRef(pageRef) ? pageRef : null)

/** The page the tab is on when it is a page and not content (an appeal on it says which page it sat on). */
export const currentPage = (): PageAttentionRef | null => (isPageRef(pageRef) ? pageRef : null)
