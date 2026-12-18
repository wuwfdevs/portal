import React from 'react'

import { SectionNav } from '@/components/SectionNav'

/** The strip under the site header on every Sports page (board "WUWF Sports header"). Only places that exist: no newsletter or transition link until those are built. */
export default function SportsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SectionNav
        homeHref="/sports"
        items={[
          { label: 'Scores & schedule', href: '/sports' },
          { label: 'Watch & listen', href: '/sports/watch' },
          { label: 'Teams', href: '/sports#programs' },
        ]}
        label="WUWF Sports"
      />
      {children}
    </>
  )
}
