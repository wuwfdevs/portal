# WUWF.org — the public site

The public website and CMS of WUWF Public Media, replacing the Grove platform. One Next.js app: Payload CMS
(admin, content model, API) and the public frontend live together. Built on Payload's Website template at
the **v3.92.1 release tag**.

Read first: `CLAUDE.md` (rules and decisions), `ROADMAP.md` (what is done, what is next, what went wrong
before), `ARCHITECTURE.md` (how it fits together), `ANALYTICS.md` (the event spec). Repository-wide rules
are in the root `CLAUDE.md`.

## Status

Milestone 1 is in progress. See `ROADMAP.md` for the exact state. In short: the content model, staff roles,
underwriting resolution and the shared packages are built and tested; the public pages, listening flow,
sign-in with the Portal, public accounts and analytics are not yet.

## Requirements

- **Node ^22.23.4 or >=24.22.1** (Payload 3.92's own requirement; pnpm warns on anything older).
- **pnpm 10** (the version is pinned in the root `package.json`; use Corepack).
- **PostgreSQL 16 or newer with the pgvector extension** — via Docker (`pnpm db:up`, which uses the `pgvector/pgvector` image) or any local server that has pgvector installed (story embeddings need the `vector` type; `payload migrate` creates the extension).

## Run it locally

From the repository root:

```bash
pnpm install
cd apps/site
cp .env.example .env.local     # then set PAYLOAD_SECRET (openssl rand -hex 32)
pnpm db:up                     # Postgres 16 on localhost:5433 (docker compose)
pnpm dev                       # http://localhost:3000, admin at /admin
```

The first user you create at `/admin` becomes the **local break-glass administrator** and is given every role.
**Create it before anyone signs in from the Portal**: once any account exists, Payload no longer offers the
"create first user" screen. Everyone else is provisioned when they open the Website tool in the Portal (a Portal administrator grants it first).
Give the break-glass account its own address, never a person's Portal email: it is not linked to the Portal on purpose (a Portal sign-in would
replace its roles), and a Portal sign-in with an email it already holds is refused.

No production credentials are needed. Without Docker, point `DATABASE_URL` at any local Postgres that has pgvector (on Debian or Ubuntu: `apt install postgresql-<version>-pgvector`). An existing local database made from the old image (`postgres:17-alpine`) has no pgvector: run `pnpm db:down`, remove the `site-db` volume, and `pnpm db:up` again, or install pgvector into it.

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | This app's own Postgres. Locally the compose database; hosted, the site's **own** Supabase project (use the pooled connection on Vercel). Never the Portal's projects. |
| `PAYLOAD_SECRET` | Encrypts Payload sessions. At least 32 random characters. |
| `NEXT_PUBLIC_SERVER_URL` | Public origin, no trailing slash. Used for links, CORS and previews. |
| `CRON_SECRET` | Authenticates scheduled-job requests. |
| `PREVIEW_SECRET` | Validates draft preview requests. |
| `PORTAL_IDENTITY_SECRET` | Verifies the Portal's staff sign-in token. Must equal the Portal's `WEBSITE_IDENTITY_SECRET`; at least 32 characters; used for this channel only. |
| `PORTAL_ORIGIN` | The Portal's address (scheme and host only, no trailing slash; https, or http for localhost), where the listening pages send their signed requests. Server only. |
| `PORTAL_LISTENING_SECRET` | Signs the listening requests. Must equal the Portal's `LISTENING_SIGNING_SECRET`; at least 32 characters; used for this channel only; a different value per environment. Either listening variable missing means the pages say listening is not set up and send nothing. |
| `PORTAL_STAFF_ACTIONS_SECRET` | Signs what the site does on behalf of a named staff member: today, writing and opening a listening question from the block editor. Must equal the Portal's `STAFF_ACTIONS_SECRET`; at least 32 characters; one secret for every staff action; never the listening or identity secret; a different value per environment. Missing means the field says writing questions here is not set up, and choosing a question by pasting its code still works. |
| `TEST_DATABASE_URL` | Optional. Integration tests default to `wuwf_site_test` on localhost and **refuse any non-local host**. |

Variables for the Portal contracts (signing secrets, one per channel and direction, each at least 32
characters) are listed above. Audience sign-in uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; the claim email
needs `RESEND_API_KEY` and `RESEND_FROM_EMAIL`; object storage needs the `S3_*` values (`ROADMAP.md`, *Phase 7* and *Launch*).

## Commands

| Command | |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm typecheck` | `tsc --noEmit` (strict) |
| `pnpm lint` | ESLint (5 known errors in starter components; see `ROADMAP.md`) |
| `pnpm test:int` | Vitest: unit tests in `src/**/*.test.ts` and integration tests in `tests/int` |
| `pnpm test:e2e` | Playwright (the starter's tests; ours are not written yet) |
| `pnpm generate:types` | Regenerate `src/payload-types.ts` after changing a collection |
| `pnpm generate:tokens` | Regenerate `src/app/(frontend)/tokens.css` from `@wuwf/design-tokens` (a test fails if it is stale) |
| `pnpm verify:migrations` | Fails if the committed migrations do not produce the schema the config describes (builds a scratch DB; local only) |
| `pnpm smoke:agreement` | Against a running **production build**: sign in through the real Portal route, edit the agreement, confirm the cached story updates (localhost only) |
| `pnpm seed:demo` | Load the Coastal Futures / Example Foundation demonstration into a **local** database (idempotent; refuses any other host) |
| `pnpm generate:importmap` | Regenerate the admin import map after adding a custom component |
| `pnpm payload migrate:create <name>` | Create a migration from the current config |
| `pnpm payload migrate` | Apply committed migrations |
| `pnpm db:up` / `pnpm db:down` | Start / stop the local Postgres |

After changing a collection: `generate:types`, `generate:importmap`, `migrate:create`, and commit all three.

## Database

PostgreSQL through `@payloadcms/db-postgres`. In development Payload **pushes** schema changes to the local
database. In production it runs **only committed migrations** in `src/migrations`. A migration is not done
until it has been applied to an empty database and the result compared with the push (the initial one was:
671 columns, 379 indexes, 127 foreign keys, identical). Never run a destructive operation without being asked.

## Tests

- **Unit** (pure logic, no database): underwriting resolution, the Payload-to-resolver mapper, slug helpers.
- **Integration** (`tests/int`): Payload's Local API against a real Postgres, covering the Coastal Futures /
  Example Foundation scenario and access control (the public cannot read agreements, sponsors or users;
  drafts stay hidden; nobody can grant themselves a role). They create and delete their own rows.
- The shared packages under `packages/` carry their own tests (`pnpm test:packages` from the root).

## Deployment

Its own Vercel project with **Root Directory `apps/site`**, its own Supabase project, and Node pinned to a
version Payload supports. Production runs committed migrations before the new build takes traffic. This has
not been deployed yet. Do not deploy to production, create paid services or send live communications without
authorization.
