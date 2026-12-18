import { SponsorBand, TopUnit } from '@/components/Placements'
import type { SportsSponsors } from '@/lib/sports/sponsors'

/** The Sports section's presenting sponsor (`list.top`), directly under the page's header. Draws nothing without one. */
export function SportsTop({ sponsors }: { sponsors: SportsSponsors }) {
  if (!sponsors.top) return null
  return (
    <div className="container mt-6">
      <TopUnit tile={sponsors.top} />
    </div>
  )
}

/** The Sports section's tiles (`list.rail`), as the home page's band: labelled "Sponsor messages", apart from the reporting around it. Draws nothing without tiles. */
export function SportsBand({ sponsors }: { sponsors: SportsSponsors }) {
  return <SponsorBand items={sponsors.rail.map((tile) => ({ tile, filler: false }))} />
}
