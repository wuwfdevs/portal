import { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'

/**
 * The schema snapshot for WUWF Sports (`teams`, `games`, `standings`, and `posts.game` and `posts.team`). The DDL is in `20261119_031425_sports_data_model_ddl`, which sorts before every migration
 * that writes stories through the Local API (CLAUDE.md, "Database"); this file changes nothing and exists so the next `migrate:create` diffs against a snapshot that has them.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
