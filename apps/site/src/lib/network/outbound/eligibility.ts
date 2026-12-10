import { isNprAudioType, teaserOf } from './document'
import type { DistributionChoice, OutboundStory } from './types'

/**
 * Which stories go to CDS, and what NPR's placements ask of them (`CDS-DISTRIBUTION.md`, section 4). Pure.
 *
 * The rules in `sendVerdict` are code, not settings: only WUWF's own published stories ever go out, never one that came from CDS, never a
 * members-only one, never an appeal. Inside those rules the editor's "Share with public radio" switch decides. A story that fails a rule but
 * was sent before is removed (`desiredAction`).
 */

export type SendVerdict = { send: true } | { send: false; reason: string }

export function sendVerdict(story: OutboundStory): SendVerdict {
  if (story.source !== 'wuwf') return { send: false, reason: 'Only WUWF\'s own stories go to NPR.' }
  if (story.originalCdsId) return { send: false, reason: 'This story came from NPR\'s network; it is never sent back.' }
  if (story.migrated && !story.cdsId) return { send: false, reason: 'Migrated from Grove: its copy in NPR\'s network is the one Grove sent, so it is not sent again under a new id.' }
  if (story.status !== 'published') return { send: false, reason: 'Not published.' }
  if (story.membersOnly) return { send: false, reason: 'Members-only stories are not shared.' }
  if (story.distribution.appeal) return { send: false, reason: 'Appeals and announcements are not shared.' }
  if (!story.distribution.share) return { send: false, reason: '"Share with public radio" is off.' }
  if (!story.path) return { send: false, reason: 'The story has no address yet.' }
  if (!story.title.trim()) return { send: false, reason: 'The story has no title.' }
  return { send: true }
}

/**
 * The starting choice for a new story. Sharing is on for WUWF's original reporting and off for a partner's story, a members-only story and a
 * live blog (a live blog's updates arrive after the document is written). Offering to NPR's apps follows sharing; featuring is a publisher's act.
 */
export function defaultDistribution(story: { partner: boolean; membersOnly: boolean; format: OutboundStory['format'] }): Pick<DistributionChoice, 'share' | 'offerToNprApps' | 'featureInNprApps'> {
  const share = !story.partner && !story.membersOnly && story.format !== 'live'
  return { share, offerToNprApps: share, featureInNprApps: false }
}

export type CdsState = { status: 'sent' | 'removed' | 'failed' | 'pending' | 'not-eligible' | 'dry-run' | null; lastSentHash: string | null }

/** What the job owes CDS for this story now: write it, take it down, or nothing. */
export function desiredAction(story: OutboundStory, state: CdsState): { action: 'put' } | { action: 'delete'; reason: string } | { action: 'none'; reason: string } {
  const verdict = sendVerdict(story)
  if (verdict.send) return { action: 'put' }
  // Sent before (or a write may have reached CDS before failing): take it down. Never sent: nothing to do.
  const mayExist = state.status === 'sent' || state.status === 'failed' || state.status === 'pending'
  return mayExist ? { action: 'delete', reason: verdict.reason } : { action: 'none', reason: verdict.reason }
}

export type NprCheck = { key: string; label: string; ok: boolean }

/** NPR's documented minimums (Local Headlines, read 2026-12-10). */
export const TEASER_MAX = 170
export const WORDS_MIN = 200
export const SQUARE_MIN = 600
export const WIDE_MIN_WIDTH = 940

/**
 * What NPR's placements ask, checked against the story (NPR docs, tutorials "Local Headlines on NPR.org" and "Adding content to NPR Apps").
 * None of these blocks saving or sharing: they only say whether NPR will show the story there. The 72-hour and seven-day windows run from
 * the publish time and need no check here.
 */
export function nprChecklist(story: OutboundStory, wordCount: number): { headlines: NprCheck[]; listening: NprCheck[] } {
  const teaser = teaserOf(story)
  const square = story.lead?.crops.square
  const wide = story.lead?.crops.wide
  const cleared = story.lead?.rights === 'yes'
  const headlines: NprCheck[] = [
    { key: 'teaser', label: `A teaser (the dek) of ${TEASER_MAX} characters or less`, ok: Boolean(teaser) && (teaser?.length ?? 0) <= TEASER_MAX },
    { key: 'picture', label: 'A lead picture other stations may use', ok: Boolean(story.lead) && cleared },
    { key: 'square', label: `A square crop at least ${SQUARE_MIN} pixels wide`, ok: Boolean(square && (square.width ?? 0) >= SQUARE_MIN) },
    { key: 'wide', label: `A wide (16:9) crop at least ${WIDE_MIN_WIDTH} pixels wide`, ok: Boolean(wide && (wide.width ?? 0) >= WIDE_MIN_WIDTH) },
    { key: 'words', label: `At least ${WORDS_MIN} words`, ok: wordCount >= WORDS_MIN },
  ]
  const audio = story.audio && !story.audio.membersOnly ? story.audio : null
  const listening: NprCheck[] = [
    { key: 'audio', label: 'Featured audio', ok: Boolean(audio) },
    { key: 'audioType', label: 'Audio in a format the app plays (MP3, AAC or HLS)', ok: Boolean(audio && isNprAudioType(audio.mimeType)) },
    { key: 'duration', label: 'The audio\'s length', ok: Boolean(audio && (audio.durationSeconds ?? 0) > 0) },
    { key: 'audioRights', label: 'Audio other stations may play', ok: audio?.rights === 'yes' },
  ]
  return { headlines, listening }
}
