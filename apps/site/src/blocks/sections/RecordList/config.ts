import { defineSection, sectionFields } from '../fields'

/**
 * Record list: the stories of the section, topic or person the page is drawn for, a show's episodes, or a fellowship's work (`PAGE-BLOCKS.md` → Templates). Offered only to the
 * template sets, and a page in one of them must show exactly one (`hooks/recordPage.ts`), so a template can never lose its record's stories. Nothing is typed in it but an optional
 * heading: what it lists comes from the record at the address (`SectionContext.record`). On a section's, topic's or person's first page it draws the sponsor band the set owns after
 * its first rows; it always draws on the page's own ground, whatever tone is chosen, because its cards and the band are made for it.
 */
export const RecordList = defineSection({
  slug: 'sectionRecordList',
  singular: 'Record list',
  plural: 'Record lists',
  group: 'Collections',
  fields: sectionFields({ own: [] }),
})
