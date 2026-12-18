import React from 'react'

import { SectionNav } from '@/components/SectionNav'

/** The strip under the site header on every Sports page (board "WUWF Sports header"). The in-page links lead to sections that draw nothing when there is nothing to show (the strip hides such a link on load). */
export default function SportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SectionNav
        homeHref="/sports"
        items={[
          { label: 'Scores & schedule', href: '/sports' },
          { label: 'Watch & listen', href: '/sports/watch' },
          { label: 'Teams', href: '/sports#programs' },
          { label: 'The D-I transition', href: '/sports#transition' },
          { label: 'Newsletter', href: '/sports#newsletter' },
          { label: 'About WUWF Sports', href: '/sports/about' },
        ]}
        label="WUWF Sports"
      />
      {children}
    </>
  )
}
