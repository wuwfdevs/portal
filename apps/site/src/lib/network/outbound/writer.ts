/**
 * Writing to NPR's Content Distribution Service: `PUT /v1/documents/{id}` (create or replace the whole document) and `DELETE`. Server only.
 *
 * The write key is its own variable, `NPR_CDS_WRITE_TOKEN`, never the read key (`NPR_CDS_TOKEN`) and never the Portal's: NPR issues write
 * access with a document prefix, and a read key does not carry it. The address is `NPR_CDS_WRITE_BASE` and has **no default**, so the site
 * cannot write to production by omission: it is `https://stage-content.api.npr.org/v1` on Preview and `https://content.api.npr.org/v1` only
 * when production writing is meant. The Organization API host follows it (stage documents name `stage-organization.api.npr.org`; NPR FAQ).
 *
 * Like the reader, it reports only a status: a response body from CDS is never put in an error, a log or a screen.
 */

export type WriteResult = { ok: boolean; status: number }

export interface CdsWriter {
  put(id: string, document: unknown): Promise<WriteResult>
  delete(id: string): Promise<WriteResult>
}

export type WriteFetch = (url: string, init: { method: 'PUT' | 'DELETE'; headers: Record<string, string>; body?: string; cache: 'no-store'; signal: AbortSignal }) => Promise<{ ok: boolean; status: number }>

const DOCUMENT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function cdsWriter(token: string, base: string, fetchImpl: WriteFetch = fetch as unknown as WriteFetch): CdsWriter {
  const root = base.replace(/\/+$/, '')
  if (!root.startsWith('https://')) throw new Error('The NPR CDS address must start with https://.')
  const url = (id: string) => {
    if (!DOCUMENT_ID.test(id)) throw new Error('A CDS document id is lowercase letters, digits and dashes.')
    return `${root}/documents/${id}`
  }
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' }
  return {
    async put(id, document) {
      const res = await fetchImpl(url(id), {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(document),
        cache: 'no-store',
        signal: AbortSignal.timeout(30_000),
      })
      return { ok: res.ok, status: res.status }
    },
    async delete(id) {
      const res = await fetchImpl(url(id), { method: 'DELETE', headers, cache: 'no-store', signal: AbortSignal.timeout(30_000) })
      return { ok: res.ok, status: res.status }
    },
  }
}

type Env = Record<string, string | undefined>

/** Stage or production, from the write address. */
export const organizationApiFor = (base: string): string =>
  /^https:\/\/stage-content\.api\.npr\.org(\/|$)/i.test(base.trim()) ? 'https://stage-organization.api.npr.org' : 'https://organization.api.npr.org'

/** The writer and its Organization API host, or null when the site has no write key or no write address. */
export function cdsWriterFromEnv(env: Env = process.env): { writer: CdsWriter; base: string; organizationApi: string } | null {
  const token = env.NPR_CDS_WRITE_TOKEN?.trim()
  const base = env.NPR_CDS_WRITE_BASE?.trim()
  if (!token || !base) return null
  return { writer: cdsWriter(token, base), base, organizationApi: organizationApiFor(base) }
}
