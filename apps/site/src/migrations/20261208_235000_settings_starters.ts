import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { GIVING_SETTINGS_STARTER } from '../lib/giving/settings-starter'
import { SPONSORSHIP_SETTINGS_STARTER } from '../lib/sponsorship/settings-starter'

/**
 * Fills the Sponsorship settings and the Giving settings with their starting values where they are empty (a new station, production at launch).
 * Until phase 7 of PAGE-BLOCKS.md (2026-12-08) these came from the old page globals, copied in SQL by `sponsorship_settings` and `giving_settings`
 * from what `sponsorship_copy` and `giving_form_addresses` had written there; those writes went with the globals, so this writes the same values
 * (`lib/sponsorship/settings-starter.ts`, `lib/giving/settings-starter.ts`). A settings global that has a phone number already (staging, or any
 * database an editor has used) is left exactly as it is. Through the Local API, so every array row gets its id: a later change to either global's
 * columns needs its DDL to sort before this (CLAUDE.md, "Database"), and `pnpm verify:migrations` says so.
 *
 * `down` does nothing: the values are the admin's once written.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const context = { disableRevalidate: true }
  const sponsorship = await payload.findGlobal({ slug: 'sponsorship-settings', depth: 0, overrideAccess: true, req })
  if (!sponsorship?.phone) await payload.updateGlobal({ slug: 'sponsorship-settings', data: SPONSORSHIP_SETTINGS_STARTER as never, overrideAccess: true, req, context })
  const giving = await payload.findGlobal({ slug: 'giving-settings', depth: 0, overrideAccess: true, req })
  if (!giving?.phone) await payload.updateGlobal({ slug: 'giving-settings', data: GIVING_SETTINGS_STARTER as never, overrideAccess: true, req, context })
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Nothing to undo: see above.
}
