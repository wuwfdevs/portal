import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

import { TEMPLATE_SET_IDS, isTemplateSetId } from '../lib/page-sets/registry'
import { templateToBoards } from '../lib/page-templates/to-boards'

/**
 * Templates to the boards (owner, 2026-12-09; the templates canvas, boards 29a to 29f). The template now draws the record's list itself, so the Record list block is retired:
 * every page in a template set loses it, a section's or topic's sections after it move below the list (`sectionsBelow`), and a starter nobody has changed becomes the new
 * starter (`lib/page-templates/starters.ts`: "Section template", the show's latest episode, episodes and support ask). The pure rule is `templateToBoards`.
 *
 * The columns were added by the early-named `20261119_031426_page_template_sections_below` (the reason is there); this carries the schema snapshot. It writes the jsonb
 * columns of the pages and every version row directly, never through the Local API (which would merge a removed block back from the stored one; CLAUDE.md, "A migration that
 * rewrites a blocks field").
 */

type PageRow = { id: number; page_set: string; has_record: boolean; slug: string | null; title: string | null; sections: unknown; sections_below: unknown }

const asList = (v: unknown) => (Array.isArray(v) ? (v as Array<Record<string, unknown>>) : null)

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const sets = sql.join(TEMPLATE_SET_IDS.map((s) => sql`${s}`), sql`, `)
  const pages = await db.execute(sql`
    SELECT id, page_set::text AS page_set,
      (section_id IS NOT NULL OR topic_id IS NOT NULL OR person_id IS NOT NULL OR fellowship_id IS NOT NULL OR (page_set::text = 'show' AND show_id IS NOT NULL)) AS has_record,
      slug, title, sections, sections_below
    FROM pages WHERE page_set::text IN (${sets})`)
  for (const row of pages.rows as PageRow[]) {
    if (!isTemplateSetId(row.page_set)) continue
    const before = { set: row.page_set, hasRecord: row.has_record, slug: row.slug, title: row.title, sections: asList(row.sections), sectionsBelow: asList(row.sections_below) }
    const after = templateToBoards(before)
    if (after === before) continue
    await db.execute(sql`
      UPDATE pages SET title = ${after.title}, sections = ${JSON.stringify(after.sections ?? [])}::jsonb, sections_below = ${JSON.stringify(after.sectionsBelow ?? [])}::jsonb
      WHERE id = ${row.id}`)
  }

  const versions = await db.execute(sql`
    SELECT id, version_page_set::text AS page_set,
      (version_section_id IS NOT NULL OR version_topic_id IS NOT NULL OR version_person_id IS NOT NULL OR version_fellowship_id IS NOT NULL
        OR (version_page_set::text = 'show' AND version_show_id IS NOT NULL)) AS has_record,
      version_slug AS slug, version_title AS title, version_sections AS sections, version_sections_below AS sections_below
    FROM _pages_v WHERE version_page_set::text IN (${sets})`)
  for (const row of versions.rows as PageRow[]) {
    if (!isTemplateSetId(row.page_set)) continue
    const before = { set: row.page_set, hasRecord: row.has_record, slug: row.slug, title: row.title, sections: asList(row.sections), sectionsBelow: asList(row.sections_below) }
    const after = templateToBoards(before)
    if (after === before) continue
    await db.execute(sql`
      UPDATE _pages_v SET version_title = ${after.title}, version_sections = ${JSON.stringify(after.sections ?? [])}::jsonb,
        version_sections_below = ${JSON.stringify(after.sectionsBelow ?? [])}::jsonb
      WHERE id = ${row.id}`)
  }
}

/** The Record list block no longer exists, so its sections cannot be put back; the columns stay (the early migration's `down` drops them). */
export async function down(_args: MigrateDownArgs): Promise<void> {}
