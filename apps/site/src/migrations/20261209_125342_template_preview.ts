import { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'

/**
 * The schema snapshot for a template's preview record (`pages.preview_*_id`). The columns, keys and indexes are written by the early
 * `20261119_031426_page_template_preview_columns` (see why there), so this migration has nothing left to do; it exists so the next
 * `migrate:create` diffs against a snapshot that has them.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
