// The analytics events the site may send, and the one check every event passes before it goes anywhere. Pure.
//
// Two kinds (`ANALYTICS.md`, "Events"):
// - the sponsor placement events, which go only to the site's own counter (`/api/placement-counts`), never to a vendor;
// - the product-analytics events (listening, content, attention, video, giving), which go to PostHog behind the visitor's choice (`consent.ts`).
// The rest of the taxonomy in `ANALYTICS.md` is added here, one event at a time, when something emits it. Events carry opaque ids and fixed
// words, never titles, names, free text or anything a visitor typed.

import { ZONES, type ZoneId } from '@/lib/placements/registry'

/** The placement events: the unit was drawn and the page's script could see it, it met the viewable rule (`viewability.ts`), it was clicked. */
export const PLACEMENT_EVENT_NAMES = ['sponsor_placement_measurable', 'sponsor_placement_viewable', 'sponsor_placement_clicked'] as const
export type PlacementEventName = (typeof PLACEMENT_EVENT_NAMES)[number]

/** Which placement an event is about. Every field is an id or a fixed word. */
export interface PlacementRef {
  /** The placement record's id (Sponsorship → Placements). */
  placement_id: string
  /** The sponsor record's id; null for WUWF's own promotion or a placement with no sponsor chosen. */
  sponsor_id: string | null
  zone: ZoneId
  kind: 'sponsor' | 'house'
}

export interface PlacementEvent extends PlacementRef {
  name: PlacementEventName
}

// ── Listening (the site's one player, `components/ListenLive/PlayerProvider.tsx`) ──────────────────────────────────────────────────────────

/** `live` is a channel's stream; `on_demand` is a piece of audio (a story's, an episode's). */
export type ListenSource = 'live' | 'on_demand'

/**
 * What is being listened to: the channel's key (`lib/live/channels.ts`) for live, the track's id (`audio-<id>`) for on demand, and for on-demand
 * audio the story or episode it was started from (`content_id`, `content_kind`; null for a live stream, and for audio started where no story or
 * episode is known, such as a section page's feature).
 */
export interface ListenRef {
  source: ListenSource
  stream_id: string
  content_id: string | null
  content_kind: ContentKind | null
}

/** The listener pressed play and the audio started. One listen runs from the first sound to a pause, a stop, a switch or leaving the site. */
export interface ListenStartedEvent extends ListenRef {
  name: 'listen_started'
}

/** The listen ended. `seconds` is how long it ran, buffering included, whole seconds. */
export interface ListenStoppedEvent extends ListenRef {
  name: 'listen_stopped'
  seconds: number
}

/** On-demand audio passed a quarter of its length (25, 50, 75) or reached the end (100). Once per listen per mark. */
export interface AudioProgressedEvent {
  name: 'audio_progressed'
  audio_id: string
  percent: AudioPercent
  content_id: string | null
  content_kind: ContentKind | null
}
export const AUDIO_PERCENTS = [25, 50, 75, 100] as const
export type AudioPercent = (typeof AUDIO_PERCENTS)[number]

// ── Content ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const CONTENT_KINDS = ['story', 'episode', 'show'] as const
export type ContentKind = (typeof CONTENT_KINDS)[number]
export const CONTENT_FORMATS = ['web', 'audio', 'video', 'live'] as const
export type ContentFormat = (typeof CONTENT_FORMATS)[number]

/** Which piece of content an event is about, as ids. A story's show is its production; its topic is its first category. */
export interface ContentRef {
  content_id: string
  content_kind: ContentKind
  format: ContentFormat | null
  show_id: string | null
  topic_id: string | null
}

export interface ContentViewedEvent extends ContentRef {
  name: 'content_viewed'
}

/** The reader engaged: read (75% of the page and 30 seconds with it in view, `engagement.ts`) or pressed play on its page. Once per view. */
export interface ContentEngagedEvent {
  name: 'content_engaged'
  content_id: string
  content_kind: ContentKind
  engagement_kind: 'read' | 'play'
}

// ── Attention (`attention.ts`, `attention-clock.ts`) ─────────────────────────────────────────────────────────────────────────────────────

/** What attention is credited to: a story, an episode or a show page, or a short video (`clips`), which is none of those. */
export const ATTENTION_KINDS = [...CONTENT_KINDS, 'clip'] as const
export type AttentionKind = (typeof ATTENTION_KINDS)[number]

