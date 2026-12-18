import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Adds "Sports" (/sports, WUWF Sports) to the header as its own link, just before About, so the pages have a way in from the main navigation.
 *
 * Only where the header has the starting menus the starting-menus migration seeded (its About menu is the anchor): a header an editor has rebuilt is
 * theirs, and the link is theirs to place in Site settings → Header. Skipped when the header already links to /sports. The row's id starts "start-",
 * like the others, so `down` removes exactly it and puts About back where it was.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  const about = (await db.execute(sql`SELECT "_order", "_parent_id" FROM "header_nav_items" WHERE "id" = 'start-menu-about' LIMIT 1;`)) as { rows?: { _order: number; _parent_id: number }[] }
  const anchor = about.rows?.[0]
  if (!anchor) return
  const already = (await db.execute(sql`SELECT 1 FROM "header_nav_items" WHERE "_parent_id" = ${anchor._parent_id} AND "link_url" = '/sports' LIMIT 1;`)) as { rows?: unknown[] }
  if (already.rows?.length) return
  await db.execute(sql`UPDATE "header_nav_items" SET "_order" = "_order" + 1 WHERE "_parent_id" = ${anchor._parent_id} AND "_order" >= ${anchor._order};`)
  await db.execute(sql`
    INSERT INTO "header_nav_items" ("_order", "_parent_id", "id", "kind", "link_type", "link_new_tab", "link_url", "link_label")
    VALUES (${anchor._order}, ${anchor._parent_id}, 'start-link-sports', 'link', 'custom', false, '/sports', 'Sports')
    ON CONFLICT ("id") DO NOTHING;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  const row = (await db.execute(sql`SELECT "_order", "_parent_id" FROM "header_nav_items" WHERE "id" = 'start-link-sports' LIMIT 1;`)) as { rows?: { _order: number; _parent_id: number }[] }
  const at = row.rows?.[0]
  if (!at) return
  await db.execute(sql`DELETE FROM "header_nav_items" WHERE "id" = 'start-link-sports';`)
  await db.execute(sql`UPDATE "header_nav_items" SET "_order" = "_order" - 1 WHERE "_parent_id" = ${at._parent_id} AND "_order" > ${at._order};`)
}
