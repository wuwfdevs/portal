'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useId, useRef, useState } from 'react'

import { hrefWith, type ScreenParams } from '@/lib/analytics-screen/url'

import { DateRangeMenu } from './DateRangeMenu'

/**
 * The screens' toolbar, one row: the date button, the Section and Author filters (Content only), and the ⋯ menu (Export CSV, Open in
 * PostHog, which data to show). Every choice is a change of address; the server reads and checks it.
 */

interface Props {
  base: string
  params: ScreenParams
  today: string
  earliest: string | null
  label: string
  compareLabel: string | null
  sections?: { id: number; title: string }[]
  authors?: { id: number; name: string }[]
  exportHref?: string | null
  posthogUrl?: string | null
  environment: 'production' | 'preview'
  withCompare?: boolean
}

export function Toolbar({ base, params, today, earliest, label, compareLabel, sections, authors, exportHref, posthogUrl, environment, withCompare = true }: Props) {
  const router = useRouter()
  const go = (changes: Parameters<typeof hrefWith>[2]) => router.push(hrefWith(base, params, changes))
  return (
    <div className="wuwf-analytics__toolbar" role="toolbar" aria-label="Range and filters">
      <DateRangeMenu base={base} compareLabel={compareLabel} earliest={earliest} label={label} params={params} today={today} withCompare={withCompare} />
      {sections && (
        <label className="wuwf-analytics__select">
          <span className="sr-only">Section</span>
          <select onChange={(e) => go({ section: e.target.value || null })} value={params.section ?? ''}>
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {authors && (
        <label className="wuwf-analytics__select">
          <span className="sr-only">Author</span>
          <select onChange={(e) => go({ author: e.target.value || null })} value={params.author ?? ''}>
            <option value="">All authors</option>
            {/* An author chosen earlier who has no story in this range stays choosable, so the filter can be cleared. */}
            {params.author && !authors.some((a) => String(a.id) === params.author) && <option value={params.author}>Chosen author</option>}
            {authors.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <MoreMenu base={base} environment={environment} exportHref={exportHref ?? null} params={params} posthogUrl={posthogUrl ?? null} />
    </div>
  )
}

function MoreMenu({ base, params, exportHref, posthogUrl, environment }: { base: string; params: ScreenParams; exportHref: string | null; posthogUrl: string | null; environment: 'production' | 'preview' }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    menu.current?.querySelector<HTMLElement>('a')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])
  const other = environment === 'production' ? 'preview' : 'production'
  return (
    <div className="wuwf-analytics__more">
      <button aria-controls={id} aria-expanded={open} aria-label="More" className="wuwf-analytics__control wuwf-analytics__icon-control" onClick={() => setOpen((o) => !o)} ref={button} type="button">
        <svg aria-hidden="true" height="4" viewBox="0 0 16 4" width="16">
          <circle cx="2" cy="2" fill="currentColor" r="1.6" />
          <circle cx="8" cy="2" fill="currentColor" r="1.6" />
          <circle cx="14" cy="2" fill="currentColor" r="1.6" />
        </svg>
      </button>
      {open && (
        <div className="wuwf-analytics__menu wuwf-analytics__more-menu" id={id} ref={menu}>
          {exportHref && (
            <a download href={exportHref}>
              Export CSV
            </a>
          )}
          {posthogUrl && (
            <a href={posthogUrl} rel="noopener noreferrer" target="_blank">
              Open in PostHog
            </a>
          )}
          <a href={hrefWith(base, params, { env: other })}>{other === 'production' ? 'Show the public site' : 'Show staging'}</a>
        </div>
      )}
    </div>
  )
}
