import { describe, expect, it } from 'vitest'

import { blocksOfferedFor } from '@/blocks/sections/registry'
import { TEMPLATE_SET_IDS } from '@/lib/page-sets/registry'

import { hasSectionsBelow } from './arrangement'
import { TEMPLATE_STARTERS } from './starters'

describe('the starter templates', () => {
  for (const set of TEMPLATE_SET_IDS) {
    const starter = TEMPLATE_STARTERS[set]
    it(`${set}: uses only blocks its set is offered, has unique section ids, and has sections below the list only where the set does`, () => {
      const offered = blocksOfferedFor(set)
      const all = [...starter.sections, ...starter.sectionsBelow]
      for (const s of all) expect(offered, s.blockType).toContain(s.blockType)
      expect(new Set(all.map((s) => s.id)).size).toBe(all.length)
      if (!hasSectionsBelow(set)) expect(starter.sectionsBelow).toEqual([])
    })
  }
  it('has unique slugs, and titles the set\'s template by its name', () => {
    expect(new Set(TEMPLATE_SET_IDS.map((s) => TEMPLATE_STARTERS[s].slug)).size).toBe(TEMPLATE_SET_IDS.length)
    expect(TEMPLATE_STARTERS.section.title).toBe('Section template')
  })
  it('gives a show its latest episode and its episodes, which are sections there', () => {
    expect(TEMPLATE_STARTERS.show.sections.map((s) => s.blockType)).toEqual(['sectionFeature', 'sectionList', 'sectionSupport'])
  })
})
