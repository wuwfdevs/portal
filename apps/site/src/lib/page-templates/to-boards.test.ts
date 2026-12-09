import { describe, expect, it } from 'vitest'

import { TEMPLATE_STARTERS } from './starters'
import { templateToBoards, type TemplateRow } from './to-boards'

const list = (set: string) => ({ id: `${set}-template-list`, blockType: 'sectionRecordList', hidden: false, tone: 'plain' })
const SUPPORT_TITLE: Record<string, string> = { section: 'Local reporting depends on you', topic: 'Keep this reporting going', show: 'Support this show' }
const support = (set: string) => ({
  id: `${set}-template-support`,
  blockType: 'sectionSupport',
  hidden: false,
  tone: 'grey',
  heading: { title: SUPPORT_TITLE[set] },
  note: 'Opens WUWF\'s donation form.',
})
const OLD_TITLE: Record<string, string> = { section: 'Section page template', show: 'Show page template', person: 'Person page template' }
const text = (id: string) => ({ id, blockType: 'sectionText' })

const row = (over: Partial<TemplateRow>): TemplateRow => ({ set: 'section', hasRecord: false, slug: 'template-section', title: 'Section page template', sections: [], sectionsBelow: null, ...over })

describe('templateToBoards', () => {
  it('makes an unchanged starter the new starter, title included', () => {
    for (const set of ['section', 'show', 'person'] as const) {
      const sections = set === 'person' ? [list(set)] : [list(set), { ...support(set), blockName: null, anchor: '' }]
      const out = templateToBoards(row({ set, slug: TEMPLATE_STARTERS[set].slug, title: OLD_TITLE[set], sections }))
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

  it('keeps a starter whose words were edited, removing only the list', () => {
    const edited = { ...support('section'), heading: { title: 'Our own ask' } }
    const out = templateToBoards(row({ sections: [list('section'), edited] }))
    expect(out.title).toBe('Section page template')
    expect(out.sections).toEqual([])
    expect(out.sectionsBelow).toEqual([edited])
    const retitled = templateToBoards(row({ title: 'Our sections', sections: [list('section'), support('section')] }))
    expect(retitled.title).toBe('Our sections')
    expect(retitled.sectionsBelow).toEqual([support('section')])
  })

  it('turns a show page\'s list into an Episodes section in the same place', () => {
    for (const over of [{ hasRecord: true, slug: 'x' }, { slug: 'template-show', sections: [list('show'), { ...support('show'), tone: 'dark' }] }]) {
      const out = templateToBoards(row({ set: 'show', sections: [text('a'), { ...list('show'), hidden: true }, text('b')], ...over }))
      const at = out.sections!.findIndex((s) => s.blockType === 'sectionList')
      expect(at).toBeGreaterThan(-1)
      expect(out.sections![at]).toMatchObject({ source: 'episodes', moreLabel: 'All episodes', id: 'show-template-list-episodes' })
      expect(out.sections!.some((s) => s.blockType === 'sectionRecordList')).toBe(false)
    }
    const own = templateToBoards(row({ set: 'show', hasRecord: true, slug: 'x', sections: [text('a'), { ...list('show'), hidden: true }, text('b')] }))
    expect(own.sections).toEqual([text('a'), expect.objectContaining({ blockType: 'sectionList', hidden: true }), text('b')])
  })

  it('removes the list from a person\'s page and keeps the rest in one run', () => {
    expect(templateToBoards(row({ set: 'person', slug: 'x', sections: [list('person'), text('b')] })).sections).toEqual([text('b')])
  })

  it('leaves a page with no Record list alone', () => {
    const r = row({ slug: 'mine', sections: [text('a')] })
    expect(templateToBoards(r)).toBe(r)
  })
})
