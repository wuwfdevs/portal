import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Carries the schema snapshot for a show's podcast feed settings. The columns themselves are added by the early-named
 * `20261119_031425_production_feed_columns` (see its comment), so this changes nothing.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
