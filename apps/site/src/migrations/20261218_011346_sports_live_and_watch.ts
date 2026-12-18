import { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-postgres'

/**
 * The schema snapshot for WUWF Sports, part two (`game_updates`, and `clips.game` and `clips.team`). The DDL is in `20261119_031425_sports_live_and_watch_ddl`, which sorts before every migration
 * that writes through the Local API (CLAUDE.md, "Database"); this file changes nothing and exists so the next `migrate:create` diffs against a snapshot that has them.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
