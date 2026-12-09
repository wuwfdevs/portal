import { describe, expect, it } from 'vitest'

import { TEMPLATE_STARTERS } from './starters'
import { templateToBoards, type TemplateRow } from './to-boards'

const list = (set: string) => ({ id: `${set}-template-list`, blockType: 'sectionRecordList' })
const support = (set: string) => ({ id: `${set}-template-support`, blockType: 'sectionSupport' })
const text = (id: string) => ({ id, blockType: 'sectionText' })

const row = (over: Partial<TemplateRow>): TemplateRow => ({ set: 'section', hasRecord: false, slug: 'template-section', title: 'Section page template', sections: [], sectionsBelow: null, ...over })

describe('templateToBoards', () => {
  it('makes an unchanged starter the new starter, title included', () => {
    for (const set of ['section', 'show', 'person'] as const) {
      const out = templateToBoards(row({ set, slug: TEMPLATE_STARTERS[set].slug, sections: [list(set), support(set)] }))
      expect(out.title).toBe(TEMPLATE_STARTERS[set].title)
      expect(out.sections).toEqual(TEMPLATE_STARTERS[set].sections)
      expect(out.sectionsBelow).toEqual(TEMPLATE_STARTERS[set].sectionsBelow)
    }
  })

  it('keeps an edited section page in its order: what was after the list goes below it', () => {
    const out = templateToBoards(row({ sections: [text('a'), list('section'), text('b'), support('section')] }))
    expect(out.title).toBe('Section page template')
    expect(out.sections).toEqual([text('a')])
    expect(out.sectionsBelow).toEqual([text('b'), support('section')])
  })

  it('removes the list from a show or a record\'s own page and keeps the rest in one run', () => {
    expect(templateToBoards(row({ set: 'show', hasRecord: true, slug: 'x', sections: [text('a'), list('show'), text('b')] })).sections).toEqual([text('a'), text('b')])
    expect(templateToBoards(row({ set: 'person', slug: 'x', sections: [list('person'), text('b')] })).sections).toEqual([text('b')])
  })

  it('leaves a page with no Record list alone', () => {
    const r = row({ slug: 'mine', sections: [text('a')] })
    expect(templateToBoards(r)).toBe(r)
  })
})
