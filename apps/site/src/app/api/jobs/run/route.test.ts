import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ran: { queue?: string; limit?: number }[] = []
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({
  getPayload: async () => ({
    jobs: {
      run: async (args: { queue?: string; limit?: number }) => {
        ran.push(args)
        return { remainingJobsFromQueried: 2 }
      },
    },
  }),
}))

import { GET, JOBS_PER_RUN } from './route'

const call = (auth?: string) => GET(new Request('https://example.test/api/jobs/run', { headers: auth ? { authorization: auth } : {} }))

describe('the job runner route', () => {
  beforeEach(() => {
    ran.length = 0
    process.env.CRON_SECRET = 'a-cron-secret-of-enough-length-000'
  })
  afterEach(() => {
    delete process.env.CRON_SECRET
  })

  it('refuses everyone when no secret is set', async () => {
    delete process.env.CRON_SECRET
    expect((await call('Bearer ')).status).toBe(401)
    expect(ran).toEqual([])
  })

  it('refuses a wrong secret', async () => {
    expect((await call('Bearer nope')).status).toBe(401)
    expect(ran).toEqual([])
  })

  it('runs the default queue (scheduled publishing) and the NPR network queue, and answers with counts only', async () => {
    const res = await call('Bearer a-cron-secret-of-enough-length-000')
    expect(res.status).toBe(200)
    expect(ran).toEqual([{ queue: 'default', limit: JOBS_PER_RUN }, { queue: 'cds', limit: JOBS_PER_RUN }])
    expect(await res.json()).toEqual({ status: 'ran', queues: { default: { remaining: 2 }, cds: { remaining: 2 } } })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})
