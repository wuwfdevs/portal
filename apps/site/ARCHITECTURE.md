# Architecture

Each section is marked **Built** (exists and is tested), **Specified** (designed, not built) or **Planned**.
Product decisions are in `CLAUDE.md`; this file says how the parts fit together.

## The system

```
 WUWF Portal (apps/portal)                          WUWF.org (apps/site)
 staff tools, own Supabase projects                 one Next.js app, own Postgres
 ┌──────────────────────────┐   signed contracts    ┌─────────────────────────────────┐
 │ tool registry: `website` │ ───── identity ─────▶ │ Payload auth strategy            │
 │ Sourcework pieces        │ ── publish candidate ▶│ draft + versions                 │
 │ Sourcework transcription │ ◀─ transcription req ─│ audience answers / episode audio │
 │ Traffic (dayparts)       │ ◀── daypart names ───▶│ sponsorship rate card            │
 └──────────────────────────┘                       └─────────────────────────────────┘
          shared only through packages/ (pure TypeScript):
          design-tokens · listening-core · portal-contracts
```

The apps share **no database, deployment or dependency resolution** (each project has its own lockfile; see the
root `CLAUDE.md` for why). They exchange only the contracts below, never table reads.

## Three domains (Built; the membership database sync is specified)

Share identifiers, not tables. Join through ids.

1. **Editorial publishing** — posts, pages, contributors, publishing identities, topics, fellowships,
   series, productions, media. *Built.*
2. **Audience identity and participation** — Supabase Auth accounts and audience profile *(built)*.
   Listening itself is the Portal's system; this site renders it over the Portal's signed API
   *(built: the rules package, the signed client and the screens through suite phase E)*.
3. **Commercial** — sponsors, underwriting agreements *(built)*; campaigns, placements, products, delivery
   commitments, measurement *(built: placements and their counts)*; entitlements (memberships granted by hand) and membership feeds *(built)*; the membership database sync *(specified)*.

## Content relationships (Built)

```
Post ──▶ Fellowship ──▶ Agreement[] ──▶ Sponsor        only fellowships, series and productions
     ──▶ Series     ──▶ Agreement[] ──▶ Sponsor        can carry an agreement
     ──▶ Production ──▶ Agreement[] ──▶ Sponsor
     ──▶ Topic (categories)                            navigation only, never underwritten
     ──▶ Publishing identity                           attribution only, never underwritten
     ──▶ Contributor[]                                 public bylines (not staff users)
```

A story is attached to collections, never given a pasted sponsor line.

## Underwriting resolution (Built)

`src/lib/underwriting/resolve.ts`, pure. Input: a content item with the collections it belongs to and each
collection's agreements, plus a placement and a timestamp supplied by the caller. Output: the lines to show, the
overflow, and cache tags.

- Only fellowships, series and productions count. One line per agreement, however many routes reach it.
- Order: fellowship, then series, then production; then earlier start date; then id. Two lines inline at most;
  the rest go to the hub page.
- **Recognition** agreements are decided by the content's *publication date*: work published during the term
  carries the line forever; work before or after does not. **Campaign** agreements are decided by *now*.
- An agreement applies only to the formats and placements it names. Promo cards use the short form.
- A draft carries no recognition.

`load.ts` maps populated Payload documents onto this and treats an unpopulated relationship as absent.

**Cache invalidation (Built, verified against a production build):** articles are pre-rendered and refreshed by *path*. An
edit to an agreement, or to what a fellowship/series/production points at, runs `lib/underwriting/invalidate.ts` to
find every story and hub page it reaches (through the funded collections that carry the agreement) and
revalidates exactly those paths, so one edit updates every affected page and nothing else. The article page also
revalidates hourly (a campaign agreement starts and stops by date, and a *deleted* agreement can no longer name the
pages it reached). Hooks go through `src/lib/revalidate.ts`, which logs instead of throwing outside a Next request.
`pnpm smoke:agreement` runs the whole loop against a running production build.

**Pages must resolve acknowledgments server-side.** Agreements are not readable by the public, so a public read of a
story returns a fellowship whose `agreements` are bare ids. The article page therefore calls `getAcknowledgments`
(which reads with server access and returns only the approved line); a page that resolved from its own public read
would silently show no acknowledgment. An integration test pins that boundary.

## Staff identity and access (Partly built)

