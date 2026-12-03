// Rolls up past days for the Analytics screens (`ANALYTICS.md`, "Rollup"): the nightly job's work, for a range of days at once.
//
//   pnpm analytics:backfill --from 2026-12-01 --to 2026-12-07                 # DRY RUN (default): which days it would roll up, nothing asked or written
//   pnpm analytics:backfill --from 2026-12-01 --to 2026-12-07 --apply         # roll them up (days already rolled up are skipped)
//   pnpm analytics:backfill --from 2026-12-01 --to 2026-12-07 --apply --redo  # roll them up again, replacing them
//   --env preview         staging's events instead of the public site's (default production)
//   --production          allow the production database (refused without it)
//   --local-rehearsal     allow a scratch database on this machine
//
// Days run oldest first, one at a time, a few seconds apart (PostHog limits queries per hour), so each day's surge flag sees the days before
// it. A failed day stops the run with nothing written for that day; run it again to carry on. Needs POSTHOG_PERSONAL_API_KEY and
// POSTHOG_PROJECT_ID. Days before PostHog started have no events: use the Chartbeat import (`chartbeat-import.ts`) for those.

import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })
dotenv.config()

const args = process.argv.slice(2)
const flag = (n: string) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1] ?? ''] : []))[0]
const has = (n: string) => args.includes(`--${n}`)

const { daysBetween, isDay, stationYesterday } = await import('../../src/lib/analytics-rollup/days')
const from = flag('from')
const to = flag('to') ?? stationYesterday(new Date())
if (!isDay(from) || !isDay(to) || from > to) throw new Error('Give --from YYYY-MM-DD (and optionally --to YYYY-MM-DD, default yesterday), from no later than to.')
if (to > stationYesterday(new Date())) throw new Error('--to must be a finished day (yesterday or earlier, station time).')
const environment = flag('env') ?? 'production'
if (environment !== 'production' && environment !== 'preview') throw new Error('--env is production or preview.')

const { checkSiteDatabase } = await import('../../src/lib/assets/staging-guard')
const guard = checkSiteDatabase(process.env.DATABASE_URL, { allowLocal: has('local-rehearsal'), allowProduction: has('production') })
if (!guard.ok) throw new Error(`Refusing to run: ${guard.reason}`)
if (guard.where !== 'this machine' && process.env.NODE_ENV !== 'production') throw new Error('Refusing to run against a hosted database without NODE_ENV=production (development mode would push schema changes to it).')

const { posthogReadConfig } = await import('../../src/lib/audience-report/posthog-api')
const posthog = posthogReadConfig()
if (has('apply') && !posthog) throw new Error('POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID are not set.')

const { getPayload } = await import('payload')
const config = (await import('../../src/payload.config')).default
const payload = await getPayload({ config })
const { rolledUpDays } = await import('../../src/lib/analytics-rollup/store')
const { rollupDay } = await import('../../src/lib/analytics-rollup/run')

const days = daysBetween(from, to)
const done = has('redo') ? new Set<string>() : await rolledUpDays(payload, environment, from, to)
const todo = days.filter((d) => !done.has(d))
console.log(`database: ${guard.where}; environment: ${environment}; ${days.length} days, ${done.size} already rolled up, ${todo.length} to do${has('apply') ? '' : '   (DRY RUN: add --apply)'}`)

if (has('apply') && posthog) {
  for (const [i, day] of todo.entries()) {
    const s = await rollupDay(payload, { day, environment, posthog })
    console.log(`${day}: ${s.contentRows} content rows, ${s.siteRows} site rows, ${s.supportRows} support rows, ${s.visitRows} visit rows, ${s.pageRows} page rows${s.surge ? ', SURGE' : ''}${s.truncated.length ? `, cut by the row limit: ${s.truncated.join(', ')}` : ''}`)
    if (i < todo.length - 1) await new Promise((r) => setTimeout(r, 3_000))
  }
}
process.exit(0)
