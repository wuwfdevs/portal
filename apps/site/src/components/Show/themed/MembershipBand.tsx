import Link from 'next/link'
import React from 'react'

import { cn } from '@/utilities/ui'

import { t } from './styles'

/**
 * The membership band at the foot of a themed show's pages (boards 21, 23): supporting the show is supporting the
 * station. It links to the show's support page and, when the show has members-only episodes, tells a member where their
 * private feed is (their account; never a feed address on a public page).
 */
export function MembershipBand({ showTitle, showPath, heading, intro, hasMembersFeed = false }: { showTitle: string; showPath: string; heading?: string | null; intro?: string | null; hasMembersFeed?: boolean }) {
  return (
    <section aria-labelledby="membership-band-heading" className={cn('mt-20 border-y', t.rule)}>
      <div className={cn(t.container, 'flex flex-col gap-5 py-14 md:flex-row md:items-end md:justify-between')}>
        <div className="flex max-w-[44rem] flex-col gap-3">
          <p className={t.eyebrow}>Support {showTitle}</p>
          <h2 className={cn(t.display, 'text-4xl md:text-5xl')} id="membership-band-heading">
            {heading || 'Become a WUWF member'}
          </h2>
          <p className={cn('text-lg italic leading-relaxed', t.muted)}>
            {intro || `${showTitle} is a production of WUWF Public Media. The way to support the show is the way to support the station: a sustaining membership, a tax-deductible gift to WUWF.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
          <Link className={t.primary} href={`${showPath}/support`}>
            Support the show
          </Link>
          {hasMembersFeed && <MembersFeedLink />}
        </div>
      </div>
    </section>
  )
}

/** "Already a member? Get your feed": the account page lists a member's private feeds (and asks a signed-out reader to sign in). */
export function MembersFeedLink() {
  return (
    <p className={cn('text-base', t.muted)}>
      Already a member?{' '}
      <Link className="font-semibold underline underline-offset-4" href="/account">
        Get your feed
      </Link>
    </p>
  )
}
