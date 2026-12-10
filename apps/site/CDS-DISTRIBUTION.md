# Sending WUWF's journalism to NPR's CDS: architectural assessment

**Status: phase 1 is built, and nothing has been written to CDS** (2026-12-10; see "What is built" below). Sending is off in Site settings,
the site has no write key, and the owner has not decided to send. This answers the design brief
"NPR CDS Integration: Architectural Context and Design Brief" (owner, 2026-12-09). The inbound side, which is built, is `ROADMAP.md` →
*Network content*; rules for it are in `CLAUDE.md`. This document is about the outbound side and about the continuity of what Grove sends today.

**The short answer.** WUWF's content reaches NPR.org, the NPR app, NPR One, smart speakers and other stations because Grove writes it into CDS.
The new site writes nothing, so on cutover day WUWF would leave those surfaces without anyone deciding it should. NPR supports an independent CMS
writing to CDS (a key with write access, a document prefix, stage and production), and the site already has most of the machinery an outbound
publisher needs. **Recommendation:** treat outbound publishing for new stories as a launch requirement, sent through a background job with a
reconciliation sweep, never inside the save. Decide how to handle the existing archive in CDS only after the read-only audit below and NPR's
answers. The archive is the part with real risk.

## How to read this document

Each claim carries one of these labels:

