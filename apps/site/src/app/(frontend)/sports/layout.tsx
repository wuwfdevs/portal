import React from 'react'

import { SectionNav } from '@/components/SectionNav'
import { sportsCondensed } from '@/components/Sports/fonts'

/** The strip under the site header on every Sports page (board "WUWF Sports header"). The in-page links lead to sections that draw nothing when there is nothing to show (the strip hides such a link on load). */
export default function SportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={sportsCondensed.variable}>
      <SectionNav
        homeHref="/sports"
        items={[
          { label: 'Scores & schedule', href: '/sports/schedule' },
          { label: 'Watch & listen', href: '/sports/watch' },
          { label: 'Teams', href: '/sports/teams' },
          { label: 'The D-I transition', href: '/sports#transition' },
          { label: 'Newsletter', href: '/sports#newsletter' },
          { label: 'About WUWF Sports', href: '/sports/about' },
        ]}
        label="WUWF Sports"
        tone="dark"
      />
      {children}
    </div>
  )
}
