import { describe, expect, it } from 'vitest'

import { cdsWriter, cdsWriterFromEnv, HELD_BATCH, organizationApiFor, type WriteFetch } from './writer'

describe('the CDS writer', () => {
  it('asks which of our documents CDS holds, reading only their ids', async () => {
    const seen: string[] = []
    const fetchImpl: WriteFetch = async (url, init) => {
      seen.push(`${init.method} ${url}`)
      return { ok: true, status: 200, json: async () => ({ resources: [{ id: 'wuwf-1', title: 'x' }, { nope: true }] }) }
    }
    const writer = cdsWriter('token', 'https://stage-content.api.npr.org/v1/', fetchImpl)
    const answer = await writer.held(['wuwf-1', 'wuwf-2'])
    expect(answer).toEqual({ ok: true, status: 200, held: new Set(['wuwf-1']) })
    expect(seen).toEqual(['GET https://stage-content.api.npr.org/v1/documents?ids=wuwf-1%2Cwuwf-2&limit=2'])
    await expect(writer.held(Array.from({ length: HELD_BATCH + 1 }, (_, i) => `wuwf-${i}`))).rejects.toThrow()
    await expect(writer.held(['../etc'])).rejects.toThrow()
  })

  it('reports a refusal as not knowing, never as an empty answer', async () => {
    const writer = cdsWriter('token', 'https://stage-content.api.npr.org/v1', async () => ({ ok: false, status: 401 }))
    expect(await writer.held(['wuwf-1'])).toEqual({ ok: false, status: 401 })
  })

  it('has no address unless one is set, and follows stage or production from it', () => {
    expect(cdsWriterFromEnv({ NPR_CDS_WRITE_TOKEN: 't' })).toBeNull()
    expect(organizationApiFor('https://stage-content.api.npr.org/v1')).toBe('https://stage-organization.api.npr.org')
    expect(organizationApiFor('https://content.api.npr.org/v1')).toBe('https://organization.api.npr.org')
  })
})
