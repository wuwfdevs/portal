import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const jobs: string[] = []
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({
  getPayload: async () => ({
    jobs: {
      queue: async ({ input }: { input: { day: string; environment: string } }) => jobs.push(`${input.environment}:${input.day}`),
      run: async () => ({ remainingJobsFromQueried: 0 }),
    },
  }),
}))

import { GET } from './route'

const call = (auth?: string) => GET(new Request('https://x.test/api/analytics/rollup', { headers: auth ? { authorization: auth } : {} }))
const KEYS = ['CRON_SECRET', 'ANALYTICS_ROLLUP', 'ANALYTICS_ROLLUP_STAGING', 'POSTHOG_PERSONAL_API_KEY', 'POSTHOG_PROJECT_ID'] as const

describe('the nightly analytics rollup', () => {
  const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]))
  beforeEach(() => {
    jobs.length = 0
    for (const k of KEYS) delete process.env[k]
  })
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k]
      else process.env[k] = saved[k]
    }
  })
  it('answers 401 and queues nothing without the cron secret', async () => {
    expect((await call('Bearer anything')).status).toBe(401)
    process.env.CRON_SECRET = 'right-secret'
    expect((await call()).status).toBe(401)
    expect((await call('Bearer wrong')).status).toBe(401)
    expect(jobs).toEqual([])
  })
  it('does nothing until the rollup is switched on and PostHog can be read', async () => {
    process.env.CRON_SECRET = 'right-secret'
    expect(await (await call('Bearer right-secret')).json()).toEqual({ status: 'not_configured' })
    process.env.ANALYTICS_ROLLUP = 'on'
    expect(await (await call('Bearer right-secret')).json()).toEqual({ status: 'not_configured' })
    expect(jobs).toEqual([])
  })
  it('queues yesterday for each environment switched on', async () => {
    Object.assign(process.env, { CRON_SECRET: 'right-secret', ANALYTICS_ROLLUP: 'on', ANALYTICS_ROLLUP_STAGING: 'on', POSTHOG_PERSONAL_API_KEY: 'phx_test', POSTHOG_PROJECT_ID: '1' })
    const body = await (await call('Bearer right-secret')).json()
    expect(body).toMatchObject({ status: 'ran', environments: ['production', 'preview'], remaining: 0 })
    expect(jobs).toEqual([`production:${body.day}`, `preview:${body.day}`])
  })
})
