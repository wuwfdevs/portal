import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { TEMPLATE_SET_IDS } from '../lib/page-sets/registry'
import { RECORD_FIELD } from '../lib/page-templates/record'
import { TEMPLATE_STARTERS } from '../lib/page-templates/starters'

/**
 * Templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates). The columns were added by the early-named `20261119_031426_page_template_columns` (the reason is there); this
 * migration carries the schema snapshot and writes each template set's starting template (`lib/page-templates/starters.ts`), published, where the set has none. A record with no
 * template and no page of its own keeps its coded page, so a database this has not reached draws exactly as before.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  for (const set of TEMPLATE_SET_IDS) {
    const existing = await payload.find({
      collection: 'pages',
      depth: 0,
      draft: true,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: { and: [{ pageSet: { equals: set } }, { [RECORD_FIELD[set]]: { exists: false } }] },
    })
    if (existing.docs.length > 0) continue
    const starter = TEMPLATE_STARTERS[set]
    await payload.create({
      collection: 'pages',
      data: { title: starter.title, slug: starter.slug, template: 'sections', pageSet: set, sections: starter.sections as never, _status: 'published' },
      depth: 0,
      overrideAccess: true,
      req,
      context: { disableRevalidate: true },
    })
  }
}

/** Removes the starters this wrote, by their slugs, if they are still templates. A template an editor made is left. */
export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  for (const set of TEMPLATE_SET_IDS) {
    await payload.delete({
      collection: 'pages',
      overrideAccess: true,
      req,
      context: { disableRevalidate: true },
      where: { and: [{ slug: { equals: TEMPLATE_STARTERS[set].slug } }, { pageSet: { equals: set } }, { [RECORD_FIELD[set]]: { exists: false } }] },
    })
  }
}
