/** The Payload job that keeps one story's CDS document in step with the story (`jobs/cdsSync.ts`), and the queue it runs in. */
export const CDS_TASK = 'cdsSync' as const
export const CDS_QUEUE = 'cds'

/** What the site does with stories: nothing, build and record what it would send (a trial run), or send. A Site setting. */
export const OUTBOUND_MODES = ['off', 'dryRun', 'send'] as const
export type OutboundMode = (typeof OUTBOUND_MODES)[number]
