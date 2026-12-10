import { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'

/**
 * The schema snapshot for sharing with public radio (the story's Distribution group, `editorial_modified_at`, `cds_deliveries`, the rights
 * fields, the two NPR crops, the Site settings for sending and the job concurrency key). The DDL is in `20261119_031424_cds_outbound_columns`,
 * which sorts before every migration that reads or writes through the Local API (CLAUDE.md, "Database"); this file changes nothing and exists
 * so the next `migrate:create` diffs against a snapshot that has them.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
