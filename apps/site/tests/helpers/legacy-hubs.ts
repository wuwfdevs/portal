// The retired hub globals' tables, for the tests of the migrations that wrote pages from them. Phase 7 of PAGE-BLOCKS.md (2026-12-08) dropped
// those globals, so the test database (built from the config) no longer has their tables; a migration reads them with SQL
// (`src/lib/legacy-hubs/read.ts`), as it does at that point of a real history. Each test makes only the columns the readers use, writes one
// row, and drops the tables afterwards (the test files run one at a time, and Payload's schema push must not find a table it does not know).
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

type Value = string | number | null

const db = (payload: Payload) => (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle

const COLUMNS = {
  radiolive_hub: [
    'production_id integer', 'tagline varchar', 'hero_photo_id integer',
    'host_kicker varchar', 'host_heading varchar', 'host_text varchar', 'host_portrait_id integer', 'host_href varchar',
    'encores_heading varchar', 'encores_text varchar', 'encores_link_label varchar', 'encores_href varchar',
    'support_heading varchar', 'support_text varchar', 'support_note varchar',
    'membership_heading varchar', 'membership_text varchar', 'membership_contact_name varchar', 'membership_contact_email varchar', 'membership_contact_phone varchar', 'membership_href varchar',
  ],
  unearthing_hub: ['production_id integer', 'dateline varchar', 'about varchar'],
  voyager_hub: ['identity_id integer', 'tagline varchar', 'featured_id integer', 'podcast_id integer', 'join_heading varchar', 'join_text varchar', 'join_href varchar', 'footnote varchar'],
} as const

export type LegacyHub = keyof typeof COLUMNS

/** Makes the hub's table (empty), and for the Voyager its sections and staff tables. */
export async function makeLegacyHub(payload: Payload, hub: LegacyHub): Promise<void> {
  await dropLegacyHub(payload, hub)
  await db(payload).execute(sql.raw(`CREATE TABLE "${hub}" ("id" serial PRIMARY KEY, ${COLUMNS[hub].map((c) => `"${c.split(' ')[0]}" ${c.split(' ')[1]}`).join(', ')})`))
  if (hub === 'voyager_hub') {
    await db(payload).execute(sql.raw(`CREATE TABLE "voyager_hub_rels" ("id" serial PRIMARY KEY, "order" integer, "parent_id" integer, "path" varchar, "sections_id" integer)`))
    await db(payload).execute(sql.raw(`CREATE TABLE "voyager_hub_staff" ("_order" integer, "_parent_id" integer, "id" varchar PRIMARY KEY, "person_id" integer, "role" varchar)`))
  }
}

export async function dropLegacyHub(payload: Payload, hub: LegacyHub): Promise<void> {
  for (const table of hub === 'voyager_hub' ? ['voyager_hub_staff', 'voyager_hub_rels', hub] : [hub]) await db(payload).execute(sql.raw(`DROP TABLE IF EXISTS "${table}"`))
}

/** Replaces the hub's one row with these column values (snake_case, as the table has them); the Voyager's sections and staff with these. */
export async function setLegacyHub(
  payload: Payload,
  hub: LegacyHub,
  values: Record<string, Value>,
  voyager?: { sections?: number[]; staff?: Array<{ person: number; role: string | null }> },
): Promise<void> {
  const d = db(payload)
  if (hub === 'voyager_hub') {
    await d.execute(sql`DELETE FROM "voyager_hub_rels"`)
    await d.execute(sql`DELETE FROM "voyager_hub_staff"`)
  }
  await d.execute(sql.raw(`DELETE FROM "${hub}"`))
  const names = Object.keys(values)
  const allowed = new Set(COLUMNS[hub].map((c) => c.split(' ')[0]))
  for (const n of names) if (!allowed.has(n)) throw new Error(`${hub} has no column ${n} here`)
  const cols = ['id', ...names].map((n) => `"${n}"`).join(', ')
  await d.execute(sql`INSERT INTO ${sql.raw(`"${hub}" (${cols})`)} VALUES (1${sql.join(names.map((n) => sql`, ${values[n]}`), sql``)})`)
  for (const [i, id] of (voyager?.sections ?? []).entries()) await d.execute(sql`INSERT INTO "voyager_hub_rels" ("order", "parent_id", "path", "sections_id") VALUES (${i + 1}, 1, 'sections', ${id})`)
  for (const [i, m] of (voyager?.staff ?? []).entries()) await d.execute(sql`INSERT INTO "voyager_hub_staff" ("_order", "_parent_id", "id", "person_id", "role") VALUES (${i + 1}, 1, ${`s${i}`}, ${m.person}, ${m.role})`)
}
