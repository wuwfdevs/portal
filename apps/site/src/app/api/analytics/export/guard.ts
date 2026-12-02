import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { canSeeAudience } from '@/access/permissions'

// The Analytics exports' lock: the person's admin session, checked with the same rule as the screens (`canSeeAudience`). Anyone else gets
// 401 or 403 and no figures.

const refuse = (status: 401 | 403, text: string) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } })

/** A refusal, or null when the request carries a staff session allowed to see the Analytics screens. */
export async function refusal(request: Request): Promise<Response | null> {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: request.headers }).catch(() => ({ user: null }))
  if (!user) return refuse(401, 'Sign in to the admin first.')
  if (!canSeeAudience(user as Parameters<typeof canSeeAudience>[0])) return refuse(403, 'Not allowed.')
  return null
}

export const csvResponse = (csv: string, filename: string): Response =>
  new Response(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' },
  })

export const csvHeading = (environment: 'production' | 'preview', span: string): string =>
  `WUWF.org ${environment === 'production' ? 'public site' : 'staging'}, ${span} (Central time).`
