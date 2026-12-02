import { spanLabel } from '@/lib/analytics-screen/range'
import { supportCsv } from '@/lib/analytics-screen/support'
import { screenParamsOf } from '@/lib/analytics-screen/url'

import { csvHeading, csvResponse, refusal } from '../guard'

// "Export CSV" on Analytics > Support: the content that led to support for the range, ranked as shown, every row. Staff only. Never cached.
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const refused = await refusal(request)
  if (refused) return refused
  const params = screenParamsOf(Object.fromEntries(new URL(request.url).searchParams.entries()))
  const { loadSupportScreen } = await import('@/lib/analytics-screen/load')
  const screen = await loadSupportScreen(params)
  const { range, rank, environment } = screen.choices
  return csvResponse(supportCsv(screen.table, rank, csvHeading(environment, spanLabel(range.from, range.to))), `wuwf-analytics-support-${range.from}-to-${range.to}.csv`)
}
