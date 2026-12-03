// Chartbeat's history, as rows of the Analytics daily tables (`source = 'chartbeat'`), so the screens reach back before PostHog. Pure; the
// script that reads a file and writes the rows is `scripts/analytics/chartbeat-import.ts`.
//
// **Reading measures only:** page views, uniques and engaged time (Chartbeat's engaged time is reading time, the same idea as our reading
// seconds). Chartbeat has no listening, watching, quality views, appeals or support figures, so those stay 0 and the screens say a range with
// Chartbeat days has none of them.
//
// The input is a CSV with a header row: Chartbeat's Historical Dashboard export, or an Advanced Queries (API v2) result written as CSV. Column
// names vary between the two, so each field takes any of several names (`COLUMNS`). One row is one page on one day.

import { isDay } from './days'
import type { ContentDayRow, ContentType, SiteDayRow } from './shape'

/** The names each field may have in a Chartbeat export (lowercased, spaces and dashes as underscores). */
export const COLUMNS = {
  day: ['date', 'day', 'tz_date', 'start', 'start_date'],
  path: ['path', 'page_path', 'url', 'page_url', 'canonical_url', 'page'],
  views: ['page_views', 'pageviews', 'views', 'page_views_loyal_new_returning'],
  uniques: ['page_uniques', 'uniques', 'unique_visitors', 'visitors', 'people'],
  /** Total engaged seconds for the row. */
  totalEngaged: ['page_total_time', 'total_engaged_time', 'engaged_time_total', 'total_time', 'engaged_seconds'],
  /** Average engaged seconds per view (used only when there is no total). */
  avgEngaged: ['page_avg_time', 'avg_engaged_time', 'average_engaged_time', 'engaged_time', 'avg_time'],
} as const

/** One page on one day, as read from the file. */
export interface ChartbeatRow {
  day: string
  path: string
  views: number
  uniques: number
  engagedSeconds: number
}

/** Split CSV text into records (RFC 4180: quoted fields may hold commas, quotes and newlines). */
export function parseCsv(text: string): string[][] {
  const records: string[][] = []
  let field = ''
  let record: string[] = []
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      record.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      record.push(field)
      if (record.some((f) => f !== '')) records.push(record)
      record = []
      field = ''
    } else field += c
  }
  record.push(field)
  if (record.some((f) => f !== '')) records.push(record)
  return records
}

const key = (name: string) => name.trim().toLowerCase().replace(/^﻿/, '').replace(/[\s-]+/g, '_')

/** A date in a Chartbeat file as a station day: `2025-03-04`, `2025-03-04T00:00:00`, `3/4/2025` or `03/04/25`. */
export function dayOf(value: string): string | null {
  const v = value.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  if (iso) return isDay(`${iso[1]}-${iso[2]}-${iso[3]}`) ? `${iso[1]}-${iso[2]}-${iso[3]}` : null
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(v)
  if (!us) return null
  const year = us[3]!.length === 2 ? `20${us[3]}` : us[3]!
  const day = `${year}-${us[1]!.padStart(2, '0')}-${us[2]!.padStart(2, '0')}`
  return isDay(day) ? day : null
}

