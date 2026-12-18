import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidateTag } from '@/lib/revalidate'

/**
 * Sports blocks read their games, teams and standings through `lib/section-data` under one tag, so saving any of them refreshes the pages that hold a
 * Sports block and nothing else. (The blocks are built after the data model; the tag is here now so no save is ever missed.)
 */
export const SPORTS_TAG = 'sports'

export const revalidateSports: CollectionAfterChangeHook = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) revalidateTag(SPORTS_TAG, 'max')
  return doc
}

export const revalidateSportsDelete: CollectionAfterDeleteHook = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) revalidateTag(SPORTS_TAG, 'max')
  return doc
}
