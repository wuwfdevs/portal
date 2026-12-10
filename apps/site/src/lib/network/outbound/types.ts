/**
 * The shapes the outbound converter works on (`CDS-DISTRIBUTION.md`, section 5). Everything here is plain data: a story is shaped into an
 * `OutboundStory` by `shape.ts` (from a Payload record) and turned into a CDS document by `document.ts`, with no Payload, React or network.
 */

/** Where and as whom the site writes. The service and prefix are Site settings; the hosts follow the key (stage or production). */
export type OutboundConfig = {
  /** WUWF's Organization V4 service, `s` and digits. It is the owner, the branding and the authorized service of every document. */
  serviceId: string
  /** The document prefix NPR assigned with the write key, lowercase letters and digits: `wuwf`. */
  documentPrefix: string
  /** The public site, with https and no path: `https://www.wuwf.org`. Canonical pages and file addresses are made absolute from it. */
  siteOrigin: string
  /** NPR's Organization API for the key's environment: `https://organization.api.npr.org` or `https://stage-organization.api.npr.org`. */
  organizationApi: string
}

/** May other stations republish this picture or file? Unknown is treated as No. */
export type MediaRights = 'yes' | 'no' | 'unknown'

export type OutboundCrop = { url: string; width: number | null; height: number | null; mimeType: string | null }

export type OutboundPicture = {
  id: number | string
  alt: string | null
  credit: string | null
  source: string | null
  caption: string | null
  rights: MediaRights
  /** The crops NPR asks for. `wide` is 16:9 (NPR.org), `square` 1:1 (the NPR app); `standard` is the picture at its own shape. */
  crops: { standard: OutboundCrop | null; wide: OutboundCrop | null; square: OutboundCrop | null }
}

export type OutboundAudio = {
  id: number | string
  url: string
  mimeType: string | null
  durationSeconds: number | null
  fileSize: number | null
  membersOnly: boolean
  rights: MediaRights
}

/** What the editor chose in the story's Distribution group. */
export type DistributionChoice = {
  share: boolean
  /** Collection 319418027: Local Headlines on NPR.org and in the app, and the app's listening mix when the story has audio. */
  offerToNprApps: boolean
  /** Collection 500549367, "NPR One Prioritized Local Stories". Publishers only. */
  featureInNprApps: boolean
  /** ISO time; empty means the default, publish time plus seven days. */
  recommendUntil: string | null
  /** An appeal or announcement is the station talking about itself, not reporting: it never goes out. */
  appeal: boolean
}

export type OutboundStory = {
  id: number | string
  /** The CDS document id this story is already known by (a Grove-era document NPR let us take over), else null. */
  cdsId: string | null
  title: string
  dek: string | null
  description: string | null
  /** The story's address on the site, starting with `/`. */
  path: string | null
  status: 'draft' | 'published'
  source: 'wuwf' | 'npr' | 'wire'
  /** Set on a story that came from CDS: never sent back. */
  originalCdsId: string | null
  /**
   * Migrated from Grove (`legacy.groveId`). Its copy in CDS is the document Grove wrote, so it is not sent under a new id (that would put it
   * in the network twice); it goes out only under the Grove-era id, once NPR lets the site take that document over (section 7).
   */
  migrated: boolean
  membersOnly: boolean
  format: 'web' | 'audio' | 'video' | 'live'
  /** A partner's reporting published under its own identity is theirs to send, not ours. */
  partner: boolean
  publishedAt: string | null
  /** When something a reader sees last changed; falls back to the publish time. */
  editorialModifiedAt: string | null
  bylines: string[]
  lead: OutboundPicture | null
  audio: OutboundAudio | null
  /** The Lexical root of the body, as stored (relations in blocks populated, or bare ids, which are left out). */
  body: unknown
  distribution: DistributionChoice
}
