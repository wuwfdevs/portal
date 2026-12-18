'use client'

import React, { useCallback, useMemo, useSyncExternalStore } from 'react'

import { Button } from '@/components/Kit'

const KEY = 'wuwf-sports-followed'

/**
 * The teams a reader follows, kept in this browser only (localStorage): no account, no server, nothing sent anywhere. It filters the score strip to "My teams" and nothing else.
 * Alerts are not part of it; the way to keep a team's schedule is its calendar file.
 */
const listeners = new Set<() => void>()
const read = (): string => {
  try {
    return window.localStorage.getItem(KEY) ?? '[]'
  } catch {
    return '[]'
  }
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  window.addEventListener('storage', fn)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', fn)
  }
}
const parse = (raw: string): string[] => {
  try {
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 50) : []
  } catch {
    return []
  }
}
const noop = () => () => {}

export function useFollowed(): { followed: string[]; toggle: (slug: string) => void; ready: boolean } {
  const raw = useSyncExternalStore(subscribe, read, () => '[]')
  // False on the server and during hydration, true after: the buttons stay disabled until the browser's own choice is known.
  const ready = useSyncExternalStore(noop, () => true, () => false)
  const followed = useMemo(() => parse(raw), [raw])
  const toggle = useCallback((slug: string) => {
    const cur = parse(read())
    const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug].slice(0, 50)
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* storage blocked: nothing is kept */
    }
    listeners.forEach((fn) => fn())
  }, [])
  return { followed, toggle, ready }
}

export function FollowButton({ slug, name }: { slug: string; name: string }) {
  const { followed, toggle, ready } = useFollowed()
  const on = followed.includes(slug)
  return (
    <Button aria-pressed={on} disabled={!ready} onClick={() => toggle(slug)} variant="outlineOnDark">
      {on ? `Following ${name}` : `Follow ${name}`}
    </Button>
  )
}
