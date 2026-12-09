import type { TemplateSetId } from '@/lib/page-sets/registry'

import { TEMPLATE_LABEL } from './arrangement'

/**
 * The template each template set starts with (owner, 2026-12-08; the templates canvas, boards 29a to 29e). From then on the editors' to change: a publisher arranges the sections
 * around the record's head and list, and a record gets a page of its own when it needs one. The head, the list and a fellowship's explanation are the template's, never sections.
 *  - A section or topic: nothing above the list, the support ask below it (`sectionsBelow`).
 *  - A person or a fellowship: nothing; the list is the page.
 *  - A show: the latest episode, its episodes (three, with "All episodes"), and the support ask; the funder foot is the set's. A show has no list of its own: its episodes are a
 *    List section, so an editor can move them.
 * Show and fellowship pages carry no sponsor band (owner, 2026-12-09: their funders are credited there).
 *
 * Written first by `20261209_041205_page_templates` (with `sections` only) and brought to this shape, on a starter nobody has changed, by `20261209_132223_templates_to_boards`.
 */
export interface TemplateStarter {
  title: string
  slug: string
  sections: Array<Record<string, unknown> & { id: string; blockType: string }>
  sectionsBelow: Array<Record<string, unknown> & { id: string; blockType: string }>
}

const support = (set: TemplateSetId, title: string, tone: string) => ({
  id: `${set}-template-support`,
  blockType: 'sectionSupport',
  hidden: false,
  tone,
  heading: { title },
  note: 'Opens WUWF\'s donation form.',
})

const latestEpisode = {
  id: 'show-template-latest',
  blockType: 'sectionFeature',
  hidden: false,
  tone: 'plain',
  variant: 'split',
  headline: 'The latest episode',
  latestEpisode: true,
}

const episodes = {
  id: 'show-template-episodes',
  blockType: 'sectionList',
  hidden: false,
  tone: 'plain',
  heading: { title: 'Episodes' },
  variant: 'grid',
  source: 'episodes',
  count: 3,
  moreLabel: 'All episodes',
}

const titleOf = (set: TemplateSetId) => `${TEMPLATE_LABEL[set]} template`

export const TEMPLATE_STARTERS: Readonly<Record<TemplateSetId, TemplateStarter>> = {
  section: { title: titleOf('section'), slug: 'template-section', sections: [], sectionsBelow: [support('section', 'Local reporting depends on you', 'teal')] },
  topic: { title: titleOf('topic'), slug: 'template-topic', sections: [], sectionsBelow: [support('topic', 'Keep this reporting going', 'teal')] },
  person: { title: titleOf('person'), slug: 'template-person', sections: [], sectionsBelow: [] },
  show: { title: titleOf('show'), slug: 'template-show', sections: [latestEpisode, episodes, support('show', 'Support this show', 'teal')], sectionsBelow: [] },
  fellowship: { title: titleOf('fellowship'), slug: 'template-fellowship', sections: [], sectionsBelow: [] },
}
