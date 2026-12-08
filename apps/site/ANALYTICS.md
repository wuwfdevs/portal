# Analytics

**Status (2026-12-08): the sponsor placement counter, PostHog behind an opt-out notice, the nightly rollup and the Analytics screens (Content, Support) are built; the rollup is off until `ANALYTICS_ROLLUP` is set, and none of it has been looked at with real data.** The placement
counter is unchanged (below). **PostHog (US Cloud) runs from the first page view unless the visitor declines** (owner, 2026-11-26; see
"Consent" and "PostHog"), and carries the content, page and giving events below (the listening steps since 2026-12-08) plus what PostHog measures on its own. It is off on any
deployment without `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`. Placement counts still run without a consent choice, provisionally (owner,
2026-11-25, pending counsel). Where a definition is custom rather than an audited standard, it says so.

## Principles

- **Vendor independent.** Components call a small dispatch adapter with a typed event. A vendor (PostHog, chosen
  2026-11-26; GA4 and Chartbeat are possible complements) sits behind it and can be replaced. Do not
  install redundant trackers.
- **A notice, and the visitor's choice wins** (owner, 2026-11-26, replacing "consent first"). Measurement is on until the visitor
  declines (the banner, or "Privacy settings" in the footer), or off from the start when the browser sends Global Privacy Control; the
  adapter drops what the visitor's choice excludes. *Counting*, the sponsor placement totals, needs no choice, provisionally (see "Consent").
- **First party on sponsor placements** (owner, 2026-11-25, narrowing the old "no third-party tracking pixels"): no ad
  network or ad server, no sponsor's or verification vendor's pixel or script, nothing that follows a reader to other sites.
  The site counts its own placements. If a sponsor ever needs audited figures, that is a new decision for the owner, and a
  report from a vendor's server is preferred to a vendor's script on the page.
- **Sponsor counts do not depend on a vendor.** The placement counter is the site's own (an endpoint and a table of daily
  totals), so the definitions and filters in a sponsor's report are ours and stay comparable year to year. A product-analytics
  vendor (PostHog, chosen 2026-11-26) is a second, optional destination behind the same adapter, for staff questions, never the
  source of a sponsor's figures.
- **Minimal.** No raw user text or audio in events or logs. Identifiers, not content.
- **Anonymous stays anonymous.** Never merge an anonymous history into an identified profile without a basis
  (an explicit sign-in by that person). Never link an analytics identity to a donor record.
- **Raw events stay out of the operational database.** They go to the vendor and, later, a warehouse. The
  operational database keeps only aggregates needed to run the product.
- **Trusted sources only for money.** `gift_completed` is emitted by a verified server-side source, never from
  the browser's word.
- **Graceful degradation.** If analytics is down, the site works exactly the same.

## Stable identifiers

Every event may carry these, as opaque ids or slugs, never titles or free text:

`content_id` · `show_id` · `episode_id` · `topic_id` · `publishing_identity_id` · `fellowship_id` · `series_id` ·
`sponsor_id` · `campaign_id` · `placement_id` · `listening_query_id`

Sponsor placements and content share these ids, so a proof-of-performance report joins on them.

## Events

Names are `object_action`, past tense, snake case.