/**
 * The seconds one piece of content earned in one page view since the last event for it, in the bucket each second fell in (`attention.ts`):
 * sent when the tab is hidden or the page left, and every minute while audio or video plays. Additive: a page view's total for a piece of
 * content is the sum of its events. `max_scroll_pct` is how far down the page the reader has been so far (not additive; take the largest), and
 * is null for content that only played on this page. **The only source of time** for the Analytics screens (never `listen_stopped.seconds`).
 */
export interface ContentAttentionEvent {
  name: 'content_attention'
  content_id: string
  content_kind: AttentionKind
  /** Random per page view, never stored anywhere else: it ties a page view's events together and says nothing about the visitor. */
  view_id: string
  read_seconds: number
  listen_seconds: number
  watch_seconds: number
  max_scroll_pct: number | null
}

// ── Pages (`PageSeen`) ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A page that is not a piece of content, kept apart from stories, episodes, shows and clips so no editorial figure counts it: the home page
 * (`home`, the page record that is the home page), any other page record (`page`: a hub, the giving and sponsor pages, WUWF Listens), a
 * section's, topic's or person's list of stories (`section`, `topic`, `person`, the record's id), a calendar event (`event`) and the lists that
 * have no record (`list`, one of `LIST_PAGES`).
 */
export const PAGE_KINDS = ['home', 'page', 'section', 'topic', 'person', 'event', 'list', 'episodes'] as const
export type PageKind = (typeof PAGE_KINDS)[number]
/**
 * The `list` pages, by a fixed name: every story (`/latest`), search and the community calendar. `/video` is not one: its reading goes to the
 * clip playing there (`ClipVideo`), as on a clip's own page.
 */
export const LIST_PAGES = ['latest', 'search', 'calendar', 'people', 'sports'] as const
export type ListPage = (typeof LIST_PAGES)[number]

/** Which page an event is about: its kind and the record's id (or, for a `list` page, its fixed name). */
export interface PageRef {
  page_kind: PageKind
  page_id: string
}

/** The page was shown (once per page view; never for a draft preview). */
export interface PageViewedEvent extends PageRef {
  name: 'page_viewed'
}

/**
 * The reading seconds a page earned in one page view since its last event, as `content_attention` is for content (`attention.ts`): a page earns
 * reading only (audio and video are credited to what plays). Additive; `max_scroll_pct` is the deepest scroll so far (take the largest).
 */
export interface PageAttentionEvent extends PageRef {
  name: 'page_attention'
  view_id: string
  read_seconds: number
  max_scroll_pct: number
}

// ── Video (a clip's page, `components/Video/ClipVideo`; the decorative autoplay `VideoMedia` is not measured) ─────────────────────────────

/** Which clip is playing: the clip record (`content_id`), its video file (`video_id`) and its series, if it has one. */
export interface VideoRef {
  content_id: string
  video_id: string
  series_id: string | null
}

/** The reader started the clip's video (once per page view of it). */
export interface VideoStartedEvent extends VideoRef {
  name: 'video_started'
}

/** The clip passed a quarter of its length (25, 50, 75) or reached the end (100). Once per page view per mark. */
export interface VideoProgressedEvent extends VideoRef {
  name: 'video_progressed'
  percent: AudioPercent
}

// ── Giving and membership ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** `membership` is the Shared text appeal (story pages, the home page); `support` is a Support section on a page of sections. */
export const APPEAL_KINDS = ['membership', 'support'] as const
export type AppealKind = (typeof APPEAL_KINDS)[number]
export const APPEAL_SURFACES = ['story', 'home', 'section'] as const
export type AppealSurface = (typeof APPEAL_SURFACES)[number]

export interface AppealRef {
  appeal_kind: AppealKind
  surface: AppealSurface
  /** The story the appeal sat on, when the surface is a story; null on every other surface. */
  content_id: string | null
  /** The page the appeal sat on, when it is a page and not a story (`PageSeen` says which); null otherwise. */
  page_kind: PageKind | null
  page_id: string | null
}

/** The appeal was half in view in a visible tab (once per page). */
export interface AppealShownEvent extends AppealRef {
  name: 'membership_appeal_shown'
}

/** A person clicked the appeal's button. */
export interface AppealClickedEvent extends AppealRef {
  name: 'membership_appeal_clicked'
}

