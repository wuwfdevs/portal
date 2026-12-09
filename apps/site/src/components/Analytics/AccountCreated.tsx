'use client'

import { useEffect } from 'react'

import { analytics } from '@/lib/analytics/dispatch'
import { NEW_ACCOUNT_COOKIE } from '@/lib/audience/new-account'

/**
 * Sends `account_created` once on the page a reader's first sign-in returned them to, then clears the marker the confirm route left
 * (`NEW_ACCOUNT_COOKIE`). Sent from the browser so the visitor's analytics choice holds; draws nothing.
 */
export function AccountCreated() {
  useEffect(() => {
    if (!document.cookie.split('; ').some((c) => c === `${NEW_ACCOUNT_COOKIE}=1`)) return
    document.cookie = `${NEW_ACCOUNT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
    analytics.track({ name: 'account_created', method: 'email_link' })
  }, [])
  return null
}
