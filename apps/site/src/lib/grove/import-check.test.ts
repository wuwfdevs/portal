import { describe, expect, it } from 'vitest'

import { compareStories, pageProblems, readStoryPage, summarize, vectorProblems } from './import-check'

const e = (groveId: string, path: string) => ({ groveId, path, title: 't' })
const s = (groveId: string, path: string | null, status = 'published') => ({ id: Number(groveId), groveId, path, status, title: 't' })

describe('compareStories', () => {
  it('passes a story at its Grove address, published', () => {
    expect(compareStories([e('1', '/news/2020-01-01/a')], [s('1', '/news/2020-01-01/a')])).toEqual([])
  })

  it('fails a missing story, a changed address and a draft; warns for a move to /shows', () => {
    const problems = compareStories(
      [e('1', '/news/2020-01-01/a'), e('2', '/news/2020-01-01/b'), e('3', '/news/2020-01-01/c'), e('4', '/show/x/2020-01-01/d')],
      [s('2', '/news/2020-01-01/bee'), s('3', '/news/2020-01-01/c', 'draft'), s('4', '/shows/x/2020-01-01/d')],
    )
    expect(problems.map((p) => [p.code, p.severity])).toEqual([
      ['story.missing', 'fail'],
      ['story.path-changed', 'fail'],
      ['story.not-published', 'fail'],
      ['story.moved-to-shows', 'warn'],
    ])
  })
})

describe('readStoryPage', () => {
  const html = `<html><body><h1 class="x">Bay &amp; <em>Bridge</em></h1>
    <article><p>One two three.</p><p>Four <a href="/x">five</a>&nbsp;six.</p></article>
    <img alt="" src="/_next/image?url=%2Fapi%2Fmedia%2Ffile%2Fa.jpg&amp;w=1080&amp;q=75"><img src="data:image/gif;base64,R0"><img src="https://cdn.example.org/b.jpg"></body></html>`

  it('reads the headline, counts the words in paragraphs and lists the pictures', () => {
    const page = readStoryPage(html, 'https://staging.example.org/news/2020-01-01/a')
    expect(page.headline).toBe('Bay & Bridge')
    expect(page.words).toBe(6)
    expect(page.images).toEqual(['https://staging.example.org/_next/image?url=%2Fapi%2Fmedia%2Ffile%2Fa.jpg&w=1080&q=75', 'https://cdn.example.org/b.jpg'])
  })

  it('finds nothing on an empty page', () => {
    expect(readStoryPage('<html></html>', 'https://x.org/')).toEqual({ headline: null, words: 0, images: [] })
  })
})

describe('pageProblems', () => {
  it('fails a status other than 200, a page with no headline and one with no words', () => {
    expect(pageProblems('/a', 404, null).map((p) => p.code)).toEqual(['page.status'])
    expect(pageProblems('/a', 200, { headline: null, words: 3 }).map((p) => p.code)).toEqual(['page.no-headline', 'page.no-body'])
    expect(pageProblems('/a', 200, { headline: 'A', words: 250 })).toEqual([])
  })
})

describe('vectorProblems', () => {
  it('warns before step 5 and fails after it', () => {
    expect(vectorProblems({ eligible: 10, embedded: 10 }, true)).toEqual([])
    expect(vectorProblems({ eligible: 10, embedded: 4 }, false)[0]!.severity).toBe('warn')
    expect(vectorProblems({ eligible: 10, embedded: 4 }, true)[0]!.severity).toBe('fail')
  })
})

describe('summarize', () => {
  it('counts by code and fails on any failure', () => {
    expect(summarize([{ severity: 'warn', code: 'b', path: '/' }, { severity: 'fail', code: 'a', path: '/' }, { severity: 'fail', code: 'a', path: '/x' }])).toEqual({ failed: true, fails: 2, warns: 1, byCode: { a: 2, b: 1 } })
    expect(summarize([]).failed).toBe(false)
  })
})
