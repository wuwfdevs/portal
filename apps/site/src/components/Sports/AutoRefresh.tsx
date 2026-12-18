'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Re-reads the page every `seconds` while a game is on, so a score and the desk's lines move without a reload. Stops when the tab is hidden, and draws nothing.
 * The server's reads are cached for under a minute, so this never reaches the database more than once a visit per interval.
 */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, seconds * 1000)
    return () => window.clearInterval(id)
  }, [router, seconds])
  return null
}
