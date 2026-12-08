// Reads the retired hub globals and Listen live's old "other ways to listen" rows with SQL, for the data migrations that wrote pages from
// them. Phase 7 of PAGE-BLOCKS.md (2026-12-08) dropped those globals and the field from the config, so a migration can no longer read them
// through the Local API; their tables still exist at that point in the history (the drop is a later migration). Used only by migrations.
import { sql } from '@payloadcms/db-postgres'
import type { MigrateUpArgs } from '@payloadcms/db-postgres'

type Db = MigrateUpArgs['db']
type Row = Record<string, unknown>

async function rows(db: Db, query: ReturnType<typeof sql>): Promise<Row[]> {
  const result = (await db.execute(query)) as unknown as { rows?: Row[] }
  return result.rows ?? []
}

async function exists(db: Db, table: string): Promise<boolean> {
  const [row] = await rows(db, sql`SELECT to_regclass(${`public.${table}`}) IS NOT NULL AS "found"`)
  return row?.found === true
}

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null)

export type LegacyUnearthingHub = { dateline: string | null; about: string | null }

export async function readUnearthingHub(db: Db): Promise<LegacyUnearthingHub | null> {
  if (!(await exists(db, 'unearthing_hub'))) return null
  const [hub] = await rows(db, sql`SELECT "dateline", "about" FROM "unearthing_hub" ORDER BY "id" LIMIT 1`)
  return hub ? { dateline: str(hub.dateline), about: str(hub.about) } : null
}

export type LegacyRadioLiveHub = {
  production: number | null
  tagline: string | null
  heroPhoto: number | null
  host: { kicker: string | null; heading: string | null; text: string | null; portrait: number | null; href: string | null }
  encores: { heading: string | null; text: string | null; linkLabel: string | null; href: string | null }
  support: { heading: string | null; text: string | null; note: string | null }
  membership: { heading: string | null; text: string | null; contactName: string | null; contactEmail: string | null; contactPhone: string | null; href: string | null }
}

export async function readRadioLiveHub(db: Db): Promise<LegacyRadioLiveHub | null> {
  if (!(await exists(db, 'radiolive_hub'))) return null
  const [h] = await rows(db, sql`SELECT * FROM "radiolive_hub" ORDER BY "id" LIMIT 1`)
  if (!h) return null
  return {
    production: num(h.production_id),
    tagline: str(h.tagline),
    heroPhoto: num(h.hero_photo_id),
    host: { kicker: str(h.host_kicker), heading: str(h.host_heading), text: str(h.host_text), portrait: num(h.host_portrait_id), href: str(h.host_href) },
    encores: { heading: str(h.encores_heading), text: str(h.encores_text), linkLabel: str(h.encores_link_label), href: str(h.encores_href) },
    support: { heading: str(h.support_heading), text: str(h.support_text), note: str(h.support_note) },
    membership: {
      heading: str(h.membership_heading),
      text: str(h.membership_text),
      contactName: str(h.membership_contact_name),
      contactEmail: str(h.membership_contact_email),
      contactPhone: str(h.membership_contact_phone),
      href: str(h.membership_href),
    },
  }
}

export type LegacyVoyagerHub = {
  identity: number | null
  tagline: string | null
  featured: number | null
  podcast: number | null
  join: { heading: string | null; text: string | null; href: string | null }
  footnote: string | null
  sections: { id: number; title: string; slug: string | null }[]
  staff: { role: string | null; person: { name: string; title: string | null; photo: number | null } | null }[]
}

export async function readVoyagerHub(db: Db): Promise<LegacyVoyagerHub | null> {
  if (!(await exists(db, 'voyager_hub'))) return null
  const [h] = await rows(db, sql`SELECT * FROM "voyager_hub" ORDER BY "id" LIMIT 1`)
  if (!h) return null
  const sections = await rows(
    db,
    sql`SELECT s."id", s."title", s."slug" FROM "voyager_hub_rels" r JOIN "sections" s ON s."id" = r."sections_id"
        WHERE r."parent_id" = ${h.id} AND r."path" = 'sections' ORDER BY r."order"`,
  )
  const staff = await rows(
    db,
    sql`SELECT m."role", c."name", c."title", c."photo_id" FROM "voyager_hub_staff" m LEFT JOIN "contributors" c ON c."id" = m."person_id"
        WHERE m."_parent_id" = ${h.id} ORDER BY m."_order"`,
  )
  return {
    identity: num(h.identity_id),
    tagline: str(h.tagline),
    featured: num(h.featured_id),
    podcast: num(h.podcast_id),
    join: { heading: str(h.join_heading), text: str(h.join_text), href: str(h.join_href) },
    footnote: str(h.footnote),
    sections: sections.flatMap((s) => (num(s.id) !== null ? [{ id: num(s.id)!, title: str(s.title) ?? '', slug: str(s.slug) }] : [])),
    staff: staff.map((m) => ({ role: str(m.role), person: typeof m.name === 'string' ? { name: m.name, title: str(m.title), photo: num(m.photo_id) } : null })),
  }
}

export type LegacyOtherWay = { id: string; title: string | null; text: string | null; linkLabel: string | null; linkUrl: string | null }

/** Listen live's "other ways to listen" cards, as the schedule page was written from them (the field was dropped in phase 7). */
export async function readListenLiveOtherWays(db: Db): Promise<LegacyOtherWay[]> {
  if (!(await exists(db, 'listen_live_other_ways'))) return []
  const found = await rows(db, sql`SELECT "id", "title", "text", "link_label", "link_url" FROM "listen_live_other_ways" ORDER BY "_order"`)
  return found.map((w) => ({ id: String(w.id), title: str(w.title), text: str(w.text), linkLabel: str(w.link_label), linkUrl: str(w.link_url) }))
}