/** A person pressed the Give page's button to the donation form, with how often they chose (the frequency's key). The gift itself is not
 * known here: it is made on the donation form, and `gift_completed` will come from a verified server-side source. */
export interface ConversionStartedEvent {
  name: 'conversion_started'
  surface: 'give_page'
  frequency: string | null
}

/** The listening flow's steps (a question set: `components/Listening/QuestionSet`). Only the query's public code and how an answer was given; never
 * the answer, a name or anything a person typed or said. */
export interface ListeningStartedEvent {
  name: 'listening_started'
  listening_query_id: string
}
export const ANSWER_MODES = ['audio', 'text'] as const
export type AnswerMode = (typeof ANSWER_MODES)[number]
export interface ListeningAnsweredEvent {
  name: 'listening_answered'
  listening_query_id: string
  answer_mode: AnswerMode
}
export interface ListeningSubmittedEvent {
  name: 'listening_submitted'
  listening_query_id: string
}

/** An underwriting acknowledgment line was half in view (once per line per page): the agreement and where it was, the story, episode, show
 * or clip (`content_id`, `content_kind`) or else the page (`page_kind`, `page_id`, from `PageSeen`). */
export interface AcknowledgmentShownEvent {
  name: 'acknowledgment_shown'
  agreement_id: string
  content_id: string | null
  content_kind: AttentionKind | null
  page_kind: PageKind | null
  page_id: string | null
}

/** A reader's first sign-in made their account (sent by the browser on the page the link returned them to, so the visitor's choice holds). */
export interface AccountCreatedEvent {
  name: 'account_created'
  method: 'email_link'
}

/** A member took their private feed for a show from their account: copied its address or opened it in a podcast app. */
export interface FeedActivatedEvent {
  name: 'feed_activated'
  show_id: string
  via: 'copy' | 'app'
}

export type MeasurementEvent =
  | ListenStartedEvent
  | ListenStoppedEvent
  | AudioProgressedEvent
  | ContentViewedEvent
  | ContentEngagedEvent
  | ContentAttentionEvent
  | PageViewedEvent
  | PageAttentionEvent
  | VideoStartedEvent
  | VideoProgressedEvent
  | AppealShownEvent
  | AppealClickedEvent
  | ConversionStartedEvent
  | ListeningStartedEvent
  | ListeningAnsweredEvent
  | ListeningSubmittedEvent
  | AcknowledgmentShownEvent
  | AccountCreatedEvent
  | FeedActivatedEvent

export type AnalyticsEvent = PlacementEvent | MeasurementEvent
export type AnalyticsEventName = AnalyticsEvent['name']

// ── The check ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** An id as the database gives it: a number or a short token. Anything longer or with other characters is not an id and is refused. */
const ID = /^[A-Za-z0-9_-]{1,64}$/

/** The longest listen counted: a day. A longer one is a tab left open, and is refused rather than counted. */
export const MAX_LISTEN_SECONDS = 86_400

const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const isNullableId = (v: unknown) => v === null || isId(v)
const isZone = (v: unknown): v is ZoneId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(ZONES, v)
const oneOf =
  (words: readonly unknown[]) =>
  (v: unknown): boolean =>
    words.includes(v)
const nullableOneOf = (words: readonly unknown[]) => (v: unknown) => v === null || words.includes(v)
const isSeconds = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_LISTEN_SECONDS
const isPct = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100
const isNullablePct = (v: unknown) => v === null || isPct(v)

type Check = (v: unknown) => boolean

const PLACEMENT_FIELDS: Record<string, Check> = { placement_id: isId, sponsor_id: isNullableId, zone: isZone, kind: oneOf(['sponsor', 'house']) }
const LISTEN_FIELDS: Record<string, Check> = { source: oneOf(['live', 'on_demand']), stream_id: isId, content_id: isNullableId, content_kind: nullableOneOf(CONTENT_KINDS) }
const APPEAL_FIELDS: Record<string, Check> = {
  appeal_kind: oneOf(APPEAL_KINDS),
  surface: oneOf(APPEAL_SURFACES),
  content_id: isNullableId,
  page_kind: nullableOneOf(PAGE_KINDS),
  page_id: isNullableId,
}
const PAGE_FIELDS: Record<string, Check> = { page_kind: oneOf(PAGE_KINDS), page_id: isId }
const VIDEO_FIELDS: Record<string, Check> = { content_id: isId, video_id: isId, series_id: isNullableId }

