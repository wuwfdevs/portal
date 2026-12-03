import { describe, expect, it, vi } from 'vitest'

let user: unknown = null
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ auth: async () => ({ user }) }) }))
const load = vi.fn()
vi.mock('@/lib/analytics-screen/load', () => ({ loadContentScreen: (...a: unknown[]) => load(...a) }))

import { GET } from './route'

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
})
