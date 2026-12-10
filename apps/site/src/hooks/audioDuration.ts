import type { CollectionBeforeChangeHook } from 'payload'

import { audioDurationSeconds } from '../lib/audio/duration'

/**
 * Fills an audio file's length from the file itself when one is uploaded (`lib/audio/duration.ts`): NPR's app needs it to play a shared story,
 * and the player shows it. A length the editor typed in the same save is kept; a replaced file replaces the length it had. A file the parser
 * cannot read leaves the field as it was. Never fails a save.
 */
export const fillAudioDuration: CollectionBeforeChangeHook = async ({ data, req, originalDoc }) => {
  const file = req.file
  if (!file) return data
  try {
    let bytes: Uint8Array | null = file.data && file.data.length ? file.data : null
    if (!bytes && file.tempFilePath) {
      const { readFile } = await import('node:fs/promises')
      bytes = await readFile(file.tempFilePath)
    }
    if (!bytes) return data
    const seconds = audioDurationSeconds(bytes, file.mimetype)
    if (seconds === null) return data
    const typed = data.durationSeconds
    const typedNow = typeof typed === 'number' && typed !== originalDoc?.durationSeconds
    if (!typedNow) data.durationSeconds = seconds
  } catch {
    // The editor can type the length.
  }
  return data
}
