// After an import: check that what the converter would import is in the database and on the site (IMPORT.md, step 6). Reads only:
// it writes nothing to the database, and asks only the site named by --site (never Grove, never NPR).
//
//   pnpm exec tsx scripts/grove/check-import.ts --raw <dir> [--raw <dir>...] --site <https://the-preview> [--sample N] [--out report.json]
//
//   --raw          the same unzipped census pages the import used
//   --site         the deployment that serves the database in DATABASE_URL (a staging preview, or production after launch)
//   --sample N     the same N the import was run with, for a rehearsal slice
//   --embedded     step 5 has run: a story with no vector is a failure, not a warning
//   --no-images    skip loading each picture (faster; the page checks still run)
//   --concurrency  pages fetched at once (default 3, at most 6)
//   --out          write every problem to this file
//
// It checks, per story: it is in the database by its Grove id, at its Grove address (or moved to /shows by step 4), published; its page
// answers 200 with a headline and at least 20 words in paragraphs; every picture on the page loads. Then that every eligible story has a
// vector. The rules are `src/lib/grove/import-check.ts` (pure, tested). Exit code 1 on any failure.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })
dotenv.config()

const args = process.argv.slice(2)
const flag = (n: string) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1] ?? ''] : []))
const has = (n: string) => args.includes(`--${n}`)

const raw = flag('raw')
const site = (flag('site')[0] ?? '').replace(/\/$/, '')
const out = flag('out')[0]
const sampleN = flag('sample')[0] ? Number(flag('sample')[0]) : 0
const concurrency = Math.min(6, Math.max(1, Number(flag('concurrency')[0] ?? 3)))
if (!raw.length || !/^https?:\/\//.test(site)) throw new Error('Pass --raw <dir> (the census pages) and --site <https://the deployment that serves this database>.')

const { convertStory } = await import('../../src/lib/grove')
const { compareStories, pageProblems, readStoryPage, summarize, vectorProblems } = await import('../../src/lib/grove/import-check')
type ExpectedStory = import('../../src/lib/grove/import-check').ExpectedStory
type StoredStory = import('../../src/lib/grove/import-check').StoredStory
type Problem = import('../../src/lib/grove/import-check').Problem

// ---- 1. what the import would have saved: the converter's stories, as the importer picks them -------------------------------------

const files: string[] = []
const walk = (d: string) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (e.name.endsWith('.json.gz')) files.push(p)
  }
}
raw.forEach(walk)
files.sort()

let expected: ExpectedStory[] = []
for (const f of files) {
  const r = convertStory(JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8')), { embedHosts: [] })
  // A converter exception is held by the importer and reported there; it is not expected in the database.
  if (r.status === 'converted' && r.report.status !== 'exception') expected.push({ groveId: r.story.legacy.groveId, path: r.story.path, title: r.story.title })
}
expected.sort((a, b) => a.path.localeCompare(b.path))
if (sampleN > 0 && sampleN < expected.length) {
  // The importer's own slice: evenly spaced over the sorted set, so the same N picks the same stories.
  const step = expected.length / sampleN
  expected = Array.from({ length: sampleN }, (_, i) => expected[Math.floor(i * step)]!)
}
console.log(`source: ${expected.length} stories the import would save`)

// ---- 2. what the database holds -----------------------------------------------------------------------------------------------------

const dbHost = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/none').hostname
console.log(`database: ${dbHost} (read only)`)
const { getPayload } = await import('payload')
const config = (await import('../../src/payload.config')).default
const payload = await getPayload({ config })

const stored: StoredStory[] = []
const ids = expected.map((e) => e.groveId)
for (let i = 0; i < ids.length; i += 200) {
  const found = await payload.find({
    collection: 'posts',
    overrideAccess: true,
    draft: true,
    depth: 0,
    limit: 200,
    pagination: false,
    where: { 'legacy.groveId': { in: ids.slice(i, i + 200) } },
    select: { path: true, title: true, _status: true, legacy: { groveId: true } },
  })
  for (const d of found.docs) {
    const groveId = d.legacy?.groveId
    if (groveId) stored.push({ id: d.id, groveId, path: d.path ?? null, status: d._status ?? null, title: d.title ?? null })
  }
}
const problems: Problem[] = compareStories(expected, stored)
console.log(`database: ${stored.length} of them found`)

// ---- 3. what the site serves ---------------------------------------------------------------------------------------------------------

const checkedImages = new Map<string, number>()
const getStatus = async (url: string, method: 'GET' | 'HEAD'): Promise<{ status: number; body?: string }> => {
  try {
    const res = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': 'wuwf-import-check' } })
    return method === 'GET' ? { status: res.status, body: await res.text() } : { status: res.status }
  } catch (e) {
    return { status: 0, body: String(e) }
  }
}
const published = stored.filter((s) => s.status === 'published' && s.path)
let done = 0
const queue = [...published]
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const url = `${site}${s.path}`
      const res = await getStatus(url, 'GET')
      const page = res.status === 200 && res.body ? readStoryPage(res.body, url) : null
      problems.push(...pageProblems(s.path!, res.status, page))
      if (page && !has('no-images')) {
        for (const img of page.images) {
          // A picture used on many pages (a show's artwork) is loaded once.
          let status = checkedImages.get(img)
          if (status === undefined) {
            status = (await getStatus(img, 'GET')).status
            checkedImages.set(img, status)
          }
          if (status !== 200) problems.push({ severity: 'fail', code: 'image.broken', path: s.path!, detail: `${img} answered ${status}` })
        }
      }
      if (++done % 100 === 0) console.log(`site: ${done} of ${published.length} pages checked`)
    }
  }),
)
console.log(`site: ${published.length} pages and ${checkedImages.size} pictures checked`)

// ---- 4. vectors ---------------------------------------------------------------------------------------------------------------------

const { embeddingCoverage } = await import('../../src/lib/embeddings/store')
const coverage = await embeddingCoverage(payload)
problems.push(...vectorProblems(coverage, has('embedded')))
console.log(`vectors: ${coverage.embedded} of ${coverage.eligible} eligible stories`)

// ---- report -------------------------------------------------------------------------------------------------------------------------

const summary = summarize(problems)
console.log(JSON.stringify(summary, null, 1))
for (const p of problems.filter((x) => x.severity === 'fail').slice(0, 30)) console.log(`FAIL ${p.code} ${p.path}${p.detail ? `  ${p.detail}` : ''}`)
if (out) {
  fs.writeFileSync(out, JSON.stringify({ site, expected: expected.length, found: stored.length, ...summary, problems }, null, 1))
  console.log(`report written to ${out}`)
}
process.exit(summary.failed ? 1 : 0)
