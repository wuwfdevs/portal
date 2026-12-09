import type { TemplateSetId } from '@/lib/page-sets/registry'

import { RECORD_LIST_SLUG } from './record'

/**
 * The template each template set starts with (owner, 2026-12-08; the design canvas, boards 29a to 29e). Written once by the migration `20261209_041205_page_templates` on a
 * database with none, and from then on the editors' to change: a publisher arranges the sections around the Record list, and a record gets a page of its own when it needs one.
 * The head (title, picture, funder line) is the record's and is not a section. Show and fellowship pages carry no sponsor band (owner, 2026-12-09: their funders are credited there).
 */
export interface TemplateStarter {
  title: string
  slug: string
  sections: Array<Record<string, unknown> & { id: string; blockType: string }>
}

const list = (set: TemplateSetId) => ({ id: `${set}-template-list`, blockType: RECORD_LIST_SLUG, hidden: false, tone: 'plain' })
const support = (set: TemplateSetId, title: string) => ({
  id: `${set}-template-support`,
  blockType: 'sectionSupport',
  hidden: false,
  tone: 'grey',
  heading: { title },
  note: 'Opens WUWF\'s donation form.',
})

export const TEMPLATE_STARTERS: Readonly<Record<TemplateSetId, TemplateStarter>> = {
  section: { title: 'Section page template', slug: 'template-section', sections: [list('section'), support('section', 'Local reporting depends on you')] },
  topic: { title: 'Topic page template', slug: 'template-topic', sections: [list('topic'), support('topic', 'Keep this reporting going')] },
  person: { title: 'Person page template', slug: 'template-person', sections: [list('person')] },
  show: { title: 'Show page template', slug: 'template-show', sections: [list('show'), support('show', 'Support this show')] },
  fellowship: { title: 'Fellowship page template', slug: 'template-fellowship', sections: [list('fellowship')] },
}
