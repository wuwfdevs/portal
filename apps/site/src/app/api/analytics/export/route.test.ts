import { describe, expect, it, vi } from 'vitest'

let user: unknown = null
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ auth: async () => ({ user }) }) }))
const load = vi.fn()
const loadSupport = vi.fn()
vi.mock('@/lib/analytics-screen/load', () => ({ loadContentScreen: (...a: unknown[]) => load(...a), loadSupportScreen: (...a: unknown[]) => loadSupport(...a) }))

import { GET } from './route'
import { GET as GET_SUPPORT } from './support/route'

const call = (qs = '') => GET(new Request(`https://x.test/api/analytics/export${qs}`))

describe('the Analytics CSV export', () => {
  it('answers 401 without an admin session and 403 to an account with no staff role, and loads nothing', async () => {
    user = null
    expect((await call()).status).toBe(401)
    user = { roles: [] }
    expect((await call()).status).toBe(403)
    expect(load).not.toHaveBeenCalled()
  })
  it('sends staff the table as CSV for the range in the address, only the screen’s own parameters', async () => {
    user = { roles: ['editor'] }
    load.mockResolvedValue({ choices: { range: { from: '2026-11-25', to: '2026-12-01' }, tab: 'stories', environment: 'production' }, table: [] })
    const res = await call('?range=7d&tab=stories&evil=1')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="wuwf-analytics-stories-2026-11-25-to-2026-12-01.csv"')
    expect(load).toHaveBeenCalledWith({ range: '7d', tab: 'stories' })
    expect(await res.text()).toContain('WUWF.org public site, Nov. 25 to Dec. 1, 2026 (Central time).')
  })
  it('guards the Support export the same way, and sends its table with the notes under it', async () => {
    user = null
    expect((await GET_SUPPORT(new Request('https://x.test/api/analytics/export/support'))).status).toBe(401)
    user = { roles: [] }
    expect((await GET_SUPPORT(new Request('https://x.test/api/analytics/export/support'))).status).toBe(403)
    expect(loadSupport).not.toHaveBeenCalled()
    user = { roles: ['editor'] }
    loadSupport.mockResolvedValue({
      choices: { range: { from: '2026-11-04', to: '2026-12-01' }, rank: 'form', environment: 'preview' },
      table: [{ key: 'post:1', title: '=HYPERLINK("x")', href: '/a', adminHref: null, chip: 'Read', meta: null, views: 600, seen: 40, clicked: 4, toForm: 12, perThousand: 20 }],
    })
    const res = await GET_SUPPORT(new Request('https://x.test/api/analytics/export/support?range=28d&rank=form'))
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="wuwf-analytics-support-2026-11-04-to-2026-12-01.csv"')
    const text = await res.text()
    expect(text).toContain(`"'=HYPERLINK(""x"")",600,40,fewer than 10,12,20,/a`)
    expect(text).toContain('The site sees a click to the donation form, not the gift.')
    expect(loadSupport).toHaveBeenCalledWith({ range: '28d', rank: 'form' })
  })
})
