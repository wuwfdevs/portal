import { describe, expect, it } from 'vitest'

import { pagesUpdate } from './pages'

const rule = (roles: string[]) => pagesUpdate({ req: { user: { roles } } } as never)

describe('pagesUpdate', () => {
  it('lets a publisher (with the administrator\'s sets) edit every page, templates included', () => {
    expect(rule(['administrator'])).toBe(true)
  })

  it('lets an editor edit a record\'s own page and never a set\'s template', () => {
    const where = JSON.stringify(rule(['editor']))
    expect(where).toContain('{"and":[{"pageSet":{"equals":"topic"}},{"topic":{"exists":true}}]}')
    expect(where).toContain('{"and":[{"pageSet":{"equals":"show"}},{"show":{"exists":true}}]}')
    // A plain "pageSet in" never names a template set for an editor.
    const plain = (rule(['editor']) as { or: Array<{ pageSet?: { in?: string[] } }> }).or.find((w) => w.pageSet?.in)
    for (const s of ['section', 'topic', 'person', 'show', 'fellowship']) expect(plain?.pageSet?.in ?? []).not.toContain(s)
  })

  it('lets a publisher edit templates', () => {
    const r = rule(['publisher'])
    if (r === true) return
    const plain = (r as { or: Array<{ pageSet?: { in?: string[] } }> }).or.find((w) => w.pageSet?.in)
    expect(plain?.pageSet?.in).toContain('topic')
  })
})
