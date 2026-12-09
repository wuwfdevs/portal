import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { FellowshipMission } from './FellowshipParts'

const draw = (fellowship: Record<string, unknown>) => renderToStaticMarkup(FellowshipMission({ data: { fellowship: { id: 1, title: 'Environment', ...fellowship } as never } }) as never)

describe('FellowshipMission (the coded hub and a fellowship template both draw it)', () => {
  it('draws the mission headline, the mission and the focus areas', () => {
    const html = draw({ missionHeadline: 'Report the coast', mission: 'Two years on the water.', focusAreas: [{ id: 'a', title: 'Fisheries', blurb: 'Who catches what' }] })
    expect(html).toContain('The mission')
    expect(html).toContain('Report the coast')
    expect(html).toContain('Two years on the water.')
    expect(html).toContain('Fisheries')
  })
  it('draws nothing with none of them', () => {
    expect(draw({})).toBe('')
  })
})
