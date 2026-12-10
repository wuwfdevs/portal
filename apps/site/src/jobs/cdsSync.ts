import type { TaskConfig } from 'payload'

import { CDS_QUEUE, CDS_TASK } from '@/lib/network/outbound/queue'

export { CDS_QUEUE }

type Io = {
  input: { postId: string; documentId?: string | null; force?: boolean | null }
  output: { outcome: string; documentId: string }
}

/**
 * Keeps one WUWF story's document in NPR's Content Distribution Service in step with the story (`CDS-DISTRIBUTION.md`; `lib/network/outbound`).
 * Queued by the story's hooks (`hooks/distribution.ts`) and run by `/api/jobs/run`. A burst of saves to one story leaves one waiting job:
 * a newer job supersedes an older one with the same key. What it may do is set in Site settings (off, a trial run, or send) and needs the
 * site's own write key to send; with neither it does nothing.
 */
export const cdsSyncTask: TaskConfig<Io> = {
  slug: CDS_TASK,
  label: 'NPR network: update one story',
  retries: 4,
  concurrency: { key: ({ input }) => `cds:post:${input.postId}`, exclusive: true, supersedes: true },
  inputSchema: [
    { name: 'postId', type: 'text', required: true },
    { name: 'documentId', type: 'text' },
    // Set by the daily sweep for a document NPR no longer holds: send it even though it has not changed.
    { name: 'force', type: 'checkbox' },
  ],
  outputSchema: [
    { name: 'outcome', type: 'text', required: true },
    { name: 'documentId', type: 'text' },
  ],
  handler: async ({ input, req }) => {
    // Imported here, not at the top: the Payload CLI loads this file through the config.
    const { outboundDeps } = await import('@/lib/network/outbound/payload-store')
    const { syncOne } = await import('@/lib/network/outbound/sync')
    const result = await syncOne({ postId: input.postId, documentId: input.documentId ?? null, force: input.force === true }, await outboundDeps(req.payload))
    return { output: { outcome: result.outcome, documentId: result.documentId ?? '' } }
  },
}
