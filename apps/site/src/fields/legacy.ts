import type { Field } from 'payload'

/**
 * The migration's record (the `legacy` group: Grove's path and ids), as one closed sidebar box at the bottom of an edit screen. It is shown only
 * when the record holds something, so a new record has no empty box asking to be filled. The box is presentational: the group's name and its
 * fields' stored paths are those of the collection, unchanged.
 */
export const hasLegacy = (data: unknown): boolean => {
  const legacy = (data as { legacy?: Record<string, unknown> | null } | null | undefined)?.legacy
  return Boolean(legacy && Object.values(legacy).some((v) => v !== null && v !== undefined && v !== '' && v !== false))
}

export const legacyBox = (fields: Field[], description = 'Set by the migration. Leave empty for new work.'): Field => ({
  type: 'collapsible',
  label: 'From Grove',
  admin: { position: 'sidebar', initCollapsed: true, condition: (data) => hasLegacy(data) },
  fields: [{ name: 'legacy', type: 'group', label: false, admin: { description }, fields }],
})
