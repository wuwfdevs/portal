import { bodyToParts, type BodyOptions } from './body'
import { canonicalUrlOf } from './document'
import { nprChecklist, sendVerdict, type NprCheck } from './eligibility'
import type { OutboundStory } from './types'

/**
 * What the editor sees beside "Share with public radio" (`CDS-DISTRIBUTION.md`, section 4): whether the story would be shared once published,
 * and which of NPR's conditions for Local Headlines and the app's listening mix it meets. Pure. It reads the story as the editor last saved it,
 * draft or not, and none of it blocks a save: it only says what NPR will do with the story.
 */

export type StoryChecklist = {
  /** Null when the story would be shared once published; otherwise why not. Publication itself is not counted here. */
  notShared: string | null
  offered: boolean
  headlines: NprCheck[]
  /** Only when the story has featured audio: the listening mix is for stories with audio. */
  listening: NprCheck[] | null
  wordCount: number
  /** Parts of the body that travel as a sentence linking back to the story (audio, video, embeds...), in the editor's words. */
  linkedBack: string[]
  /** Parts of the body that are left out (the station's own asks and furniture). */
  leftOut: string[]
}

/** How each body block that cannot travel whole is described to the editor (`body.ts`, `block`). */
const LINKED_BACK: Readonly<Record<string, string>> = {
  gallery: 'a gallery (its first photo goes, with a link to the rest)',
  audioPlayer: 'audio in the body',
  videoPlayer: 'a video',
  embed: 'an embed',
  dataViz: 'a chart or map',
  widget: 'an interactive',
}
const LEFT_OUT: Readonly<Record<string, string>> = {
  listeningAsk: 'a listening question',
  banner: 'a banner',
  linkLine: 'a link line',
}
const describe = (type: string): { linked?: string; left?: string } =>
  LINKED_BACK[type] ? { linked: LINKED_BACK[type] } : { left: LEFT_OUT[type] ?? `a ${type} block` }

export function storyChecklist(story: OutboundStory, options: Pick<BodyOptions, 'toPicture' | 'sanitizeHtml' | 'siteOrigin'>): StoryChecklist {
  const verdict = sendVerdict({ ...story, status: 'published' })
  const canonicalUrl = canonicalUrlOf(story, options) ?? options.siteOrigin
  const body = bodyToParts(story.body, { ...options, canonicalUrl })
  const { headlines, listening } = nprChecklist(story, body.wordCount)
  return {
    notShared: verdict.send ? null : verdict.reason,
    offered: story.distribution.offerToNprApps,
    headlines,
    listening: story.audio ? listening : null,
    wordCount: body.wordCount,
    linkedBack: [...new Set(body.degraded.map((t) => describe(t).linked).filter((w): w is string => Boolean(w)))],
    leftOut: [...new Set(body.degraded.map((t) => describe(t).left).filter((w): w is string => Boolean(w)))],
  }
}
