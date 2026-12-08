// The post-import check's rules (IMPORT.md, step 6). Pure: no fetching, no database. `scripts/grove/check-import.ts` reads the
// raw pages, the database and the site, and hands what it found to these functions.
//
// What "the import worked" means here: every story the converter would import is in the database at its Grove address (or moved to
// `/shows/...` by the shows step), published; each one's page answers 200 with a headline and words; every picture on it loads; and
// every eligible story has its vector (after step 5).

export type ExpectedStory = { groveId: string; path: string; title: string }
export type StoredStory = { id: number; groveId: string; path: string | null; status: string | null; title: string | null }

export type Problem = { severity: 'fail' | 'warn'; code: string; path: string; detail?: string }

/**
 * Stories the source has and the database lacks (held or failed in the import: each one should be in the import report), stories
 * saved at another address, and stories saved but not published. An episode moved to `/shows/...` by the shows step is expected
 * to have a new address; any other difference is a failure, because Grove's addresses are kept exactly.
 */
export function compareStories(expected: readonly ExpectedStory[], stored: readonly StoredStory[]): Problem[] {
  const byGrove = new Map(stored.map((s) => [s.groveId, s]))
  const problems: Problem[] = []
  for (const e of expected) {
    const s = byGrove.get(e.groveId)
    if (!s) {
      problems.push({ severity: 'fail', code: 'story.missing', path: e.path, detail: 'not in the database (held or failed: see import-report.json)' })
      continue
    }
    if (s.path !== e.path) {
      const moved = typeof s.path === 'string' && s.path.startsWith('/shows/')
      problems.push({ severity: moved ? 'warn' : 'fail', code: moved ? 'story.moved-to-shows' : 'story.path-changed', path: e.path, detail: `stored at ${s.path ?? '(no path)'}` })
    }
    if (s.status !== 'published') problems.push({ severity: 'fail', code: 'story.not-published', path: e.path, detail: `status ${s.status ?? '(none)'}` })
  }
  return problems
}

const decode = (s: string): string =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")

const text = (html: string): string => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

/** What a story page's HTML shows: its first headline, the words in its paragraphs, and the pictures it asks the browser for. */
export function readStoryPage(html: string, pageUrl: string): { headline: string | null; words: number; images: string[] } {
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)
  const headline = h1 ? text(h1[1]!) || null : null
  let words = 0
  for (const m of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) words += text(m[1]!).split(' ').filter(Boolean).length
  const images = new Set<string>()
  for (const m of html.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/gi)) {
    const src = decode(m[1]!)
    if (src.startsWith('data:')) continue
    try {
      images.add(new URL(src, pageUrl).toString())
    } catch {
      // An address the browser could not read either; the page check reports it as a broken picture through the fetch.
      images.add(src)
    }
  }
  return { headline, words, images: [...images] }
}

/** The page checks for one story, from its status code and what `readStoryPage` found. A page under 20 words has lost its body. */
export function pageProblems(path: string, status: number, page: { headline: string | null; words: number } | null): Problem[] {
  if (status !== 200) return [{ severity: 'fail', code: 'page.status', path, detail: `answered ${status}` }]
  if (!page) return [{ severity: 'fail', code: 'page.unreadable', path }]
  const out: Problem[] = []
  if (!page.headline) out.push({ severity: 'fail', code: 'page.no-headline', path })
  if (page.words < 20) out.push({ severity: 'fail', code: 'page.no-body', path, detail: `${page.words} words in paragraphs` })
  return out
}

/** Step 5 is complete when every eligible story has a vector. Before step 5 has run this is a warning, not a failure. */
export function vectorProblems(coverage: { eligible: number; embedded: number }, expectEmbedded: boolean): Problem[] {
  if (coverage.embedded >= coverage.eligible) return []
  return [{ severity: expectEmbedded ? 'fail' : 'warn', code: 'vectors.missing', path: '(all stories)', detail: `${coverage.embedded} of ${coverage.eligible} eligible stories have a vector` }]
}

/** The report: counts by code, and whether the run failed. */
export function summarize(problems: readonly Problem[]): { failed: boolean; fails: number; warns: number; byCode: Record<string, number> } {
  const byCode: Record<string, number> = {}
  for (const p of problems) byCode[p.code] = (byCode[p.code] ?? 0) + 1
  const fails = problems.filter((p) => p.severity === 'fail').length
  return { failed: fails > 0, fails, warns: problems.length - fails, byCode: Object.fromEntries(Object.entries(byCode).sort()) }
}
