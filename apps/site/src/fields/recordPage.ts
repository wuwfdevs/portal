import type { Field } from 'payload'

import type { TemplateSetId } from '@/lib/page-sets/registry'

/**
 * "Page" on a section, topic, person, show or fellowship: which page draws it (its set's template, its own page, a show's home page elsewhere, or its own design), with a link
 * to that page and "Give it its own page"; in the list, the same as a column (`components/admin/Templates/RecordPage`). Stores nothing.
 */
export const recordPageField = (set: TemplateSetId): Field => ({
  name: 'recordPage',
  type: 'ui',
  label: 'Page',
  admin: {
    position: 'sidebar',
    components: {
      Field: { path: '@/components/admin/Templates/RecordPage#RecordPageBox', clientProps: { set } },
      Cell: { path: '@/components/admin/Templates/RecordPage#RecordPageCell', clientProps: { set } },
    },
  },
})