/** Every event the site sends, and exactly the fields each may carry. A field not listed is refused, so nothing can ride along. */
const SCHEMAS: Record<AnalyticsEventName, Record<string, Check>> = {
  sponsor_placement_measurable: PLACEMENT_FIELDS,
  sponsor_placement_viewable: PLACEMENT_FIELDS,
  sponsor_placement_clicked: PLACEMENT_FIELDS,
  listen_started: LISTEN_FIELDS,
  listen_stopped: { ...LISTEN_FIELDS, seconds: isSeconds },
  audio_progressed: { audio_id: isId, percent: oneOf(AUDIO_PERCENTS), content_id: isNullableId, content_kind: nullableOneOf(CONTENT_KINDS) },
  content_viewed: {
    content_id: isId,
    content_kind: oneOf(CONTENT_KINDS),
    format: nullableOneOf(CONTENT_FORMATS),
    show_id: isNullableId,
    topic_id: isNullableId,
  },
  content_engaged: { content_id: isId, content_kind: oneOf(CONTENT_KINDS), engagement_kind: oneOf(['read', 'play']) },
  content_attention: {
    content_id: isId,
    content_kind: oneOf(ATTENTION_KINDS),
    view_id: isId,
    read_seconds: isSeconds,
    listen_seconds: isSeconds,
    watch_seconds: isSeconds,
    max_scroll_pct: isNullablePct,
  },
  page_viewed: PAGE_FIELDS,
  page_attention: { ...PAGE_FIELDS, view_id: isId, read_seconds: isSeconds, max_scroll_pct: isPct },
  video_started: VIDEO_FIELDS,
  video_progressed: { ...VIDEO_FIELDS, percent: oneOf(AUDIO_PERCENTS) },
  membership_appeal_shown: APPEAL_FIELDS,
  membership_appeal_clicked: APPEAL_FIELDS,
  conversion_started: { surface: oneOf(['give_page']), frequency: isNullableId },
  listening_started: { listening_query_id: isId },
  listening_answered: { listening_query_id: isId, answer_mode: oneOf(ANSWER_MODES) },
  listening_submitted: { listening_query_id: isId },
  acknowledgment_shown: { agreement_id: isId, content_id: isNullableId, content_kind: nullableOneOf(ATTENTION_KINDS), page_kind: nullableOneOf(PAGE_KINDS), page_id: isNullableId },
  account_created: { method: oneOf(['email_link']) },
  feed_activated: { show_id: isId, via: oneOf(['copy', 'app']) },
}

const isPlacementName = (v: unknown): v is PlacementEventName => (PLACEMENT_EVENT_NAMES as readonly unknown[]).includes(v)

/**
 * The event, if it is one the site sends and well formed, else null. Unknown names, unknown, missing or extra fields, a zone that does not
 * exist and an id that is not an id are all refused, so nothing unexpected (a title, a visitor's words) can ride along. Returns a fresh object
 * holding only the listed fields.
 */
export function parseEvent(value: unknown): AnalyticsEvent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  const name = v.name
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(SCHEMAS, name)) return null
  const fields = SCHEMAS[name as AnalyticsEventName]
  if (Object.keys(v).some((k) => k !== 'name' && !Object.prototype.hasOwnProperty.call(fields, k))) return null
  const out: Record<string, unknown> = { name }
  for (const [key, check] of Object.entries(fields)) {
    if (!(key in v) || !check(v[key])) return null
    out[key] = v[key]
  }
  return out as unknown as AnalyticsEvent
}

/** A placement event only: what the site's own counter accepts from a browser. Every other event is refused there. */
export function parsePlacementEvent(value: unknown): PlacementEvent | null {
  const event = parseEvent(value)
  return event && isPlacementName(event.name) ? (event as PlacementEvent) : null
}

/** Whether an event is one of the sponsor placement events. */
export const isPlacementEvent = (event: AnalyticsEvent): event is PlacementEvent => isPlacementName(event.name)

/** The event for a placement, from its reference. */
export const placementEvent = (name: PlacementEventName, ref: PlacementRef): PlacementEvent => ({ name, placement_id: ref.placement_id, sponsor_id: ref.sponsor_id, zone: ref.zone, kind: ref.kind })