| Event | When | Key properties |
|---|---|---|
| `content_viewed` | A story, episode or show page is shown (**built**: `components/Analytics/ContentSeen`, from the catch-all route) | `content_id`, `content_kind` (story, episode, show), `format`, `show_id`, `topic_id` (the first category) |
| `content_engaged` | Meaningful engagement: scrolled to 75% **and** at least 30 s visible, or play pressed on the page (**built**, once per view) | `content_id`, `content_kind`, `engagement_kind` (read, play) |
| `content_attention` | Attention seconds for one piece of content in one page view (**built**: `lib/analytics/attention.ts`, `attention-clock.ts`, `components/Analytics/AttentionClock`): sent when the tab is hidden or the page is left (beacon), and about every 60 s while audio or video plays. Additive: each event holds the seconds since the last one for that content and view. **The only source of time** for the Analytics screens; see "Attention" | `content_id`, `content_kind` (story, episode, show, clip), `view_id` (random per page view), `read_seconds`, `listen_seconds`, `watch_seconds`, `max_scroll_pct` (0 to 100, the deepest so far; null for content that only played on the page) |
| `listen_started` / `listen_stopped` | The site's player: from the first sound to a pause, close, error, switch or leaving the site (**built**: `components/ListenLive/useListenAnalytics`) | `source` (live, on_demand), `stream_id` (the channel's key or the track's id), `content_id` and `content_kind` (the story or episode the track was started from; **null for a live stream**); `seconds` on stop (not used for time: see `content_attention`) |
| `audio_progressed` | On-demand audio at 25/50/75/100%, once per listen each (**built**) | `audio_id` (the track's id), `percent`, `content_id`, `content_kind` |
| `video_started` | A clip's video first plays in a page view (**built**: `components/Video/ClipVideo`, the native player on `/video` and `/video/<slug>`; the decorative autoplay `VideoMedia` is not measured) | `content_id` (the clip), `video_id` (its file in the video library), `series_id` |
| `video_progressed` | A clip at 25/50/75/100%, once per page view each (**built**) | `content_id`, `video_id`, `series_id`, `percent` |
| `newsletter_subscribed` | Signup confirmed | `newsletter_id`, `surface` |
| `listening_started` / `listening_answered` / `listening_submitted` | Listening flow steps (**built** 2026-12-08, `components/Listening/QuestionSet`: the response opened, each answer saved, the set sent) | `listening_query_id` (the query's public code); `answer_mode` (audio, text) on answered; **never** the answer, a name or anything typed |
| `follow_toggled` / `save_toggled` | Follow a topic/show, save an item | `target_kind`, `target_id`, `on` |
| `event_registered` | Event registration | `event_id` |
| `sponsor_placement_measurable` | The unit is on the page and the page's script can see it (**built**; replaces `sponsor_placement_rendered`, see below) | `placement_id`, `sponsor_id`, `zone`, `kind` |
| `sponsor_placement_viewable` | The unit met the viewable definition below (**built**) | same |
| `sponsor_placement_clicked` | A person clicked or middle-clicked the unit's link (**built**) | same |
| `acknowledgment_shown` | An underwriting panel half in view, once per line per page (**built** 2026-12-08, `components/Analytics/AcknowledgmentWatch`, inside `Acknowledgment`; a draft preview is not measured) | `agreement_id`, `content_id` and `content_kind` (story, episode, show, clip) where the panel is on content, else null and `page_kind`, `page_id` |
| `page_viewed` | A page that is **not** a piece of content is shown (**built**, 2026-12-03: `components/Analytics/PageSeen`; see "Pages") | `page_kind` (home, page, section, topic, person, event, list, episodes), `page_id` (the record's id; for `episodes`, a show's "All episodes" list, the show's id; for a list with no record its fixed name: latest, search, calendar, people) |
| `page_attention` | Reading seconds on such a page in one page view, sent as `content_attention` is (**built**) | `page_kind`, `page_id`, `view_id`, `read_seconds`, `max_scroll_pct` |
| `membership_appeal_shown` / `membership_appeal_clicked` | A member-support ask half in view / its button clicked (**built**: `components/Analytics/AppealWatch` on the membership appeal and the Support section) | `appeal_kind` (membership, support), `surface` (story, home, section), `content_id` (the story, when the surface is a story; else null), `page_kind` and `page_id` (the page it was on when that is not a story; else null) |
| `conversion_started` | The Give page's button to the donation form (**built**, in `DonateCard`) | `surface` (give_page), `frequency`; never the amount |
| `gift_completed` | **Server-side, verified** | `attribution_code`, `level`; no donor identity |
| `feed_activated` | A member copied a private feed's address or pressed "Add to <app>" on `/account` (**built** 2026-12-08, `components/Account/CopyFeedLink`) | `show_id`, `via` (copy, app) |
| `account_created` | A reader's first sign-in made their account (**built** 2026-12-08: the confirm route leaves a ten-minute marker cookie holding only "1", `NEW_ACCOUNT_COOKIE`, and `components/Analytics/AccountCreated` sends the event from the browser and clears it, so the visitor's choice holds and the server sends nothing) | `method` (email_link) |

**Changed 2026-12-02 (the Analytics screens, phase 1):** `listen_started`, `listen_stopped`, `audio_progressed` and the two appeal events gained
`content_id` (and the listening ones `content_kind`); `parseEvent` refuses the old shapes, so an event without them is never mixed in. A track
carries its story or episode (`Track.content`, set where the play button is made: a card, a story, an episode list, a show's latest); a button
that does not know it (an audio block in a story's body) takes the page's own content at the moment play is pressed. `content_viewed` and
`content_engaged` are unchanged.

**Changed 2026-12-03:** the two appeal events gained `page_kind` and `page_id` (so an appeal on the home page or a page of sections is credited to
that page), and `page_viewed` and `page_attention` were added. Both page events are product analytics, held to the visitor's choice like
`content_viewed`.

### Pages

A page that is not a piece of content is measured **as a page, never as content** (owner, 2026-12-03: "tracking pages, though they should be
distinct from editorial content"). Its events are their own (`page_viewed`, `page_attention`), it rolls up into its own table
(`analytics_page_days`), and no editorial figure (a story's views, a section's or author's totals, the content flags) ever counts one.

- **Which pages:** the home page (`home`, the page record's id), every other page record, the hubs and the giving and sponsorship pages
  among them (`page`), a section's, topic's or person's list (`section`, `topic`, `person`, the record's id), a calendar event's page
  (`event`), and the lists with no record (`list`: `latest`, `search`, `calendar`). The ids come from the record on the server
  (`lib/analytics/pages.ts`: digits only, or one of the fixed list names); a draft preview sends nothing.
- **Reading only.** `PageSeen` tells the attention clock the page, so the page earns the reading seconds that a story page would earn for its
  story (`PageAttentionRef`; `refKey` keeps a page and a piece of content with the same id apart). Audio and video still go to the content
  that is playing, wherever the reader is, so a page never earns listening or watching.
- A **quality view** of a page is the same rule as content's: at least 15 attention seconds in the view.

## Attention

The Chartbeat replacement's measure of time (`lib/analytics/attention.ts`, pure and tested; the clock is `attention-clock.ts`; the browser is
wired to it once, in the root layout, by `components/Analytics/AttentionClock`). A custom measure, not an audited standard.

- **Each active second is counted once per tab, in one bucket**, in this order: **watching** (a clip's video playing in a visible tab), then
  **listening** (the site's player playing on-demand audio from a story or an episode), then **reading** (the tab visible and the reader active
  within the last 5 s: scroll, pointer, key, touch, or arriving on the page). A second with none of these is not counted.
- **Watching and listening seconds go to the content that is playing, wherever the reader is on the site** (audio from a story keeps earning for
  that story while the reader is on the home page, and in a background tab). **Reading seconds go to the page's own content** (`ContentSeen`
  tells the clock; a clip's page is the clip). A page that is not a piece of content (the home page, a section page) earns its
  reading as a page (`page_attention`, "Pages"), never as content.
- **Live streams earn nothing** here (`content_id` null), and are left out of the Analytics screens.
- **A page view** is one path from arriving to leaving, with a random `view_id` (16 characters, nothing about the visitor). Content that keeps
  playing through several page views is credited in each one it played through.
- **When it is sent:** on hiding the tab and on leaving the page (with the browser's beacon, `posthog.ts`), on moving to another page, and
  about every 60 s while audio or video plays. Seconds build in milliseconds and go as whole seconds; the part of a second not yet sent waits
  for the next event, so nothing is counted twice. **A hidden tab sends nothing unless audio is playing in it**, and a draft preview is not
  measured. Like every product event it goes through `analytics.track`, so **a visitor who declined sends none**.
- **What the screens derive from it:** reading minutes and avg. engaged time (reading seconds ÷ pageviews) are **reading only**, so they compare
  with Chartbeat's engaged time; attention minutes are all three buckets. A **quality view** is a page view of a piece of content (an event
  for it with `max_scroll_pct` not null) in which that content earned at least 15 attention seconds.

## Definitions

Kept apart, because they are not the same number:

| Measure | Definition | Standard? |
|---|---|---|
| **Pageview** | A page was loaded and displayed to a human-like client | custom |
| **Placement rendered** | The server put the placement in the page. **Not countable per visit:** pages are cached and served many times from one render, so the server never sees each view. Not reported. | custom |
| **Placement measurable** | The client could observe it (JS ran, element exists) | custom |
| **Viewable exposure** | At least 50% of the unit's pixels in view for at least 1 continuous second | modelled on the common display standard; **not audited** |
| **Click** | A trusted user-initiated activation of the unit | custom |
| **Audio/video engagement** | Play start and percent milestones; seconds come from `content_attention` only | custom |
| **Attention seconds** | Each active second once per tab, in one bucket: watching, then listening, then reading (see "Attention") | custom; modelled on Chartbeat's engaged time, **not audited** |
| **Quality view** | A page view of a piece of content in which it earned at least 15 attention seconds | custom |
| **Delivery vs commitment** | Valid viewable exposures ÷ contracted exposures for the period | custom |

The site has no `campaign_id`: it knows nothing of how a placement was sold (`PLACEMENTS.md`), so a placement event carries the placement
record and its sponsor, and a report reaches a campaign by joining on `placement_id` in the Portal.

Reports must not present a custom measure as an audited one. Automated traffic (known bot user agents, data-center
ranges, impossible interaction rates) and duplicates (the same visitor and placement inside a short window) are
filtered before delivery is counted; the filter's rules are versioned with each report.

## Reporting

- **Internal report:** counts by content, show, fellowship and listening query for staff.
- **Proof-of-performance** (for a campaign or fellowship): published pieces, reach where it is reliably
  measurable, engagement, plays, acknowledgment exposure, delivery against commitment and clicks. Traffic's
  affidavit of airing is attached later.
- **Aggregation thresholds:** a figure for fewer than a minimum number of visitors is suppressed or merged, so a
  sponsor can never infer an individual. Sponsors receive aggregates, never personal data.

## Consent

Categories: *necessary* (always on; no analytics), *measurement* (PostHog and the events above), *personalization* (relationship states;
nothing uses it yet, so it stays off and is not offered), and *counting* (below).

**Measurement is on until the visitor turns it off** (owner, 2026-11-26: "build the best thing for our purposes"; PostHog is not stripped down,
so cookies, IP-based location, autocapture and session replay stay on). `effectiveConsent` (`lib/analytics/consent.ts`): a recorded choice
always wins; with none, measurement is on, unless the browser sends **Global Privacy Control**, which starts it off. The choice is stored per
browser in localStorage (`wuwf-consent`, `lib/analytics/consent-store.ts`; never a cookie, never the server, so pages stay cached), and can be
changed at any time.

- **The notice** (`components/ConsentBanner`): a bar at the foot of the window while no choice is recorded, with what is measured, a link to
  the privacy page (the footer's legal link whose label names privacy, `Footer/privacy.ts`), and Accept, Decline and Settings. It never
  blocks the page. It is not the Site banner global and shares nothing with it. Its words are `lib/analytics/notice.ts`.
- **Privacy settings**: a dialog with an Analytics switch and a description of what is always on; opened from the notice and from "Privacy
  settings" in every page's footer (coded, so an editor cannot drop it).
- **Declining** stops PostHog at once (no more events, recording stopped, opted out) and removes the cookies and storage it wrote.
- With no PostHog token on a deployment, neither the notice nor the footer link is drawn: there is nothing to choose about.
- A signed-in person can export and delete their data (PostHog's person, found by their account id; not yet a self-service screen).

**Counting needs no choice, provisionally** (owner, 2026-11-25: "assume no consent for now"). Only the three sponsor placement events are in
it. They set no cookie and store no identifier, no address and no page: each one adds one to a daily total per placement and is gone. A
decline does not stop them. **Open for counsel:** whether that may run without consent. If counsel says no, `categoryOf` in
`src/lib/analytics/consent.ts` puts them under measurement; nothing else changes.

**Open: the university's privacy review and the UWF IT-04 notice** have not seen this wording or the opt-out model. The wording is in one
file (`lib/analytics/notice.ts`) so it can change in one commit when they have; `PRIVACY_PAGE_PARAGRAPHS` there is the text for the privacy
page in the admin.

## PostHog

The product-analytics destination (owner, 2026-11-26), **PostHog US Cloud**, in `lib/analytics/posthog.ts`, the only file that imports
`posthog-js` (pinned). Components never call it: the site's own events go through `analytics.track`, and `routingSink` (`dispatch.ts`) sends
each event to one destination, **placements to the counter only, never to PostHog**, everything else to PostHog.

- **What it measures on its own:** page views on every address change and page leave (`defaults: '2026-08-30'`, a date so an SDK update
  changes nothing without a commit), the referrer and campaign parameters, device, browser and approximate location (from the IP address
  PostHog receives; "discard client IP" is a project setting, left off), clicks on links and buttons (autocapture, rage clicks), script
  errors (`capture_exceptions`), and **session replays** with every typed value masked (`maskAllInputs`) and the text of anything under
  `data-ph-mask` masked: the listening screens (`QuestionSet`, Ask WUWF, everything under `/listens`) and the account pages (`/account`).
  Web vitals follow the project's setting.
- **Secrets in addresses are redacted before anything is sent** (`redactEvent`, PostHog's `before_send`, on every event including replay
  snapshots): a membership claim's `?token=`, a sign-in page's `?next=` (which can hold a claim link) and the token in `/listens/table/<token>`
  become `redacted` wherever they appear (URL properties, autocaptured link addresses, person properties, replay data). Possession of a claim
  token attaches a membership to an account, so it must never reach analytics. Replay snapshots are compressed before `before_send` sees them,
  so the page's own attributes (the claim page's sign-in link carries the claim link) are redacted by the recorder's `maskAttributeFn`, before
  compression. A new route that carries a secret in its address is added there.
- **A decline keeps PostHog's own opt-out marker** (`__ph_opt_in_out_<token>`) while removing everything else it stored, so its automatic
  capture stays off for the rest of the page.
- **Loaded only while measurement is on**, lazily (`import('posthog-js')`), from a client component in the root layout (`ConsentBanner`
  calls `posthog.start()`); it follows the choice from then on. Events sent while it loads are held (at most 50).
- **First party:** the browser talks only to this site, under `/relay` (`lib/analytics/posthog-config.ts`; a reserved first segment), and
  `next.config.ts` rewrites pass it to PostHog (assets to `us-assets.i.posthog.com`, the rest to `us.i.posthog.com`). PostHog's API paths end
  in a slash, so Next's own trailing-slash redirect is off (`skipTrailingSlashRedirect`) and `redirects.ts` does the same redirect for every
  address but the relay's (`trailingSlashRedirect`). This traffic, replays above all, counts toward Vercel's data transfer; PostHog's free
  managed reverse proxy (a wuwf.org subdomain by DNS) is the change if that grows, and only `api_host` would change.
- **People:** anonymous visitors have no person profile (`person_profiles: 'identified_only'`). A reader's account page identifies the
  browser by their Supabase user id (`components/Analytics/ReaderIdentity`), the explicit sign-in "Anonymous stays anonymous" asks for, never
  an email, member or donor id; signing out resets it.
- **The project (set up 2026-11-26):** PostHog organization WUWF, project **WUWF.org** (id 768664, US Cloud, timezone America/Chicago).
  The plan allows one project, so **staging and production share it**: every event carries `environment` (`NEXT_PUBLIC_VERCEL_ENV`:
  `production`, `preview`), and the project's internal filter (`test_account_filters`, ticked by default) keeps insights to
  `environment = production`; untick it to see staging. Session replay, autocapture and exception capture are on; client IPs are kept
  (owner). Replay records on every domain for now (previews change address per branch); at launch, set the authorized recording domains
  to wuwf.org. The token is the Vercel variable `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` on wuwf-site, Production and Preview.

## The placement counter

- **In the page:** `components/Placements/Tracked` (each tile's card) emits the events; `analytics.track` checks them (`parseEvent`); the
  browser sink (`lib/analytics/beacon.ts`) holds them a few seconds and posts them in one batch to `/api/placement-counts` with
  `navigator.sendBeacon`, or at once when the page is hidden or left. A failed post is dropped, never retried, so nothing is counted twice.
- **At the route** (`app/api/placement-counts/route.ts`): the traffic filter (`lib/analytics/filter.ts`, versioned, its rules printed on every
  export) keeps posts from this site's pages, from browsers, at most 20 well-formed events and 4 KB, each kind once per placement per post.
  `tally` then keeps only events for a placement that is switched on and whose zone, kind and sponsor match the record, and takes those from
  the record, never from the browser. It answers 204 with no body whatever it counted, and a failure never reaches the reader.
- **Stored** in `placement_counts` (`src/db/placementCounts.ts`, migrations `20261125_230850_placement_counts` and
  `20261125_233720_placement_counts_attribution`): one row per station day, placement, zone, **sponsor and kind**, and filter version, with the
  three totals. The sponsor is in the key so a sponsor changed during a day never takes over the earlier sponsor's delivery (found in review). A plain table, not a collection; no foreign key, so a deleted placement keeps its
  history. Nothing personal is in it.
- **Read** by `GET /api/placement-items/delivery` (`collections/placementDeliveryEndpoints.ts`, the `sponsorship.manage` permission), drawn by
  the Delivery panel on a placement's and a sponsor's edit screen (`components/admin/PlacementDelivery`), and exported for a sponsor as CSV
  (`sponsorCsv`: figures under 10 shown as "fewer than 10", the definitions and the filter printed, "not audited").
- **Not built:** data-center address ranges and rate limits (they need the address, which is never kept); delivery against a contract's
  commitment (the commitment is the Portal's); the formal proof of performance, which stays the Portal's (`CLAUDE.md`: proof of delivery is
  not Payload's), reading these totals through a signed contract in `packages/portal-contracts` when that is designed.

## The rollup

The Analytics screens read the site's own daily tables, not PostHog, for every range but today (`lib/analytics-rollup`, pure and tested;
the job is `jobs/analyticsRollup.ts`; the tables are `db/analyticsDays.ts`, migration `20261202_224100_analytics_days`).

- **When:** `GET /api/analytics/rollup` on the Vercel cron (`vercel.json`, 09:20 UTC, after the station's midnight in either season), with
  `Authorization: Bearer $CRON_SECRET` (401 otherwise). It queues one `analyticsRollup` job per environment for yesterday, station time
  (America/Chicago), on the `analytics` queue and runs it, so each day's result or failure is in Payload's job log. A day is replaced whole in one
  transaction, so running it again is safe. **Off until switched on:** `ANALYTICS_ROLLUP=on` rolls up the public site (`environment =
  production`); `ANALYTICS_ROLLUP_STAGING=on` also rolls up staging's events (`preview`); both need PostHog's read key
  (`POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`). Vercel runs crons on production deployments only, so staging's tables are filled with the
  backfill command.
- **Backfill:** `pnpm analytics:backfill --from 2026-12-01 [--to …] [--env production|preview] [--apply] [--redo]` (a dry run unless `--apply`;
  skips days already rolled up unless `--redo`; three seconds between days).
- **What is asked** (`queries.ts`, twenty-one HogQL queries per day, each `limit 50000`, a cut reported in the job's output): attention per content;
  page views per content from attention's `view_id` (quality views: at least `QUALITY_SECONDS` = 15); `content_viewed` and engaged reads;
  plays and completions (audio by the story it was started from, video by clip); appeals by place and story; content seen before a click to
  the donation form in the same visit; one row per visit (`$session_id`: arrival, device and GeoIP of its first page view, its totals); each
  browser's days seen in the 30 days before; clicks to the form by frequency chosen; each story's `content_viewed` views in a visit and those
  followed by another page view (`recirculation`); and each piece of content's page views and seconds by its visit's arrival, device and
  GeoIP place (attention's `view_id` joined to the visit's first page view, read as the site-level visit row reads it) and by its browser's
  days seen before (`visitSource`, `visitDevice`, `visitRegion`, `visitFrequency`); and the same for pages from `page_attention` and
  `page_viewed` (`pageViews`, `pageEvents`, `pagePaths`, `pageVisitSource`, `pageVisitDevice`, `pageVisitRegion`, `pageVisitFrequency`).
  The visit row's read seconds include pages, and the appeals query is by place, story and page. Only checked days and fixed words reach a
  query.
- **What is kept** (aggregates only: no browser id, visit id, address or page path):
  - `analytics_content_days`: per day, environment, source (`posthog` or `chartbeat`) and content (`post`, `show`, `clip` and its id):
    views, uniques, quality views, attention views, read, listen and watch seconds, the sum of deepest scrolls, engaged reads, audio and video
    starts and completions, appeals seen and clicked, visits in which it came before a click to the donation form, and its recirculation
    (`session_views`, its `content_viewed` views in a visit, and `recirculated`, those followed by another page view; 0 on Chartbeat's rows).
  - `analytics_content_visit_days` (PostHog only, so no `source` column; migration `20261203_044028_analytics_content_visits`): per day,
    environment, content and breakdown value, by `source`, `referrer` (each piece of content's ten busiest sites by name, the rest `other`),
    `device`, `region` and `frequency`, the same values as the site rows: page views (attention's, on the content's own page), quality views,
    browsers, and read, listen and watch seconds (every second credited to it, so a story's audio heard on another page counts under the
    visit it was heard in). Within one dimension a piece of content's rows add up to all its views and seconds. This is what the Content
    screen reads for one section or author, and for the social, search and mobile flags. Days rolled up before it existed have no rows here
    until `pnpm analytics:backfill --redo` runs them again.
  - `analytics_page_days` (PostHog only; migration `20261203_200450_analytics_pages`): per day, environment, page (`page_kind`, `page_id` as
    text, so a list's fixed name fits) and `dimension`/`value` (the `total` row, then `source`, `referrer`, `device`, `region`, `frequency` as
    the content visit rows have them): views, uniques, quality views, views with attention, read seconds, the sum of deepest scrolls,
    visits in which it came before a click to the donation form, and appeals seen and clicked on it. **A page is never a row in
    `analytics_content_days`**, so the editorial figures cannot count one; the site's `total` row still counts every page view, as before.
    Days rolled up before it existed, and Chartbeat's history, have no page rows; an appeal's page is known only from the deploy that
    added `page_kind` to the appeal events.  - `analytics_site_days`: per day the `total` row and breakdowns by `source` (search, social, ai, direct, email, internal, links; AI
    assistants are ChatGPT, Perplexity, Claude, Gemini, Copilot and a few more, `classify.ts`), `referrer` (the referring site's host name,
    the day's 50 busiest by name and the rest as `other`), `device`, `region`, `frequency`, `length` (of a story: short under 400 words,
    medium under 1,000, long under 2,000, very long) and `format` (text, audio, video, show, clip):
    views, uniques, visits, recirculated visits, quality views, read, listen and watch seconds.
  - `analytics_support_days`: per day the `total` row and breakdowns by `surface`, `format` (of the story an appeal was on), `frequency`,
    `choice` (monthly, one time) and `arrival` (`arrivalOf`, `classify.ts`: the source, except that a social network is named (Facebook,
    Instagram, Threads, X, LinkedIn, Reddit, Bluesky, Nextdoor, YouTube, TikTok; an unknown one stays `social`) and a station email tagged
    `utm_medium=email` or `newsletter` is `newsletter`, untagged webmail `email`; days rolled up before 2026-12-03 say only `social` and
    `email` until redone): appeals seen and clicked, Give page visits, clicks to the donation form, visits. The total row
    carries the **surge** test and its inputs: `trailing_mean` (the mean daily form clicks over the 28 days before that are in the table) and
    `history_days`; a surge is at least 10 clicks and at least twice that mean, with at least seven days of history (`thresholds.ts`).
- **Visitor frequency** is per browser (`distinct_id`): new had no page view in the 30 days before the day, returning 1 to 7 of those days,
  loyal 8 or more. A browser that clears its storage or declines is new again; one person on two devices is two browsers.
- **Region** comes from PostHog's GeoIP (MaxMind GeoLite2): `$geoip_country_code`, `$geoip_subdivision_1_code` and `$geoip_city_name`. **It
  gives no county**, so "Pensacola area" is a list of Escambia and Santa Rosa cities and Okaloosa a list of its own (`classify.ts`, one place to
  change); other Florida cities are Florida, then the US, the world and unknown. GeoIP places a phone at its carrier's gateway, so a region is
  approximate.
- **Uniques over a range** cannot be added from days. Within PostHog's retention (`POSTHOG_RETENTION_DAYS`, default 365) the screen asks
  PostHog once for the range (`rangeUniquesQuery`, cached); a range past it, or one with Chartbeat days, shows the sum of daily uniques and
  says so ("Sum of daily uniques", `uniques.ts`).
- **Small numbers** (`thresholds.ts`): a content flag needs at least 25 views in the range (a share flag also needs 10 views behind the
  difference, see "Flags"), a support rate at least 500, and any count under
  10 is shown as "fewer than 10".
- **Chartbeat's history:** `pnpm analytics:chartbeat --file export.csv [--apply]` reads a Chartbeat CSV (Historical Dashboard or an API v2
  query: date, path, page views, uniques, engaged time; `chartbeat.ts` lists the column names it accepts), matches each wuwf.org path to a
  story, episode, show or clip (its path, `/shows/<slug>`, `/video/<slug>`, or an editor's redirect) and writes the same daily rows with
  `source = 'chartbeat'`, **reading measures only** (views, uniques, engaged time as read seconds). Pages that match nothing (home, section
  pages) count in the day's total only, and the script prints the largest. Chartbeat counts every visitor; PostHog counts only those who did
  not decline, so PostHog days are lower than the Chartbeat days before them.

## The Analytics screens

Staff read the numbers in the admin, not in PostHog. **Analytics** is its own sidebar heading, after Pages (owner's brief, 2026-12-02; it
replaces the old Audience > Analytics screen, and `/admin/audience` redirects to it): **Content** (`/admin/analytics`) and
**Support** (`/admin/analytics/support`). Each is a custom admin view (`components/admin/Analytics`, registered in `payload.config.ts` under `admin.components.views` with
`exact: true`, and a `view` item in `lib/admin-nav.ts`; the sidebar marks only the longest matching link as current, `currentHref`, so
Support is not also shown as Content). Nothing is embedded and nothing is public: the admin login is the lock.

- **Who sees it:** any staff member with any site permission (`canSeeAudience`, `access/permissions.ts`), in `VIEW_ACCESS`
  (`components/admin/Nav`); the screen checks it itself (`Analytics/Frame.tsx`) and the sidebar hides the links from anyone else. The CSV
  export (`/api/analytics/export`) checks the same rule: 401 without a sign-in, 403 without the permission.
- **Where the figures come from** (`lib/analytics-screen/load.ts`): every day before today from the daily tables ("The rollup",
  `readRange`, a Chartbeat day only where no PostHog day exists); **today** from PostHog directly, by running the rollup's own queries for
  today and shaping them as the rollup would (`todayRows`), kept five minutes for every viewer (`unstable_cache`, `TODAY_CACHE_SECONDS`). A
  one-day range's chart is by hour, asked from PostHog (`hourlyQuery`, by the visit's arrival; kept an hour for a past day). Uniques over
  several days are one PostHog count where it can be asked (`rangeUniquesQuery`), else the labelled sum of days. A failed part is named in a
  notice and the rest is shown; a failed read is never cached. A failed query is logged by name with PostHog's status only
  (`runRollupQueries`: "pageViews: PostHog returned an error (400)."; never the key, the query or PostHog's answer), as the nightly run reports it.
- **The toolbar** (`Toolbar.tsx`, `DateRangeMenu.tsx`): the date button opens the range menu (Today, Yesterday, Last 7, 28 and 90 days, This
  year, Last 12 months, All time; two months to pick a custom range; Compare with the previous period, the same period last year or nothing;
  Apply). Every preset but Today ends yesterday, because today is partial. Then Section and Author, and the ⋯ menu: Export CSV (the table
  as shown, every row), Open in PostHog, and the public site or staging. **The range is in the address** (`?range=` or `?from=&to=`,
  `?compare=`), checked again on the server (`parseRange`, `range.ts`): a custom range needs two real days, from before to, neither after
  today, nothing before 2000, at most ten years; anything else falls back to yesterday. Every other choice (`?section=`, `?author=`, `?tab=`,
  `?format=`, `?by=`, `?env=`) is checked against a fixed list or as a whole number (`url.ts`).
- **What Content shows** (`lib/analytics-screen/report.ts`, pure and tested): attention minutes with the reading, listening and watching split;
  six tiles (page views, quality views, uniques, average engaged time, recirculation, reading minutes) with the change against the comparison
  (none when the comparison has fewer than 10 views); engaged minutes over time by source or by format, by hour, day, week (from Sunday) or
  month as the range's length decides (`grainOf`); breakdowns by visitor frequency, source, region (Pensacola area, Okaloosa, rest of
  Florida, out of state), device, story length and format; and the table, with tabs Stories, Sections, Authors, Topics and Referrers and a
  format filter (all, read, listen, watch): attention minutes with a split bar, views, quality views, uniques, average engaged time,
  completion (audio heard to the end, with at least 10 starts) and flags. **Titles, authors, sections, topics and dates are joined from
  Payload by id** (`contentInfo`); the daily tables hold none of them.
- **A section or author filter** keeps only stories (`filterContent`), and everything on the screen follows it from the stories' own rows:
  the tiles (recirculation from their own views in a visit), the chart by format or by source (`readPostSeries`: the total from the content
  table, by source from the visit table), the breakdowns by frequency, source, region and device (`readContentVisits`), story length, and the
  Referrers tab (the stories' views from each site, with quality views and no visit count: a visit that read two of them counts twice).
  Uniques are the labelled sum. The visit rows are PostHog's only, so on a range with Chartbeat days the breakdowns, the source chart and
  recirculation count PostHog's days, and the screen says so.
- **Flags** (25 views or more in the range, `FLAG_MIN_VIEWS`): Strong engagement (average engaged time at least 1.5 times the range's),
  Low engagement (at most half), Shallow scroll (average deepest scroll under 25%), Few finish (under 20% of audio starts heard to the end),
  and **High or Low social, search and mobile** (`shareFlagsOf`): the item's share of its views from social networks, from search, or on a
  phone against the site's share in the same range (every piece of content's visit rows together), high at 1.5 times, low at half. A share
  flag also needs 10 views behind the difference (high: 10 from that source; low: the site's share of the item's views is at least 10), so
  a story with 30 views is never "Low social" because the site's 3% would have been one view. Any count under 10 shows as "fewer than 10",
  on screen and in the CSV.
- **Pages on Content** (2026-12-03): on the Stories tab with no section or author filter, the pages are rows of the same table, marked with a
  dashed **Page** chip and what kind of page they are (Front page, Program page, Section page, Event page, …; `pageInfo`, joined by id), ranked
  with the content by attention minutes. They carry views, quality views, uniques and average engaged time (reading only) and no completion;
  their flags are engagement against the content's average and the social, search and mobile shares against the site's, never shallow scroll.
  They are not in the Sections, Authors or Topics tabs, the tiles' editorial measures or a filtered view, and a format filter other than
  "All" or "Read" hides them.
- **Not on Content, on purpose:** live-stream listening (the old screen's panel: live streams are out of scope here).
- **Counts only visitors who did not decline**, and PostHog drops bots, so it is lower than Chartbeat's history; the sponsor placement counts
  stay the sponsor figures.
- **What Support shows** (`lib/analytics-screen/support.ts`, pure and tested; `loadSupportScreen` in `load.ts`; the same toolbar with the
  date button only, and the ⋯ menu's CSV is `/api/analytics/export/support`):
  - **The funnel:** appeals seen, appeal clicks (with the click rate from 500 appeals seen), Give page visits, clicks to the donation form
    (`conversion_started`, from the Give page) and the share choosing monthly (from 10 clicks with a choice; its change is in points).
  - **Clicks to the donation form by day** (or appeal clicks, `?chart=appeal`), with each day's **28-day usual** as a dashed mark (the mean of
    the days before it that have a row, at least 7, the same rule as the rollup's surge test; the 28 days before the range are read for it)
    and **surge days** darker. A range over 92 days is by week or month, with no usual line. Today's surge test is made live from the stored
    days (`withSurge`, `formClicksBefore`).
  - **A surge day** (`?day=`, only a surge day in the range; the chart's surge bars and the "Surge days" list link to it): its clicks against
    **the usual for that weekday** ("Usual for a Tuesday: 6 · 15 more than expected": the mean of the same weekday 7, 14, 21 and 28 days
    before that have a row, at least two, `weekdayUsualOf`), then the 28-day usual; whether a day is a surge is still the 28-day rule. Then
    the stories, episodes, clips **and pages** seen earlier in the visits that clicked through, ranked together (`support_sessions`: visits
    and share of those visits; a visit can include several, so shares add to more than 100%), and how those visits arrived (the `arrival`
    breakdown, by network and newsletter). On-air mentions and untagged email links are invisible here.
  - **Stories that led to support** (the board's heading; pages are listed too, with their Page chip): appeal seen, appeal clicked, visits to the form and the chosen measure per 1,000 views (from 500 views),
    ranked by visits to the form or by appeal clicks (`?rank=`).
  - **Appeal click rate** by place (`surface`) and by the story's format, each from 500 appeals seen, and **Who clicks to give**
    (`whoClicksOf`, replacing the click rate by frequency): each visitor frequency's share of the clicks to the donation form with its count
    (loyal, returning, new; shares from 10 clicks in all).
  - **The note:** the site sees the click to the donation form, not the gift; completed gifts, amounts and donors stay with the form, and gifts
    after an on-air mention, an email or a later visit are not linked to a story. Any count under 10 reads "fewer than 10", on screen and in
    the CSV; a share of fewer than 10 visits is not shown.

## Most popular (a product use of the aggregates)

The List block's **Most popular** order (2026-12-07; `lib/popular`, `ROADMAP.md`, "Most popular") is the first thing a **reader** sees that
comes from these tables. It reads **`analytics_content_days` only** (aggregates; nothing per reader, never PostHog at request time), for the
deployment's own environment, PostHog's rows for a day or Chartbeat's where a day has none, as the screens read them.

- **What it ranks by:** quality views (above, "Definitions"), recent days weighted more (yesterday 1, each earlier day 0.7 of the next), ties
  broken by attention seconds. The window is the last 1, 3 or 7 station days ending yesterday (or the day before, until the rollup has
  written yesterday). An item needs **25 views in the window** (`FLAG_MIN_VIEWS`, the content flags' floor) to be ranked; anything published
  before the window began is left out.
- **No numbers reach a reader**: the list shows titles in rank order, and the numbered layout's position is its only number.
- **Freshness:** the ranked ids are cached an hour under the tag `popular`; the nightly rollup job revalidates it when it finishes a day.
- **The feedback loop** (being listed brings readers, which keeps an item listed) is measured, not engineered away: watch a listed story's
  share of quality views from `internal` in `analytics_content_visit_days` before and after a list goes on the home page. No click
  attribution is collected.

## Order of work

1. **Built (2026-11-25):** the events, `parseEvent`, consent rules, the dispatcher and the viewable rule (`src/lib/analytics`); tiles carrying
   their record ids; `components/Placements/Tracked`.
2. **Built (2026-11-25):** the placement counter (above): the sink, the route and filter, `placement_counts`, the Delivery panel and the
   sponsor's export. Counting runs without a consent choice until counsel answers.
3. **Built (2026-11-26):** the notice and privacy settings (opt-out, Global Privacy Control honoured), PostHog behind the same adapter with
   its relay, and the content and giving events (the listening events were not added: item 5).
4. **Next:** ask counsel the counting question, and take the notice's wording and the opt-out model through the university's privacy
   review and the UWF IT-04 notice. Put the privacy-page paragraphs (`lib/analytics/notice.ts`) on the privacy page. Watch the first weeks of
   counts against PostHog's page views, and tighten the counter's filter (a new `FILTER_VERSION`) if automated traffic shows through.
5. **The rest of the taxonomy.** Built 2026-12-08: the listening steps, `acknowledgment_shown`, `feed_activated`, `account_created` (all from the
   browser, under measurement). Still to come, each added to `events.ts` when something emits it: newsletter signup, event registration, follows and saves.
6. **The Portal's proof of performance:** a signed contract for the Portal to read a placement's daily totals, designed with the Portal's
   booking work.
7. **The Analytics screens (Chartbeat replacement), in phases:** (1) **built 2026-12-02:** `content_attention`, story audio carrying its
   content, `video_started` / `video_progressed` on clip pages, the appeal's story; (2) **built 2026-12-02:** the nightly rollup into the
   site's own tables and the Chartbeat history import ("The rollup"); (3) **built 2026-12-02:** Analytics > Content ("The Analytics
   screens"); (4) **built 2026-12-02:** Analytics > Support.
8. **Built 2026-12-07: Most popular** (the List block's popularity order, above), the first reader-facing use of the daily tables.