| Label | Meaning |
|---|---|
| **[NPR docs]** | NPR's CDS documentation, `npr.github.io/content-distribution-service`, read 2026-12-10: Getting started, Adding content to NPR Apps, Local Headlines on NPR.org, the FAQ, Attributions and copyright, restricted content, Migrating from Story API, Notifications, Collections, the document endpoints, and the `publishable`, `audio`, `highlight` and `network-aggregation` profile pages |
| **[NPR schema]** | NPR's own JSON Schema for a CDS profile, as CDS serves it from its public `GET /v1/profiles/{name}` endpoint (a vendored copy, verified 2026-09-12, in the community repository `tmoody1973/npr-cds-openapi`) |
| **[NPR stated]** | Written by NPR to WUWF: Member Partnership's email of 2026-10-21 (case 03169050, answering the 2026-10-16 questions), or NPR's member terms (in the station's Drive) |
| **[Reference]** | The Open Public Media NPR CDS WordPress plugin (`OpenPublicMedia/npr-cds-wordpress`, read 2026-12-10), or the HYFIN team's CDS tools from Radio Milwaukee, a Grove station. Evidence of how others do it, not a requirement |
| **[Observed]** | Seen in WUWF's own data or in this repository |
| **[Inference]** | Reasoned from the above, not confirmed |
| **[Recommendation]** | A proposal for the owner to accept or change |
| **[Unresolved]** | Open. It needs the audit, NPR or the owner |

**Not yet seen: a real WUWF document.** No CDS document has been fetched, because the site has no key and the audit has not run (section 9).
Everything about how Grove shapes WUWF's documents is therefore inference until the audit runs. NPR's prose docs were first read for this on
2026-12-10, after the first draft. They confirmed the write rules, answered the NPR app questions and corrected one earlier belief: stations
*can* get change notifications (below).

## What is built (2026-12-10)

Phase 1 of the plan (section 11), on branch `claude/optimistic-brown-un049l`. **Nothing reaches CDS** until three things are true: Site
settings → "Sharing with public radio" says **Send to NPR**, the server has `NPR_CDS_WRITE_TOKEN` and `NPR_CDS_WRITE_BASE`, and the service ID
and prefix are filled in. With the setting on **Trial run**, every document is built, checked against NPR's schemas and recorded, and nothing
is sent.

| Piece | Where |
|---|---|
| The job runner: drains Payload's `default` queue (scheduled publishing, which never fired before) and `cds` every five minutes | `app/api/jobs/run`, `vercel.json` |
| The converter: story → CDS document, body from the Lexical tree, link-backs for what cannot travel | `lib/network/outbound/document.ts`, `body.ts`, `shape.ts` |
| NPR's schemas, vendored, and a validator (Ajv) the tests and the trial run use | `lib/network/outbound/schemas/` (refresh: `node scripts/cds/fetch-schemas.mjs`), `validate.ts` |
| Who goes out, the defaults, NPR's documented minimums | `lib/network/outbound/eligibility.ts` |
| One story kept in step (off / trial run / send; skip unchanged; 4xx recorded; 5xx retried) | `lib/network/outbound/sync.ts`, `jobs/cdsSync.ts` |
| The write client (its own key and address, no default address) | `lib/network/outbound/writer.ts` |
| Story fields: "Share with public radio" group, "Last changed for readers" | `fields/distribution.ts`, `hooks/distribution.ts` |
| What was sent, per story, in its own collection (so the job never saves a story over an editor's draft) | `collections/Network/CdsDeliveries.ts` (Stories → NPR network deliveries; a join on each story) |
| "May other stations republish this?" on pictures and audio; NPR's wide (1200 × 675) and square (1080) crops | `fields/republishRights.ts`, `lib/network/outbound/rights.ts`, `collections/Media.ts` |
| Site settings: sending mode, WUWF's service ID, the document prefix | `globals/SiteSettings.ts` (`cds`) |
| The inbound poll skips WUWF's own documents (our service, our prefix, Grove's `g-<service>-`, a highlight of ours) | `lib/network/cds.ts` (`isOwnDocument`) |
| The editor's checklist beside the switch: shared or not and why, NPR's conditions for Local Headlines and the listening mix, what travels as a link back, the last delivery | `components/admin/NprChecklist`, `collections/Posts/nprChecklistEndpoint.ts`, `lib/network/outbound/checklist.ts` |
| The daily sweep: re-queues any story whose document is out of step (a changed picture, a bulk save, a failed job), takes down a deleted story's document, and, when sending, re-sends a document CDS no longer holds | `app/api/cds/sweep` (08:40 UTC), `lib/network/outbound/sweep.ts`, `payloadSweepStore` |
| Migration: `20261119_031424_cds_outbound_columns` (the DDL, sorted early, `IF NOT EXISTS`) and `20261210_170246_cds_outbound` (the snapshot) | `src/migrations` |

**A story migrated from Grove is not sent** (`legacy.groveId` set and no `cds.legacyId`): its copy in the network is the document Grove
wrote, and sending it under `wuwf-<id>` would put it there twice. It goes out only under its Grove-era ID, once NPR allows the site to take
that document over and the audit has recorded the ID (section 7; phase 4, not built: recording `cds.legacyId` alone sends nothing).

**Also built (2026-12-10, after the first pass):**
- **An audio file's length is read on upload** (MP3 and MP4; `lib/audio/duration.ts`, `hooks/audioDuration.ts`). A length the editor types is kept.
- **Older pictures can be given NPR's crops** with `scripts/cds/backfill-crops.ts` (staging; dry run by default). It saves each original
  back under its own name, so no address changes. **Not yet run on staging.**
- **A network source can follow a collection by its document id** (a station's or a statewide one, such as `wusf-florida-news`), not only by
  NPR's number (`isCollectionId`; migration `20261210_182613_cds_collection_ids`).

**Not built yet:** the Grove-era ID mapping (needs the audit). Phase 2 (stage) needs the write key.

**Owner decisions (2026-12-10):**
1. **Outbound is part of launch.** Phase 2 (stage) follows once the site has its write key.
2. **Sharing is on by default** for an original WUWF story, as in section 4.
3. **A picture with an unknown credit shares.** Only a wire or photo agency's credit starts at No; everything else, an empty credit
   included, starts at Yes (`rightsFromCredit`). An editor who answers No or Not known sends the picture restricted.
4. **Option 1 for the archive** (section 7): Grove's documents are left as they are and new stories get `wuwf-` IDs. A migrated story is
   not sent again.

## 1. What we know

### What NPR says a station can and must do

- **A custom CMS may write to CDS.** [NPR stated] To get a key, a station gives the CMS it will use, a contact email for its digital team, and a document
  prefix such as `wuwf`. The request has to comply with the Member Terms. It takes about a week, and one key covers stage and production. "From your
  CMS you can publish primarily news story content types and audio to CDS and to NPR platforms."
  **Read keys and write keys are separate.** The Portal's key was issued read-only on request ("do you want to read only? … If you want to write with
  it, we'll need a document prefix"). NPR also issues a separate key for each platform. **The site needs its own key, with write access.**
- **Podcasts do not go through the CMS.** [NPR stated] "Podcast episodes are registered on NPR platforms (and sent to CDS) via Network Junction in
  the form of an RSS feed." The site's feeds (`/podcast/<slug>/rss.xml`) are what would be registered there.
- **Verification tool.** [NPR stated] Concierge, in the NPR Studio app, shows what a station is sending to CDS. NPR can look at the stage
  environment on the station's behalf.
- **No bulk archive export.** [NPR stated] This confirms the importer approach (`scripts/grove/IMPORT.md`).
- **Station content is distributed by default.** [NPR stated] Member Digital Content "will, unless otherwise instructed by Member, be made
  available on one or more NPR-branded digital applications". NPR's terms list these destinations:
  - NPR.org (stories, podcasts, newscasts)
  - the NPR app
  - NPR One (local audio features and story segments)
  - CDS itself
  - social, cars and voice devices

  This is why outbound matters. *Terms and Conditions for Distribution of Member Station Streams and Member Digital Content by NPR*, July 2024.
- **Republishing by others requires attribution and a canonical address.** [NPR stated] Grove Terms §8(a)(xii): "Such attribution must include a
  canonical URL in the NPR-Provided Content's metadata linking to the original version." Our documents must carry a canonical `webPages` link to
  wuwf.org.

### What CDS requires of a document [NPR schema]

- **`document`** requires `id` and `profiles`. It also defines:
  - `authorizedOrgServiceIds`: "If a client's authorized services list contains any services that are also in this list, then the client will be
    permitted to modify or delete this doc".
  - `isRestrictedToAuthorizedOrgServiceIds`: restricts distribution to those services.
  - `meta`: read-only, and "if present, it should be returned as-is on update".
- **`publishable`** requires `title`, `owners` and `brandings`. It also defines:
  - `teaser`, `shortTeaser`, `collections`, `bylines`, `corrections`, `assets`, `webPages`
  - `publishDateTime` and `editorialLastModifiedDateTime`
  - `recommendUntilDateTime`: "should no longer be recommended to end users. This does not, however, invalidate the content"
  - `archivedDateTime`, `relatedItems`, `profileExclusions`
- **`story`** adds `editorialMajorUpdateDateTime`. **`renderable`** requires `webPages`. **`buildout`** means "a non-empty layout".
- **`listenable` / `has-audio`** require `audio`. An **`audio`** asset requires `enclosures`, `isAvailable`, `isDownloadable`, `isEmbeddable` and
  `isStreamable`. It may carry `duration` (seconds), `streamExpirationDateTime`, `transcriptLink` and `transcriptWebPageLink`.
- **`image`** requires `enclosures`. It may carry `producer`, `provider`, `providerLink`, `caption` and `altText`. **`byline`** requires `name`.
  **`text`** requires `text`. **`html-block`** requires `html`.
- **`correction`** requires `text` and `dateTime`. A document with corrections implements **`has-corrections`**.
- **`highlight`** is "a curated highlight of a station-owned content document, enabling network-level curation alongside the original". Its ID ends
  in `-highlight`, it links back to the original as `equivalent`, and its canonical web page is the station's URL. **[NPR docs]** Highlights "are
  created by NPR or other network curators (owner `s1`) without station participation". A station does nothing to be highlighted except publish
  good, complete documents, and never writes one.
- **`network-aggregation`**, **`aggregation`** (ordered `items`) and **`collection`** are the shapes for shared feeds and groupings.
- **Writes.** [Reference: the OpenAPI description] `PUT /v1/documents/{id}` creates or **replaces the whole document**. "The ID in the path must
  start with the client's assigned document prefix, or the existing document's `authorizedOrgServiceIds` must include one of the client's
  services. The body must validate against every profile it lists." `DELETE` follows the same rules and returns 204. The profile schemas are
  public, so a document can be validated before it is sent. The spec's authors also found that queries without `sort` came back oldest first;
  our poll already passes `sort` (`lib/network/poll.ts:47`).

### What NPR's documentation adds [NPR docs]

**Writing.**
- A new client can modify and delete **only documents it created**. "By default, clients have an empty set of authorized Organization Service
  IDs … In order to add an ID to your client's list, email Member Partnership!" So editing a Grove-written document needs two things: NPR adds
  WUWF's service to our client, and the Grove document lists WUWF's service in its own `authorizedOrgServiceIds` (section 7).
- Document IDs start with our prefix and contain **only lowercase letters, digits and dashes**.
- **Every date is RFC3339 in UTC** ("in order for our analytics services and other services that use date queries to pick up your content"). The
  site stores UTC already; the serializer must write `Z`, never a local offset.
- **Keys.** The FAQ says Member Partnership issues **two keys, one for stage and one for production**, in about a business week, with no expiry.
  NPR's email of 2026-10-21 said one key covers both. [Unresolved] Ask which applies (question 1).
- **Stage** is `stage-content.api.npr.org`, and a stage document's `owners` and `brandings` must use `stage-organization.api.npr.org`. Stage is
  refreshed from production every Sunday and holds NPR's test data: it is not isolated, so our stage documents are visible to other stage users.
  The serializer takes both hosts from configuration, never a constant.
- **Media is not re-hosted.** "We will take your URLs … There is not any redirecting, uploading or re-hosting of your content. Exceptions would be
  if … you use an NPR hosted URL for an asset OR you upload your content to NPR's CDNs." This confirms what Grove does (below) and that the new
  site points CDS at its own files.
- **Restricted content** (`isRestrictedToAuthorizedOrgServiceIds: true`, on a document or an asset) must not be displayed or syndicated by
  others; absent or false, it may be republished. This is the mechanism for third-party pictures (section 4).
- **Credit** comes from `brandings`, read as the Organization V4 `displayName`. There is no attribution text field.
- **A legacy NPR org ID maps to a service ID** at `https://organization.api.npr.org/v4/legacy/organizations/{orgId}`, which settles WUWF's
  service ID without waiting for NPR (if we know WUWF's old Story API org ID).

**The NPR app's listening mix** (tutorial "Adding content to NPR Apps").
- The collection **319418027 "MPX Local Stories"** is "the key thing that inserts this into the curation flow for local stories in the NPR App
  Mix". The table of aggregations lists **500549367 "NPR One Prioritized Local Stories"** beside it.
- **Only stories with audio play.** The document needs an audio asset, the `has-audio` and `listenable` profiles, and the `primary` rel on the
  audio to play. Each enclosure needs a MIME `type`, one of `audio/aac`, `audio/mpegurl`, `application/vnd.apple.mpegurl`, `audio/mp3`,
  `audio/mp4`, `audio/mpeg`.
- **Under a week old.** "The NPR One mix only plays local stories that are less than a week old", and stops earlier at `recommendUntilDateTime`.
  The plugin's seven-day default matches.
- **`isStreamable` is false** for an ordinary audio file. True is only for a live station stream or a live show; the app shows an "On Air" icon
  for anything streamable. HLS of a recorded file is still not streamable.

**Local Headlines on NPR.org and in the NPR app** (tutorial "Local Headlines on NPR.org"). This is a second, text-and-picture placement that
links readers to the station's site, so it suits WUWF's text stories too. A story appears only if:
- it is in collection **319418027** (the same one as the mix);
- now is before `recommendUntilDateTime` **and less than 72 hours after `publishDateTime`**;
- it has a title and a teaser, **a teaser of 170 characters or less** advised;
- its primary image (rel `primary` in `images`) has **separate enclosures for a wide crop (`image-wide`, shown at most 470 × 263 on NPR.org)
  and a square crop (`image-square`, 600 to 1080 px square, for the app)**;
- **its word count is at least 200**.

**Notifications.** CDS sends webhooks on every create, update and delete, and **"stations that would like to be subscribed to CDS notifications,
email Member Partnership"**, giving a webhook address; the webhook confirms the subscription and CDS retries failed deliveries for an hour.
This corrects the inbound design's belief that webhooks are NPR-internal (`ROADMAP.md`, *Network content*). It matters to outbound only as a
check (our own writes would echo back); to inbound it offers a faster path than the 15-minute poll. Not needed for launch.

**Transcripts** are their own documents, linked from an audio asset by `transcriptLink` and `transcriptWebPageLink`. Once the Portal's
transcription exists, an episode's transcript could travel with it (phase 5).

### What an independent CMS sends: the WordPress plugin [Reference]

- **ID** is `<prefix>-<post id>`. Images and audio get `<prefix>-<attachment id>`; bylines and paragraphs get `<doc id>-<n>`.
- **`owners` and `brandings`** are `https://organization.api.npr.org/v4/services/<org id>`. **`authorizedOrgServiceIds`** is the station's own
  services, which is what lets the station edit the document later.
- **`webPages`** is one link with rel `canonical` (the permalink).
- **`profiles`** are `story` (type), plus `publishable`, `document`, `renderable` and `buildout`. It adds `has-images`, and `has-audio` with
  `listenable`, when those are present.
- **Body.** It splits the HTML into paragraphs. Each paragraph becomes a `text` asset, or an `html-block` when it starts with `<figure>` or
  `<div>`, and the `layout` lists them in order. Galleries are dropped ("NPR is still trying to figure out how to handle galleries"), and embeds
  are turned into links.
- **Images** carry the credit as `producer` and the agency as `provider`. Enclosures have rels `primary`, `image-wide`, `image-square` and
  `image-standard`, and the story-level image link carries `promo-image-*` rels.
- **Audio** has `isAvailable` and `isDownloadable` set true, `isEmbeddable` and `isStreamable` false, and a `duration`. The first audio file gets
  rels `headline` and `primary`, and the enclosure is the station's own file URL.
- **NPR One.** Opting a story into NPR One adds collection `/v1/documents/319418027`; "featured in NPR One" adds `500549367`. Both default
  **off**. `recommendUntilDateTime` defaults to **publish time plus seven days** and can be overridden per post.
- **"Network aggregations"** are shared collections a story can be filed into. The list is read from a file Houston Public Media hosts
  (`cdn.houstonpublicmedia.org/npr-cds/cds-aggregations.json`). [Unresolved] We don't know whether NPR endorses this list or a Florida aggregation
  exists.
- **Triggers.** It sends on publish or update of an opted-in post, with a "Send to NPR CDS" box per post that defaults off. Trashing a post deletes
  the document. Stories pulled from CDS are never pushed. Errors are stored on the post and shown to the editor.
- **What it gets wrong, for our purposes:**
  - It sends inline, inside the save request, so a CDS outage slows publishing and failures are only noticed by whoever looks at the post.
  - Unpublishing (as opposed to trashing) does not delete the document.

### What Grove does today

[Observed] WUWF's audio and images are served from NPR-controlled hosts: `cpa.ds.npr.org/wuwf/…` (1,317 uses in the census) and
`npr.brightspotcdn.com` (3,285). So Grove already puts WUWF's media into NPR's infrastructure.

[Observed] Grove's own content IDs are Brightspot UUIDs (`00000170-20c2-d6af-af72-6bc79d37020d`), kept in `posts.legacy.groveId`.

[Reference: the HYFIN tools' test fixtures, for the Grove station `s921`]
- Grove's CDS documents are named `g-s921-15973`: **`g-`, the station's service ID, then an integer**.
- Grove also publishes the station's own **series, categories, topics and tags as CDS collection documents** (`g-s921-13049` "Ladies First", a
  series), and stories link to them in `collections` with rels `series`, `category`, `topic` and `tag`.
- The tools tell a producer that "drafts and scheduled posts never reach CDS" and to wait about five minutes after publishing.

[NPR docs] NPR's own highlight example is `g-s1-g-s252-100-highlight`: the highlight of a station document `g-s252-100`. That corroborates the
pattern from NPR's side, for a second station.

[Inference]
- Grove writes every published story automatically, a few minutes after publishing, under a `g-s<WUWF service id>-<n>` ID. The integer is not
  the Brightspot UUID, so we can't derive a story's CDS ID from what we hold. We have to match it, by canonical address, from a CDS query.
- The documents are not under a `wuwf` prefix, so a new client with prefix `wuwf` can edit them only if Grove listed WUWF's service in their
  `authorizedOrgServiceIds` **and** NPR adds that service to our client [NPR docs]. NPR's Story API migration page describes exactly this for
  documents that came from the Story API, which suggests NPR expects it to be asked.

[Unresolved] Everything in the brief's section 5 list:
- whether every local article goes to CDS automatically
- whether it depends on type or settings
- whether Grove assigns NPR app collections (319418027, 500549367)
- whether text-only stories are treated differently
- whether announcements are excluded
- whether corrections and withdrawals propagate
- what controls WUWF staff use today

The census reads Grove's public JSON renderer, which does not show CMS-side distribution settings. Nobody has looked at Grove's editor for
distribution controls; the owner can check one story's editing screen in minutes.

## 2. The site today

**Inbound (built, 2026-11-18).** `src/lib/network`:
- It parses responses, filters restricted items, and polls by owner or collection.
- `cds-client.ts` is **GET only**, enforces an https base, times out after 20 s, and puts only the status in errors, never the token or body.
- `network-sources` and `network-items` hold what the poll finds.
- `posts.source` (`wuwf` | `npr` | `wire`) and `posts.original.{url,credit,cdsId}` record provenance.
- The poll runs from Vercel Cron every 15 minutes (`/api/network/poll`, guarded by `CRON_SECRET`). It does nothing until `NPR_CDS_TOKEN` is set,
  and it is set nowhere yet.
- The CDS body converter and publishing a network story are not built.

**What outbound can reuse:**

| Need | Already there | Gap |
|---|---|---|
| Which stories are WUWF's | `posts.source === 'wuwf'`; the embeddings eligibility test (`lib/embeddings/text.ts` `skipReason`: published, WUWF, has text) | No opt-in or opt-out, and no way to mark an announcement or appeal (posts have no type) |
| Background work | Payload jobs with one task (`jobs/analyticsRollup.ts`: queue, retries, schemas), queued and run from a cron route (`app/api/analytics/rollup/route.ts`); `access.run` accepts `CRON_SECRET` | **No runner drains the queue on a schedule.** The same gap means **scheduled publishing (`schedulePublish`) does not fire in a deployment**, which matters for launch whether or not CDS is built |
| "Never fail the save; catch up later" | `hooks/embedStory.ts` (bounded, logged by id only) plus `scripts/embeddings/backfill.ts` | The equivalent sweep for CDS |
| HTTP to CDS | `cds-client.ts` (base, token, timeout, redaction) | `PUT`, `DELETE`, and `GET` by id |
| CDS vocabulary | `OWNER_HREF_BASE`, `ownerHrefForService`, `isServiceId`, RFC 3339 helpers, the restricted-flag rules (`poll.ts`, `cds.ts`) | **WUWF's own service ID and document prefix are not configured anywhere** |
| Canonical address | `path`, unique; a change leaves a redirect (`hooks/pathHooks.ts`); absolute = `siteUrl()` + `path` | `siteUrl()` falls back to `VERCEL_PROJECT_PRODUCTION_URL` without `https://` when `NEXT_PUBLIC_SERVER_URL` is unset. The canonical sent to NPR must be the real `https://www.wuwf.org` address |
| Editorial modified date | `updatedAt` (any save); `legacy.modifiedAt` (Grove's) | No editorial-only timestamp. Sending `updatedAt` would tell the network a story changed when only a placement flag did |
| Body | Lexical with body blocks (`blocks/body.ts`); `lexicalPlainText()`; React converters | **No Lexical → HTML serializer** |
| Images | `media` sizes 300–1920 plus `square` and `og`; `alt`, `credit`, `source` | Rights are free text. Nothing says "may not be redistributed" |
| Audio | `audio` collection (`mimeType`, `filesize`, `url`); `featuredAudio` on posts; members-only gating | `durationSeconds` is manual and optional. File URLs are relative and go through Payload's file route |
| Corrections | Correction block; the JSON-LD already reads corrections (`lib/seo/meta.ts`) | Mapping to CDS `corrections` |
| Admin | `requirePermission`; custom panels (`StoryEmbeddingsPanel`); `lib/admin-nav.ts` registration rule | A per-story distribution panel and a failures list |
| Monitoring | `payload.logger`; counts-only responses | No error reporting (`ARCHITECTURE.md`). Status fields will be the alerting |

**Circularity today.** [Observed]
- The inbound poll has **no rule excluding WUWF's own documents**. A source found by a collection that also holds WUWF stories, such as a
  statewide aggregation or NPR's local-stories collection, would bring our own stories back into the queue as "network" items.
- `SourceFinder.collectionId` is a **number**, so the poll cannot follow a station- or Grove-made collection, whose ID is a string
  (`g-s921-13049`).

Both need changing before a Florida collaboration feed can be a source.

## 3. Approaches

| | How | For | Against |
|---|---|---|---|
| **A. Send inside the save** (the WordPress plugin's way) | `afterChange` does the `PUT` | Simplest; the editor sees the result at once | A CDS outage or slow response holds up publishing; a failure is visible only on that story; it breaks the site's rule that an external service never blocks a save |
| **B. Queue, send in the background, reconcile** **[Recommendation]** | `afterChange` / `afterDelete` decide whether anything is owed and queue a Payload job keyed by story; a cron route drains the queue; a daily sweep compares what should be in CDS with what we last sent | Publishing never waits on NPR; retries are free; one place to see failures; the same runner fixes scheduled publishing; matches the embeddings pattern | More moving parts; a minute or two between publish and CDS (Grove is reported to take about five) |
| C. A separate service, or the Portal | Another app reads the site and writes CDS | Keeps the site small | Rejected. The Portal must not know the site's CMS (root `CLAUDE.md`), and apps do not share code or databases. It would also need its own copy of the content model |
| D. NPR pulls from us | A feed NPR ingests | Nothing to run | Exists only for podcasts (Network Junction). Stories must be written |

**B in more detail.**
- Every send is a full `PUT` of the document as it should be now, so sending twice is harmless.
- Each job carries only the story ID; the payload is built when the job runs, from the latest published version, never from a draft.
- A hash of the serialized document is stored, so a save that changes nothing that is sent makes no request.
- Error handling:
  - **401/403:** a configuration fault. Stop the queue and flag it in Site settings.
  - **400 (validation):** don't retry. Record CDS's message (without the token) on the story for an editor.
  - **5xx or timeout:** retry with backoff, then leave it for the sweep.

## 4. Changes to the content model and the editor

**[Recommendation] One group on Stories, "Distribution", in newsroom language.** It is shown only for `source: wuwf`.

| Editor sees | Default | CDS effect |
|---|---|---|
| **Share with public radio** ("Other stations and NPR can find and republish this story") | **On** for an original story; **off** for a partner (`publishingIdentity.kind: partner`), members-only or live story | Document written to CDS. Off, or switched off later: document deleted |
| **Offer to the NPR app and NPR.org** ("Local headlines, and the listening mix when there is audio") | On for an original story that meets NPR's conditions (below); off otherwise | Collection `319418027` |
| **Feature in the NPR app** | Off; publishers only | Collection `500549367` |
| **Recommend until** | Publish time plus 7 days (shown, editable) | `recommendUntilDateTime` |
| **Statewide and partner feeds** | None | Aggregation collections, once the Florida question is answered |

**NPR's conditions, shown as a checklist beside the switch** [NPR docs; Recommendation]. The editor sees which are met; none blocks saving
or sharing, they only decide whether NPR will show the story:
- a teaser (the dek) of 170 characters or less;
- a lead picture large enough for a 1080 px square crop and a 16:9 wide crop (the editor can check the crops);
- a body of at least 200 words;
- for the listening mix: a playable audio file in an accepted format (MP3, AAC/MP4 or HLS) with a duration.
The 72-hour and seven-day windows need no field: they run from `publishDateTime`. A story updated after 72 hours does not return to Local
Headlines, so a late "Offer" is pointless and the switch says so.

**Rules enforced in code, not left to settings:**
- Only `source: wuwf` stories ever go out. Never NPR, wire, or any post with `original.cdsId`.
- Members-only stories and members-only audio never go out.
- Nothing is sent while the story is a draft.
- Turning a story members-only, unpublishing it or deleting it removes the document.

**System fields** (read-only, written only by the job):
- `cds.id`: the document ID we write.
- `cds.legacyId`: the Grove-era document, if one exists.
- `cds.status`: `not-eligible` | `pending` | `sent` | `failed` | `removed`.
- `cds.lastSentAt`, `cds.lastSentHash`, `cds.lastError`.

**An editorial "last changed" timestamp.** `editorialModifiedAt` is set in `beforeChange` only when a field a reader sees changes (title, dek,
body, lead media, audio, bylines). It feeds `editorialLastModifiedDateTime` and, later, the site's own "Updated" line. A correction block's date
can feed `editorialMajorUpdateDateTime`.

**Rights on media.** [Recommendation]
- Add a field to `media` and `audio`: **"May other stations republish this?"** Yes / No / Unknown.
- Default to **No** when the credit or source names a wire or photo agency (AP, Getty, Reuters, and the like, by a maintained list), and to
  **Yes** for everything else, an unknown or empty credit included (owner, 2026-12-10; the first draft left those Unknown).
- A No or Unknown image is sent as a **restricted asset** (`isRestrictedToAuthorizedOrgServiceIds: true`, our service only). The story still goes
  out, and other stations don't receive the picture. This is the same rule the inbound side honours.
- The archive already holds AP and Getty photos inside WUWF stories. Grove Terms §8(a)(xiii) limits how those may be used.
- [Unresolved] Whether NPR prefers that or simply leaving such images out.

**Eligibility is inferred, editors can override.** Posts have no "announcement" type.
- Use the signals that exist: section, `publishingIdentity.kind`, `format`, `production` with `episodeType` (trailers), `fieldNoteKind`.
- **[Recommendation]** Add an "Appeal or announcement" choice to Stories rather than guessing from sections. A fundraising post in News would
  otherwise go out.
- Pages, events, clips and giving pages are not stories and never go out.

## 5. From a WUWF story to a CDS document

[Recommendation] Field mapping. Every row must be validated against NPR's schemas with real documents:

| CDS | From |
|---|---|
| `id` | `wuwf-<post id>` for a story first published on the new site; the Grove-era ID for a migrated one, if NPR allows it (section 7) |
| `profiles` | `story`, `publishable`, `document`, `renderable`, `buildout`; plus `has-images`, `has-audio`/`listenable` and `has-corrections` when present |
| `title`, `teaser` | `title`; `dek`, else `meta.description` |
| `owners`, `brandings`, `authorizedOrgServiceIds` | WUWF's Organization V4 service (a Site setting, publisher-only), unknown today. The same service in all three |
| `webPages` | `[{ href: 'https://www.wuwf.org' + path, rels: ['canonical'] }]` |
| `publishDateTime`, `editorialLastModifiedDateTime` | `publishedAt`; `editorialModifiedAt`, both written in UTC with `Z` [NPR docs] |
| `bylines` | One `byline` asset per contributor (`name`); none means "WUWF Staff", as the importer does |
| `layout` + `assets` | The body (below) |
| `images` | Lead picture (`leadPicture()`), rel `primary`, with **separate enclosures** per crop: `image-wide` (16:9, at least 940 × 526 so it is sharp at NPR.org's 470 × 263), `image-square` (1080 × 1080; NPR asks 600 to 1080) and `image-standard`; `producer` = credit, `provider` = source, `altText`, caption. The `media` collection has no 16:9 or 1080 square size today: add them |
| `audio` | `featuredAudio`: `enclosures` = absolute public file URL with `type` from NPR's list (`audio/mpeg` for MP3); `duration` (needs a real value, so extract it on upload); `isAvailable` and `isDownloadable` true; `isStreamable` **false** [NPR docs: true only for live audio]; `isEmbeddable` false; rels `headline`, `primary` |
| `collections` | The NPR app collections above; later, aggregations and WUWF's own section or series collections, as Grove does |
| `recommendUntilDateTime` | The editor's field |
| `corrections` | One `correction` asset per Correction block (`text`, `dateTime`) |

**The body: portable first, richer on wuwf.org.** [Recommendation] Serialize Lexical to a list of CDS assets, block by block. Anything that can't
travel degrades to a sentence and a link back to the canonical page, so the network never limits what the site can do.

| On wuwf.org | In CDS |
|---|---|
| Paragraph, heading, list, quote (with links, bold, italic) | `text` asset, sanitized inline HTML (`lib/sanitize.ts` rules) |
| Media block (picture) | `image` asset in `layout` (restricted when rights say so) |
| Gallery | Its first picture, plus "See all N photos at wuwf.org" (the plugin drops galleries) |
| Pull quote | `text` (blockquote), or the `pull-quote` profile once verified |
| Audio player, video player | Audio as an `audio` asset; video as a link (YouTube via the `youtube-video` profile only once verified) |
| Embed, data visualization, widget | "Interactive: see it at wuwf.org" with the link. No third-party script goes into another station's page |
| Preserved HTML (migrated) | `html-block`, sanitized |
| Correction | `corrections`, not `layout` |
| Listening ask, banner, link line | Left out (station-specific asks) |

This needs a **Lexical → HTML serializer** for inline formatting, which the site lacks (rendering is React). Keep it pure, in
`src/lib/network/outbound/`, next to the inbound parser and sharing its types. The output is checked in tests against NPR's published profile
schemas (Ajv, with a copy of the schemas refreshed by script), so a schema change shows up in CI and not as a 400 in production.

**Audio and images are referenced, not uploaded.** [NPR schema] Enclosures are links. CDS has no upload endpoint.
- **[Inference]** Grove put WUWF's files on NPR's hosts because Grove is NPR's. A new CMS points CDS at its own files, as the plugin does.
- So the public file URLs must be absolute, stable and fast: a moved file or a changed storage route breaks every station that republished
  the story.
- [NPR docs] The accepted audio types are listed (section 1). [Unresolved] Whether NPR One wants a particular bitrate or loudness; Grove's
  `cpa.ds.npr.org` copies may have been transcoded.

## 6. The lifecycle

| Event on the site | What is owed to CDS |
|---|---|
| First publish of an eligible story | `PUT` |
| Scheduled publish | `PUT` when it goes live. **Needs the job runner** (section 2) |
| Editorial change (`editorialModifiedAt` moves) | `PUT` (skipped if the hash is unchanged) |
| Non-editorial save (placements, internal notes) | Nothing |
| Lead picture or audio replaced; a `media` or `audio` record's credit, rights or file changed | `PUT` every eligible story that uses it (a `media`/`audio` `afterChange` queues them) |
| Address changed | `PUT` (new canonical); the redirect keeps the old one working |
| Switched off "Share", made members-only, unpublished, deleted | `DELETE` (if absent, nothing; record `removed`) |
| Correction added | `PUT` with `corrections` and `editorialMajorUpdateDateTime` |
| Daily sweep | For every eligible story, compare the expected hash with `cds.lastSentHash`; queue the differences. `GET ids=` our own documents to find ones deleted or missing on NPR's side |

**What deletion does not do.** [Inference] Deleting our document does not remove copies other stations have already republished. Those
stations find out only when their own poll re-checks, as ours does inbound. A retraction therefore needs an editorial step as well: tell
partners who are known to have used the story. **[Recommendation]** Add a line to the corrections policy.

## 7. The archive and cutover

**Document identity.** Three options:

1. **Leave Grove's documents as they are and give new stories `wuwf-` IDs.** No duplicates and nothing deleted. The old documents keep pointing at
   old wuwf.org addresses, which our redirects keep working, and at NPR-hosted media.
2. **Take over Grove's documents** and update them in place (new canonical address, media hosted by us). Possible only if their
   `authorizedOrgServiceIds` include WUWF's service [NPR schema], and only with NPR's agreement.
3. **Re-send the archive under `wuwf-` IDs and delete Grove's.** Rejected. It duplicates every story across the network for anyone who already
   holds the old IDs, and gains nothing.

**[Recommendation]** Use option 1 for launch. Use option 2 only where a reason forces it (for example if NPR-hosted media will disappear) and NPR
confirms it is allowed. Store each migrated story's Grove-era document ID in `cds.legacyId`, found by the audit, so the site knows the link.
Edits to a migrated story after launch then follow NPR's answer: either update that document, or leave the old one and, if the story is
substantially new, publish a fresh one.

**Media the old documents depend on.** [Observed]
- 1,317 file references on `cpa.ds.npr.org` and 3,285 on `npr.brightspotcdn.com`. The importer copies them to our storage (built; full download
  not yet run).
- [Unresolved] Whether NPR keeps those files after WUWF leaves Grove. If not, every Grove-era document's images and audio break, and option 2
  becomes necessary, not optional.

**Canonical addresses.** Grove-era documents point at today's wuwf.org addresses.
- Stories keep their exact addresses in the migration.
- Shows and episodes move to `/shows/…` with permanent redirects (`scripts/shows/consolidate.ts`).
- **Those redirects must stay forever.** They are now references other organizations hold, not only search engines.

**Cutover.** Only one system may write WUWF's stories at a time.
- Until launch, Grove writes.
- From launch, the site writes new stories, and Grove publishing stops (Grove's editors are retired that day).
- Stories published in Grove between the archive import and launch need the importer's delta run, and come with their Grove-era IDs.

**Podcasts.** The Network Junction registrations have to move to the site's feed addresses, which are the same URLs, so possibly nothing changes.
[Unresolved] Whether Grove manages those registrations today.

## 8. Seeing that it works

[Recommendation]
- **On each story**, a "Distribution" panel (`components/admin`, like `StoryEmbeddingsPanel`) showing:
  - whether it is eligible and why not
  - whether it is in CDS, with the document ID and a "View in CDS" link
  - when it was last sent and whether the latest change has gone out
  - whether it meets NPR's documented conditions (section 1: teaser of 170 characters or less, wide and square crops, 200 words, and for the mix audio of an accepted type)
  - the last error in plain words
- **One list for the newsroom:** Network → **Distribution**, the stories whose last send failed or is waiting. Register it in `lib/admin-nav.ts`.
- **Site settings** (administrators) hold the CDS configuration status: key present, service ID, prefix, stage or production, and the last
  successful send.
- **Responses and logs carry IDs and counts only.** Never the token or a document body, the same rule as inbound.
- **Concierge** (NPR Studio) is the outside check during rollout.

## 9. The audit (not run)

The brief asks for a read-only audit of WUWF's documents in CDS. It was **not run in this session**: the site has no CDS key, NPR's hosts were only
just added to this sandbox's network, and fetching from them was refused by this session's permission checks. Nothing was read and nothing was
written. When it runs, it needs a key (any CDS key can read all of CDS) and WUWF's service ID, and it makes only `GET` requests:

1. `GET /v1/documents?ownerHrefs=https://organization.api.npr.org/v4/services/<wuwf>&sort=publishDateTime:desc&limit=300`, paging to the 2,000 cap,
   then by `publishDateTime` ranges to cover the archive. Also ask for `profileIds=collection` and `profileIds=podcast-episode`.
2. For each document, record:
   - `id` pattern
   - `profiles`
   - `owners`, `brandings` and `authorizedOrgServiceIds`
   - `collections` (look for 319418027 and 500549367)
   - `recommendUntilDateTime` relative to `publishDateTime`
   - `audio` shape and enclosure hosts
   - image enclosure hosts
   - byline shape
   - `webPages`
   - `editorialLastModifiedDateTime` against Grove's modified date
   - any restricted flags
   - `layout` asset types
3. Join documents to stories by canonical address (`webPages` against `posts.legacy.legacyPath`) to measure coverage: which WUWF stories are in
   CDS, which are not, and what the missing ones have in common.
4. Keep the results outside the repository, as the census does. Commit only the counts and the conclusions here. Read three or four documents in
   full to derive the serializer from, as the Grove converter was derived from real pages.

The same documents unblock the inbound story converter, which waits on the same thing (`ROADMAP.md`, *Network content*).

## 10. Questions for NPR

Send to Member Partnership, continuing case 03169050:

1. **Key.** A key for the site (CMS: Payload on Next.js), write access, prefix `wuwf`, stage and production (the FAQ says two keys, the email
   said one). WUWF's Organization V4 service ID(s) to use for `owners`, `brandings` and `authorizedOrgServiceIds`, and WUWF's service added to
   the client's authorized services.
2. **Grove's documents.** Confirm the ID pattern Grove uses for WUWF (we expect `g-s<service>-<n>`, as in NPR's highlight example). Whether those documents list WUWF's service in
   `authorizedOrgServiceIds`. Whether NPR is content for a new client to update them, or prefers they be left alone.
3. **What Grove sends by default.** Every published story? Are collections 319418027 and 500549367 assigned automatically or by an editor? Are
   any types excluded? Do updates, corrections and unpublishing propagate?
4. **NPR app and NPR One.** The docs give the conditions for the mix and for Local Headlines. Ask only what they leave open: how
   500549367 ("Prioritized") is used and who may assign it, any bitrate or loudness expectation, and whether NPR's Studio help article adds
   conditions the tutorial does not.
5. **Media after Grove.** Do `cpa.ds.npr.org/wuwf/…` and `npr.brightspotcdn.com` files stay available after WUWF leaves Grove? For how long?
6. **Onboarding.** Is there a review or certification for a custom CMS? Will NPR check our stage documents in Concierge?
7. **Collaborations.** Is there an endorsed list of network aggregations? Is there, or could there be, a Florida one, and how does a station
   create or join one?
8. **Podcasts.** Does Grove manage WUWF's Network Junction registrations, and what changes when feeds come from the new site?
9. **Changes ahead.** Anything planned in NPR's apps or in CDS that the integration should anticipate.
10. **Notifications (inbound, later).** Confirm a station's site can subscribe to document notifications, filtered to the documents we hold.

## 11. Plan

**Phase 0: discovery. No writes anywhere.**
- The questions above.
- One look at a story's distribution settings in Grove's editor.
- The audit (section 9) with a read key.
- Owner decisions: **made 2026-12-10** (outbound at launch: yes; sharing on by default; an unknown credit shares; option 1 for the
  archive). See "What is built".

**Phase 1: built and tested, offline** (built 2026-12-10 except where marked; see "What is built").
- Configuration: WUWF service ID and prefix as Site settings (`settings.manage`); `NPR_CDS_WRITE_TOKEN` and `NPR_CDS_WRITE_BASE` as environment
  variables.
- The serializer, tested against real documents and NPR's schemas.
- The Distribution fields, `editorialModifiedAt` and the media rights field (one migration, applied to staging).
- The circularity fixes to the inbound poll (skip our own service and prefixes, and allow string collection IDs: built).
- **The job runner**, a cron route that drains Payload's queue, which also makes scheduled publishing work.
- A **dry-run mode** that builds and validates documents and records what it would send.

**Phase 2: stage.**
- Write key on Preview only, pointed at `stage-content.api.npr.org`.
- Staging stories go to CDS stage; NPR checks them in Concierge.
- Exercise every row of the lifecycle table, including delete and rights-restricted pictures.

**Phase 3: production for new stories.**
- At launch: network sharing first.
- The NPR app collection (319418027) with the editor's checklist; `500549367` once NPR says how it is used.

**Phase 4: the archive**, per NPR's answers: record `cds.legacyId` for migrated stories, and update Grove-era documents only if needed and
allowed.

**Phase 5: collaborations.** Florida aggregations, as both a source (inbound) and a destination (outbound). WUWF's own section and series
collection documents, if partners would use them.

## 12. Assumptions still open

- Grove's ID pattern for WUWF (now corroborated by NPR's own example, not yet seen for WUWF), and whether a new client may edit those
  documents (section 1, "What Grove does today").
- Whether Grove assigns the NPR app collections.
- NPR One's bitrate and loudness expectations (the formats are documented).
- Whether NPR-hosted media outlives Grove.
- Whether Houston's aggregation list is endorsed.
- WUWF's service ID.
- Whether a restricted asset is NPR's preferred way to withhold a third-party picture.
- One key or two (the FAQ and NPR's email differ).
