import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { canSeeAudience } from '@/access/permissions'
import { spanLabel } from '@/lib/analytics-screen/range'
import { tableCsv } from '@/lib/analytics-screen/report'
import { screenParamsOf } from '@/lib/analytics-screen/url'

// "Export CSV" on Analytics > Content: the table as shown (same range, filters, tab and format), every row. Staff only: the person's admin
// session is checked with the same rule as the screen (`canSeeAudience`); anyone else gets 401 or 403 and no figures. Never cached.
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: request.headers }).catch(() => ({ user: null }))
  if (!user) return new Response('Sign in to the admin first.', { status: 401, headers: { 'Cache-Control': 'no-store' } })
  if (!canSeeAudience(user as Parameters<typeof canSeeAudience>[0])) return new Response('Not allowed.', { status: 403, headers: { 'Cache-Control': 'no-store' } })

  const url = new URL(request.url)
  const params = screenParamsOf(Object.fromEntries(url.searchParams.entries()))
  const { loadContentScreen } = await import('@/lib/analytics-screen/load')
  const screen = await loadContentScreen(params)
  const { range, tab, environment } = screen.choices
  const heading = `WUWF.org ${environment === 'production' ? 'public site' : 'staging'}, ${spanLabel(range.from, range.to)} (Central time).`
  const csv = tableCsv(tab, screen.table, heading)
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="wuwf-analytics-${tab}-${range.from}-to-${range.to}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
