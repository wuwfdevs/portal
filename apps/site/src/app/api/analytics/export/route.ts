import { spanLabel } from '@/lib/analytics-screen/range'
import { tableCsv } from '@/lib/analytics-screen/report'
import { screenParamsOf } from '@/lib/analytics-screen/url'

import { csvHeading, csvResponse, refusal } from './guard'

// "Export CSV" on Analytics > Content: the table as shown (same range, filters, tab and format), every row. Staff only (`guard.ts`). Never cached.
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  const refused = await refusal(request)
  if (refused) return refused
  const params = screenParamsOf(Object.fromEntries(new URL(request.url).searchParams.entries()))
  const { loadContentScreen } = await import('@/lib/analytics-screen/load')
  const screen = await loadContentScreen(params)
  const { range, tab, environment } = screen.choices
  return csvResponse(tableCsv(tab, screen.table, csvHeading(environment, spanLabel(range.from, range.to))), `wuwf-analytics-${tab}-${range.from}-to-${range.to}.csv`)
}
