/**
 * The sponsor places on the Sports pages. Sports is drawn like a section page (owner, 2026-12-18: "the sponsor zones should align with other sections"), so it
 * uses the section list zones, `list.top` (one presenting sponsor) and `list.rail` (tiles), aimed at the **Sports section** the same way any section's are:
 * a placement aimed at that section runs on the landing page, every team page and every game center, and nowhere else. No new zone and no migration.
 * A site with no Sports section draws no sponsor on these pages (an untargeted placement is not a section's). A failed read leaves them out, never the page.
 */
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Media } from '@/payload-types'

import { loadBanner } from '@/lib/banner/load'
import { topUnitHeldBack } from '@/lib/placements/exclusions'
import { loadListPlacements } from '@/lib/placements/load'
import type { PlacementTile } from '@/lib/placements/tiles'

/** The Sports section's address name: Grove's `/sports/<date>/<slug>` stories are filed under it. */
export const SPORTS_SECTION_SLUG = 'sports'

/** The most tiles the band holds on a Sports page (one row of three, as the home page's rows are). */
export const SPORTS_RAIL_MAX = 3

const readSectionId = async (): Promise<number | null> => {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'sections', where: { slug: { equals: SPORTS_SECTION_SLUG } }, depth: 0, limit: 1, pagination: false, overrideAccess: false })
  const id = found.docs[0]?.id
  return typeof id === 'number' ? id : null
}
const sectionId = unstable_cache(readSectionId, ['sports-section-id'], { revalidate: 300, tags: ['sports', 'sections'] })

export interface SportsSponsors {
  top: PlacementTile<Media> | null
  rail: PlacementTile<Media>[]
}

export async function loadSportsSponsors(): Promise<SportsSponsors> {
  try {
    const id = await sectionId()
    if (id === null) return { top: null, rail: [] }
    const [placements, banner] = await Promise.all([loadListPlacements({ page: 'list', kind: 'section', id }), loadBanner()])
    // A top unit yields to an emergency banner; the band of tiles does not.
    return { top: topUnitHeldBack(banner, 'other') ? null : placements.top, rail: placements.rail.slice(0, SPORTS_RAIL_MAX) }
  } catch {
    return { top: null, rail: [] }
  }
}