- **Built:** roles on `users` (`editor`, `publisher`, `administrator`, `sponsorship`, `membership`), mapped to
  permissions by `@wuwf/portal-contracts`. Collections check permissions, not role names. Nobody can grant
  themselves a role. The first user created in Payload is the break-glass administrator.
- **Built (package):** the identity token — HS256, algorithm fixed in code, issuer/audience/lifetime (≤120 s) and
  clock skew checked, a `jti` on every token.
- **Built (both halves):** the Portal's `/website` route mints a 60-second token (audited as `website.sso.opened`) and
  redirects to `/api/portal/sso` on the site. That route verifies it, **records the `jti` under a unique
  constraint and refuses any second use** (including simultaneous ones), syncs the account, and sets a signed
  HttpOnly session cookie (8 hours) that a custom Payload auth strategy accepts. Payload's own login stays for the
  break-glass administrator.
- **Linking rule:** a Portal identity is linked to a CMS account by the Portal's profile id, never by email. An
  existing unlinked account with the same email is not taken over; the sign-in is refused (403) for an
  administrator to resolve (change that account's email or remove it, then open the Website tool again; the refusal says so). The break-glass administrator is the one account that is
  deliberately never linked: it keeps its own roles and works without the Portal, and for the same reason it cannot write listening queries (the Portal needs a named person; the field says so). The staff list's "Portal profile" column
  shows which accounts are linked. Roles are replaced wholesale on every sign-in, so a role revoked in the Portal
  disappears at the next one.
- **Revocation:** a session issued before the user's `sessionsValidAfter` is dead. Logout sets it, and an
  administrator can set it to sign someone out everywhere. Access the Portal revokes otherwise lasts at most the
  8-hour session. An account with no roles cannot enter the admin.
- **Not yet done:** the tool is registered but disabled in the Portal until launch; no browser-level check has been
  made of the redirect between two real deployments.

## Contracts with the Portal

All typed in `packages/portal-contracts`, signed server to server, versioned (`x-wuwf-contract-version`), one
secret per channel and direction (≥32 characters). Requests are signed over version, method, path, timestamp and a
hash of the exact body; the window is 5 minutes.

| Channel | Direction | Status |
|---|---|---|
| Identity token | Portal → site | package and both routes built; not yet tried between two real deployments |
| Transcription request | site → Portal | Milestone 2; request/response types only (the shape of the returned transcript is not designed yet) |
| Traffic daypart names | shared vocabulary | specified |

There is **no Sourcework-to-CMS publish channel** (deferred by the owner, 2026-10-30; see `ROADMAP.md`). Its block schema
and messages were designed, built and then removed rather than left as dead code.

## Audience listening (Built through suite phase E; reports, phase F, are not)

Decided 2026-11-04: **listening belongs to the Portal; the site only presents it.** Campaigns, sessions,
conversations, queries, answers, consent, audio and staff review live in the Portal. The site has **no
listening collections** and stores no submission, consent record or audio.

`@wuwf/listening-core` holds the Portal's pure rules (ported, with their tests) so the site can show limits and
states exactly as the Portal enforces them. The call path: the browser talks to this site's server actions
and route handlers; those call the Portal's listening API with **signed requests that assert the subject**
(contract in `@wuwf/portal-contracts`, versioned). Audio goes straight to Portal storage through a signed
upload URL the Portal issues for the submission, with size and type enforced there. Rules carried from the
Portal and enforced by it: answers snapshot their question's wording and position; one in-progress
submission per participant per query and three in total; duration and size caps at completion; open/close
dates checked on every write; wording editable after responses exist, removal and reordering not.
Embedding the Portal's public page is a fallback, not the design.

## Membership and entitlements (Built; the sync is specified)

Entitlements (who holds which level, on which scope, from which source, with an expiry) are separate from
payment records; access checks read entitlements only. Until a sync from the membership database exists, staff
grant them by hand in Payload. Private feeds are per-person tokenized RSS per show, revocable by reset. The site is
not the ledger: gifts are made on WUWF's donation form with an attribution code. Never link an account to a donor
record on an email match alone.

## Identities that stay separate

Authentication (Supabase) · audience profile (this app, keyed to the Supabase user id; its table is reached only by the site's server, with no Data API access) · behavioral
analytics (consent-governed) · membership and giving (the membership database) · staff (Payload).

## Design system (Built as tokens)

`@wuwf/design-tokens` carries the WUWF Design System palette, type scale, spacing, radii and shadows, a CSS-variable
generator, scoped per-show theme overrides (values validated so a theme cannot break out of a declaration), and a
contrast helper whose tests pin the design system's own accessibility notes. The values must stay equal to the
Portal's `src/lib/design-tokens.ts`. The site's CSS variables (`tokens.css`, `pnpm generate:tokens`) and the admin theme are generated from it; a test fails when either is stale.

## Pages built from sections (Built through phase 7: the cleanup was done 2026-12-08)

An editor-composed page is a `pages` record with `template: sections` and an ordered `sections` blocks field, stored as one `jsonb` column (`blocksAsJSON`). The plan, its phases and the findings behind it are `PAGE-BLOCKS.md` and `ROADMAP.md` → *Phase 0 findings*; the rules are `CLAUDE.md` → *Pages and sections*.

| Piece | Where | State |
|---|---|---|
| Section blocks: definition, component, test, picker thumbnail, one registry entry each | `src/blocks/sections/` (`registry.ts`, `RenderSections.tsx`, `fields.ts`) | Built: the registry, the shared fields, shared parts, the 18-block library (phase 2), the five sponsor-only blocks (phase 3), the five giving-only blocks (phase 4), and in phase 5 the Broadcast schedule block, the shows source of List, and the five listens-only blocks |
| Page sets: theme, edit permission, sub-navigation, which set-only blocks are offered | `src/lib/page-sets/`, `access/pages.ts`, `hooks/enforcePageSet.ts` | Built; both sets' footer lines are wired (`components/Page/SetFooter.tsx`); a `noindex` page is left out of its set's strip |
| Page themes and tones: tokens in code, stylesheet generated, contrast tested | `src/lib/page-themes/`, `page-themes.css` | Built: the station theme and the three hub themes |
| The page, read by the catch-all route | `components/Page/SectionsPageView.tsx` | Built; reads the page record and the set's navigation, never the request |
| The data behind the Featured record, List, Dates and Credit blocks: pure shaping, specs and cached loaders | `src/lib/section-data/` | Built (phase 2) |
| The internal sample page: every block in every tone | `src/lib/sections-sample/`, `scripts/sections/seed-sample-page.ts` | Built; the sample page has not been written on staging (2026-12-08) |
| The sponsorship settings (prices, rates, contact, form choices, programs) and what reads them | `globals/SponsorshipSettings`, `lib/sponsorship/load.ts`, the five blocks under `blocks/sections/{RateEstimator,Packages,Carpool,OpenPrograms,InquiryForm}` | Built (phase 3) |
| The six sponsor pages, written from the old global once, by migration | `lib/sponsorship/to-sections.ts`, `migrations/20261119_050400_sponsor_pages.ts` | Built (phase 3); on staging (checked 2026-12-08) |
| The schedule, podcast directory and WUWF Listens pages, written once by migration; the Shared text global | `lib/station-pages`, `lib/listening/hub-pages.ts`, `globals/SharedText.ts`, `lib/shared-text`, `migrations/20261119_{233120,235000,235500}_*` | Built (phase 5); on staging (checked 2026-12-08) |
| The giving settings (levels, amounts, the donation form, contact, broker details) and what reads them | `globals/GivingSettings`, `lib/giving/load.ts`, the five blocks under `blocks/sections/{GiftCard,GivingLevels,WaysToGive,ThankYou,GivingContact}`; also read by the account page and the shows' support pages | Built (phase 4) |
| The four giving pages, written from the old global once, by migration; two are coded shells that hand their record the query | `lib/giving/to-sections.ts`, `migrations/20261119_223000_giving_pages_as_sections.ts`, `components/Page/SectionsRoute.tsx`, `app/(frontend)/support/{ways,thanks}` | Built (phase 4); on staging (checked 2026-12-08) |

A page's cache window is the route's 3600 seconds unless a block loads time-dependent data through `unstable_cache` with a shorter `revalidate`; saving a settings global or a page in a set refreshes, through cache tags, the pages that read it.

## Migrating from Grove, and body-block flexibility (Partly built; mostly Specified)

Source: the owner's memo *Grove to Payload: Archive Portability and Migration Feasibility* (2026-10-16). It
recommends **not committing to a replacement until a read-only proof of concept passes four gates** (completeness,
media, fidelity at 95% of sampled bodies, and NPR's written permission), and treating the new site as a pilot beside
Grove until then. This section is what the site does so it can take Grove's content without loss when that
happens. It is *not* a migration. No migration to production has run; a rehearsal imported 230 Grove stories with their files into staging (2026-11-03).

**The memo's own rank-8 risk is the one this site has to design for:** body fidelity loss (embeds, galleries, pull
quotes, inline images dropped in HTML conversion), likelihood High. Its mitigation is custom block mapping, and
**unmapped content preserved, never dropped**.

| | State |
|---|---|
| Story and page bodies are Lexical, which takes custom blocks (`BlocksFeature`); starter blocks Banner, Code, Media | Built |
| `legacy.legacyPath`, `legacy.groveId` (Grove's `contentId`, a UUID, distinct on all 305 real pages checked) and `legacy.nprId` on posts and pages, unique and indexed (stable identity; a re-run cannot duplicate); `legacy.modifiedAt` keeps Grove's modified date apart from this record's own `updatedAt`. Path and Grove id are write-once for staff | Built, tested |
| `source` on posts (`wuwf`, `npr`, `wire`): NPR and wire stories are not WUWF's to archive separately or alter | Field built; **read-only enforcement not built** |
| One unique, indexed `path` on stories and pages, resolved by one catch-all route (`app/(frontend)/[...path]`); a `sections` collection; a live address change leaves a permanent redirect | **Built, tested** (unit, integration, production-build smoke: `pnpm smoke:paths`) |
| Redirects plugin (from, to): editor-made redirects and the ones an address change leaves; the Grove import of exceptions is not built | Built (plugin); import not |
| Block inventory, tallied from Grove's JSON renderer output | **Done** (the census, `scripts/census`; `ROADMAP.md` → *Grove migration*) |
| Body blocks Gallery, Pull quote, Embed, Promo, Preserved HTML, from Brightspot's documentation (see the table below) | **Built and tested**; follows the census (media, gallery, pull quote, embed, audio, video, preserved HTML, widget, link line) |
| Converter: Grove renderer JSON → Payload (media upload, per-block converters, fidelity report), then migrate | **Built** (`src/lib/grove`; fidelity check `scripts/grove/check-fidelity.ts`); rehearsed on staging, not run on production |
| Timestamps preserved from the source, never import time; podcast feed URLs, GUIDs and enclosures preserved | Built (dates from Grove; the feed at the same address; the GUID is the Grove id). Whether those equal the GUIDs in Grove's live feeds is unchecked |
| CDS sync for NPR content (poll inbound, PUT outbound; NPR items read-only, re-pulled, never archived separately) | **Inbound poll, the `network-sources` / `network-items` collections and the admin queue built (2026-11-18)**; the story-body converter, publishing a network story and PUT outbound are not built (needs the site's CDS key). `ROADMAP.md` -> *Network content*; outbound (WUWF's stories to CDS) is built and switched off: `CDS-DISTRIBUTION.md` (2026-12-10) |
| **Story embeddings** (2026-11-13): one pgvector row per published WUWF story in `story_embeddings` (a plain table beside Payload's, declared through the adapter's schema hook, `on delete cascade`, HNSW cosine index), made by `lib/embeddings` from the title, dek, description and body (a members-only story from its title, dek and description only; NPR and wire stories never). Powers "Related stories" on the story page (nearest neighbours, a similarity floor, a small recency preference, at most two from one show) and a "similar topics" list on `/search`. The migration's vectorization step is `scripts/embeddings/backfill.ts` (`scripts/grove/IMPORT.md`, step 5) | **Built and tested; run on staging** (243 published stories, 230 of them migrated, 2026-11-18); production gets the backfill at launch |
| Semantic search: the visitor's search words are embedded by the provider (the Site settings switch "Find stories by meaning in search" plus a key), then matched to stored vectors; it supplements keyword search, never replaces it, and the site works with the provider down or unset | Built; the switch defaults to off. **It is on in staging** (since 2026-11-18), though staging has no privacy page yet |

**Body blocks.** *(2026-12-08: the census has since been run and the blocks follow it; the rows below are updated, and the paragraph keeps its first-guess history.)* The plan is that Payload has a block for everything Grove does, derived from a tally of Grove's JSON renderer output (owner decision, 2026-11-02; see `ROADMAP.md` → *Grove migration*, which also records what the first sample showed and the URL scheme). What follows is the first guess, from the rich-text elements Brightspot documents, and is **not** parity. Brightspot's docs could be read
only through search summaries (the pages themselves are blocked from the build sandbox), and Grove is a customised
instance whose Studio is behind a login, so this is a *documented-capability* inventory, not yet a *Grove-actually-uses*
inventory. Checking it takes about five minutes in Grove: open any story in the editor and list the large toolbar
buttons and the module picker.

| Brightspot element | Here | Notes |
|---|---|---|
| Image | Media block (starter), with caption and credit on the media | |
| Gallery (basic, advanced; list or grid) | **Gallery** block: title, grid or list, images with caption and credit | Dynamic galleries (by tag, date, site) not built |
| Pull quote (text, attribution, image) | **Pull quote** block | |
| Video | **Video** block (a file in the video library), or **Embed** (YouTube, Vimeo) | Grove video is embed-only (memo §C) |
| HTML embed, Iframe | **Embed** block: a URL plus an allowlist, never free HTML | Spotify, Apple Podcasts, SoundCloud built in; any other host must be approved in Site settings; https only; checked on save and on render |
| Promo | **Promo card** block: points at a story, page or fellowship, showing its current headline | |
| List, Video playlist | Not built | Lexical lists exist; a playlist is several embeds |
| Ad | **Deliberately not migrated** | No ads inside story text (site rule) |
| Audio player | **Audio** block, played through the site's one player | |
| Social posts | Link-only card (X, Facebook) in the **Embed** block | Their scripts track readers |
| Table | Kept as **Preserved HTML** | No table block |
| Anything unmappable | **Preserved HTML** block | Sanitized on save and on render; administrators only; see below |

**Preserved HTML is the one place the site renders HTML from a string.** `lib/sanitize.ts` keeps typographic structure
(paragraphs, headings, lists, quotes, tables, https images, links) and removes scripts, styles, frames, forms, handlers,
inline styles and any non-https image or `javascript:`/`data:` link. Verified in a browser against deliberately
hostile input: no script, frame, handler or `javascript:` link reached the page and no alert opened. Because
Payload does not apply a block's field-level access inside a rich-text field (found by test: an editor could write
it), the administrators-only rule is a document-level hook comparing the incoming body with the stored one
(`lib/legacy-html-guard.ts`); a save with no signed-in user (the importer) is allowed.

**Decisions the block set still needs (open):**

1. *Inventory first.* Which Grove components actually occur, in what share (memo §G samples about 100 items:
   10 with embeds or galleries, 10 podcast episodes, 10 events, 10 NPR-sourced, 10 older, 10 from the 2022 migration
   window, 10 with redirects). Building blocks before this is guessing. *(Done: the census; the blocks follow it.)*
2. *Raw-HTML fallback:* **decided and built** (sanitize allowlist, administrators only). What remains is how much of a
   typical old body falls into it; the fidelity gate measures that.
3. *Embeds:* **decided and built** (URL plus allowlist). What remains is which other hosts the archive actually uses,
   so they can be approved up front.
4. *URL scheme.* **Decided and built** (ROADMAP → *URL scheme*): Grove's exact path is stored once as `path` and
   never recomputed; new stories get `/{section}/{YYYY-MM-DD}/{slug}` (Central time) at first publish and keep it; a
   path is unique across stories and pages; a trailing slash 308s to the path. `legacy.legacyPath` is provenance and
   importer idempotency, not routing. Redirects exist only for an address a publisher deliberately changes and for
   justified syndicated exceptions.
5. *Pilot beside Grove vs. replace* is the owner's call, per the memo's gates. The site is built to run in parallel.

## Platform (Built on staging; production waits for launch)

Vercel (own project, root `apps/site`), Supabase (own project) for Postgres, Auth and Storage; Payload's storage
adapter against Supabase's S3-compatible endpoint, private buckets for audience audio. Analytics behind an
interface (`lib/analytics`); error reporting has no interface yet. The site must stay usable if analytics, sponsorship serving or personalization is
down; the site banner (an emergency or a notice, on the home page or every page) is a first-class state.
