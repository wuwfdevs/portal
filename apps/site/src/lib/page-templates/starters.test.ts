import { describe, expect, it } from 'vitest'

import { blocksOfferedFor } from '@/blocks/sections/registry'
import { TEMPLATE_SET_IDS } from '@/lib/page-sets/registry'

import { shownRecordLists } from './record'
import { TEMPLATE_STARTERS } from './starters'

describe('the starter templates', () => {
  for (const set of TEMPLATE_SET_IDS) {
    const starter = TEMPLATE_STARTERS[set]
    it(`${set}: shows exactly one Record list, uses only blocks its set is offered, and has unique section ids`, () => {
      expect(shownRecordLists(starter.sections)).toBe(1)
      const offered = blocksOfferedFor(set)
      for (const s of starter.sections) expect(offered, s.blockType).toContain(s.blockType)
      expect(new Set(starter.sections.map((s) => s.id)).size).toBe(starter.sections.length)
    })
  }
  it('has unique slugs', () => {
    expect(new Set(TEMPLATE_SET_IDS.map((s) => TEMPLATE_STARTERS[s].slug)).size).toBe(TEMPLATE_SET_IDS.length)
  })
})
