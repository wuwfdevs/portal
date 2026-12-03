// Imports Chartbeat's history into the Analytics daily tables (`source = 'chartbeat'`), so the screens reach back before PostHog.
// Reading measures only: page views, uniques and engaged time (`lib/analytics-rollup/chartbeat.ts`).
//
//   pnpm analytics:chartbeat --file path/to/chartbeat.csv                  # DRY RUN (default): what it read and matched, nothing written
//   pnpm analytics:chartbeat --file path/to/chartbeat.csv --apply          # write the days (each day in the file replaces that day's Chartbeat rows)
//   --production          allow the production database (refused without it)
//   --local-rehearsal     allow a scratch database on this machine
//
// The file: a CSV with a header, one row per page per day: Chartbeat's Historical Dashboard export, or an Advanced Queries (API v2) page
// query with the date and path dimensions and page_views, page_uniques and page_total_time (or page_avg_time). Column names it understands
// are in `COLUMNS`. A path is matched to a story or episode by its address, to a show by `/shows/<slug>`, to a clip by `/video/<slug>`, and
// through an editor's redirect when the address moved; a page that matches nothing (the home page, a section) counts in the day's site total
// only. It prints how many views matched, and the unmatched paths with the most views, so a mapping gap is seen before it is written.

import { readFileSync } from 'node:fs'

import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })
dotenv.config()

const args = process.argv.slice(2)
const flag = (n: string) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1] ?? ''] : []))[0]
const has = (n: string) => args.includes(`--${n}`)
const file = flag('file')
if (!file) throw new Error('Give --file path/to/chartbeat.csv')

const { chartbeatDays, parseChartbeat, pathOf } = await import('../../src/lib/analytics-rollup/chartbeat')
const { rows, problems } = parseChartbeat(readFileSync(file, 'utf8'))
for (const p of problems) console.log(`note: ${p}`)
if (rows.length === 0) throw new Error('Nothing to import.')

const { checkSiteDatabase } = await import('../../src/lib/assets/staging-guard')
const guard = checkSiteDatabase(process.env.DATABASE_URL, { allowLocal: has('local-rehearsal'), allowProduction: has('production') })
if (!guard.ok) throw new Error(`Refusing to run: ${guard.reason}`)
if (guard.where !== 'this machine' && process.env.NODE_ENV !== 'production') throw new Error('Refusing to run against a hosted database without NODE_ENV=production (development mode would push schema changes to it).')

const { getPayload } = await import('payload')
const config = (await import('../../src/payload.config')).default
const payload = await getPayload({ config })

// Every address the site knows, read once: stories and episodes by path, shows and clips by slug, and editors' redirects.
type Match = { contentType: 'post' | 'show' | 'clip'; contentId: number }
const byPath = new Map<string, Match>()
const readAll = async <T>(collection: 'posts' | 'productions' | 'clips' | 'redirects', select: Record<string, true>, each: (doc: T) => void) => {
  for (let page = 1; ; page++) {
    const found = await payload.find({ collection, depth: 0, limit: 1000, page, overrideAccess: true, select } as never)
    for (const doc of found.docs as T[]) each(doc)
    if (!found.hasNextPage) break
  }
}
await readAll<{ id: number; path?: string | null }>('posts', { path: true }, (p) => {
  const path = p.path ? pathOf(p.path) : null
  if (path) byPath.set(path, { contentType: 'post', contentId: Number(p.id) })
})
await readAll<{ id: number; slug?: string | null }>('productions', { slug: true }, (s) => {
  if (s.slug) byPath.set(`/shows/${s.slug.toLowerCase()}`, { contentType: 'show', contentId: Number(s.id) })
})
await readAll<{ id: number; slug?: string | null }>('clips', { slug: true }, (c) => {
  if (c.slug) byPath.set(`/video/${c.slug.toLowerCase()}`, { contentType: 'clip', contentId: Number(c.id) })
})
const redirects = new Map<string, Match>()
await readAll<{ from?: string | null; to?: { type?: string | null; url?: string | null; reference?: { relationTo?: string; value?: unknown } | null } }>(
  'redirects',
  { from: true, to: true },
  (r) => {
    const from = r.from ? pathOf(r.from) : null
    if (!from) return
    const ref = r.to?.reference
    if (r.to?.type === 'reference' && ref?.relationTo === 'posts' && ref.value != null) redirects.set(from, { contentType: 'post', contentId: Number(typeof ref.value === 'object' ? (ref.value as { id: number }).id : ref.value) })
    else if (r.to?.url) {
      const target = pathOf(r.to.url)
      const match = target ? byPath.get(target) : undefined
      if (match) redirects.set(from, match)
    }
  },
)
const resolve = (path: string) => byPath.get(path) ?? redirects.get(path) ?? null

const days = chartbeatDays(rows, resolve)
const views = rows.reduce((n, r) => n + r.views, 0)
const unmatched = new Map<string, number>()
for (const r of rows) if (!resolve(r.path)) unmatched.set(r.path, (unmatched.get(r.path) ?? 0) + r.views)
const matched = views - [...unmatched.values()].reduce((a, b) => a + b, 0)
console.log(`database: ${guard.where}; ${rows.length} rows, ${days.length} days (${days[0]?.day} to ${days.at(-1)?.day}); views matched to content: ${matched.toLocaleString()} of ${views.toLocaleString()}`)
console.log('unmatched paths with the most views:')
for (const [path, n] of [...unmatched.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${n.toLocaleString().padStart(9)}  ${path}`)

if (has('apply')) {
  const { replaceDay } = await import('../../src/lib/analytics-rollup/store')
  for (const d of days) await replaceDay(payload, { day: d.day, environment: 'production', source: 'chartbeat', content: d.content, site: d.site })
  console.log(`wrote ${days.length} days`)
} else console.log('DRY RUN: nothing written (add --apply)')
process.exit(0)
