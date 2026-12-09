import { describe, expect, it } from 'vitest'

import { fellowshipHref, fellowshipPageOf } from './route'

describe("a fellowship's addresses", () => {
  it('gives page 1 the plain address and later pages their own', () => {
    expect(fellowshipHref('coastal-futures')).toBe('/fellowships/coastal-futures')
    expect(fellowshipHref('coastal-futures', 1)).toBe('/fellowships/coastal-futures')
    expect(fellowshipHref('coastal-futures', 3)).toBe('/fellowships/coastal-futures/page/3')
  })
  it('reads only page numbers from 2 up', () => {
    expect(fellowshipPageOf('2')).toBe(2)
    expect(fellowshipPageOf('120')).toBe(120)
    for (const bad of ['1', '0', '02', 'x', '', undefined, '12345']) expect(fellowshipPageOf(bad)).toBeNull()
  })
})
