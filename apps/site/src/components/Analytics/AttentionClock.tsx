'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { scrollDepth } from '@/lib/analytics/engagement'
import { attentionClock } from '@/lib/analytics/attention-tab'

/** How often the clock is looked at: it credits by elapsed time, so a throttled timer in a hidden tab loses nothing. */
const TICK_MS = 5_000

/**
 * Feeds this tab's attention clock (`lib/analytics/attention-clock.ts`) from the browser: whether the tab is visible, the reader's signs of life
 * (scroll, pointer, key, touch), how far down the page they are, moving to another page, and leaving. Draws nothing. Once, in the root layout,
 * so the clock runs on every page (audio playing on the home page is still credited to its story). Events go through `analytics.track`, so a
 * visitor who declined sends none.
 */
export function AttentionClock() {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname) attentionClock()?.navigate(pathname)
  }, [pathname])

  useEffect(() => {
    const clock = attentionClock()
    if (!clock) return
    // A burst of pointer or scroll events is one sign of life: passed on at most four times a second.
    let lastActivity = 0
    const activity = () => {
      const now = Date.now()
      if (now - lastActivity < 250) return
      lastActivity = now
      clock.activity()
    }
    const onScroll = () => {
      activity()
      // Every scroll, so the deepest point is never missed; the clock keeps only a new deepest one.
      clock.scroll(scrollDepth(window.scrollY, window.innerHeight, document.documentElement.scrollHeight))
    }
    const onVisibility = () => clock.setVisible(document.visibilityState === 'visible')
    const onLeave = () => clock.flush()
    const onShow = (e: PageTransitionEvent) => {
      // Back from the browser's page cache: the reader is here again.
      if (e.persisted) clock.setVisible(document.visibilityState === 'visible')
    }
    const passive = { passive: true } as const
    window.addEventListener('scroll', onScroll, passive)
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'] as const) window.addEventListener(type, activity, passive)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onLeave)
    window.addEventListener('pageshow', onShow)
    const timer = window.setInterval(() => clock.tick(), TICK_MS)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('scroll', onScroll)
      for (const type of ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'] as const) window.removeEventListener(type, activity)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onLeave)
      window.removeEventListener('pageshow', onShow)
    }
  }, [])

  return null
}