/** A page address as a site path: the host, query, fragment and a trailing slash dropped, lowercased. Null for another site's address. */
export function pathOf(value: string, hosts: readonly string[] = ['wuwf.org', 'www.wuwf.org']): string | null {
  let v = value.trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v) || /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(v)) {
    try {
      const url = new URL(/^https?:/i.test(v) ? v : `https://${v}`)
      if (!hosts.includes(url.hostname.toLowerCase())) return null
      v = url.pathname
    } catch {
      return null
    }
  }
  v = v.split(/[?#]/)[0]!
  if (!v.startsWith('/')) v = `/${v}`
  if (v.length > 1) v = v.replace(/\/+$/, '')
  try {
    v = decodeURI(v)
  } catch {
    // Keep it as written.
  }
  return v.toLowerCase()
}

const number = (v: string | undefined): number => {
  const n = Number((v ?? '').replace(/[,\s]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** Read a Chartbeat CSV. Rows that lack a day or a path are counted as problems and left out; nothing is guessed. */
export function parseChartbeat(text: string): { rows: ChartbeatRow[]; problems: string[] } {
  const records = parseCsv(text)
  const problems: string[] = []
  if (records.length === 0) return { rows: [], problems: ['The file is empty.'] }
  const header = records[0]!.map(key)
  const find = (names: readonly string[]) => header.findIndex((h) => names.includes(h))
  const at = { day: find(COLUMNS.day), path: find(COLUMNS.path), views: find(COLUMNS.views), uniques: find(COLUMNS.uniques), total: find(COLUMNS.totalEngaged), avg: find(COLUMNS.avgEngaged) }
  if (at.day < 0) problems.push(`No date column (one of: ${COLUMNS.day.join(', ')}).`)
  if (at.path < 0) problems.push(`No page column (one of: ${COLUMNS.path.join(', ')}).`)
  if (at.views < 0) problems.push(`No page views column (one of: ${COLUMNS.views.join(', ')}).`)
  if (problems.length > 0) return { rows: [], problems }

  const rows: ChartbeatRow[] = []
  let skipped = 0
  for (const r of records.slice(1)) {
    const day = dayOf(r[at.day] ?? '')
    const path = pathOf(r[at.path] ?? '')
    if (!day || !path) {
      skipped++
      continue
    }
    const views = Math.round(number(r[at.views]))
    const engaged = at.total >= 0 ? number(r[at.total]) : at.avg >= 0 ? number(r[at.avg]) * views : 0
    rows.push({ day, path, views, uniques: at.uniques >= 0 ? Math.round(number(r[at.uniques])) : 0, engagedSeconds: Math.round(engaged) })
  }
  if (skipped > 0) problems.push(`${skipped} rows had no readable date or wuwf.org page and were left out.`)
  return { rows, problems }
}

export interface ResolvedContent {
  contentType: ContentType
  contentId: number
}

export interface ChartbeatDay {
  day: string
  content: ContentDayRow[]
  site: SiteDayRow[]
  /** Page views on pages that are no story, episode, show or clip (the home page, section pages) or that could not be matched. */
  unmatchedViews: number
}

/**
 * The daily rows for Chartbeat's history. Each path is matched to a piece of content by `resolve` (the script asks Payload: a story's path, a
 * show's address, an editor's redirect); pages that match nothing count in the site's total only. The site row's uniques are the sum of
 * pages' uniques, which over-counts: the screens label Chartbeat uniques as a sum.
 */
export function chartbeatDays(rows: readonly ChartbeatRow[], resolve: (path: string) => ResolvedContent | null): ChartbeatDay[] {
  const days = new Map<string, { content: Map<string, ContentDayRow>; site: SiteDayRow; unmatched: number }>()
  for (const r of rows) {
    let d = days.get(r.day)
    if (!d) {
      d = {
        content: new Map(),
        site: { dimension: 'total', value: 'all', views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 },
        unmatched: 0,
      }
      days.set(r.day, d)
    }
    d.site.views += r.views
    d.site.uniques += r.uniques
    d.site.readSeconds += r.engagedSeconds
    const match = resolve(r.path)
    if (!match) {
      d.unmatched += r.views
      continue
    }
    const k = `${match.contentType}:${match.contentId}`
    const c = d.content.get(k) ?? {
      contentType: match.contentType, contentId: match.contentId, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, listenSeconds: 0,
      watchSeconds: 0, scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0,
      supportSessions: 0, sessionViews: 0, recirculated: 0,
    }
    c.views += r.views
    c.uniques += r.uniques
    c.readSeconds += r.engagedSeconds
    d.content.set(k, c)
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, d]) => ({ day, content: [...d.content.values()], site: [d.site], unmatchedViews: d.unmatched }))
}
