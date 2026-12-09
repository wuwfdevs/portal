import type { TemplateSetId } from '@/lib/page-sets/registry'

/**
 * A template's arrangement, as the admin shows it (the templates canvas, board 29f): the rows the template fixes, which say whose page it is and carry the list and the set's
 * places, and the sections an editor arranges around them. A section, topic or person page has sections above its list, and a section or topic page also below it (boards
 * 29a to 29c); a show page has one run of sections between its masthead and its funder foot (29d); a fellowship page has sections above its list (29e). Pure.
 */

/** A fixed row: drawn by the template from the record and the set, never an editor's to move or remove. */
export interface FixedRow {
  title: string
  note: string
}

export interface Arrangement {
  /** The rows before the editor's first sections. */
  top: FixedRow[]
  /** The heading over the editor's first sections. */
  above: string
  /** The rows after them: the list and what goes with it, or a show's funder foot. */
  middle: FixedRow[]
  /** The heading over the sections after the list, or null when the set has none. */
  below: string | null
  /** The rows at the very end, after every section. */
  end: FixedRow[]
}

/** The record each set is about, in the words the admin uses ("Give a section its own page"). */
export const RECORD_NOUN: Readonly<Record<TemplateSetId, { one: string; many: string }>> = {
  section: { one: 'section', many: 'sections' },
  topic: { one: 'topic', many: 'topics' },
  person: { one: 'person', many: 'people' },
  show: { one: 'show', many: 'shows' },
  fellowship: { one: 'fellowship', many: 'fellowships' },
}

/** The set's name in the admin's sidebar and on the template's own screen ("Section template"). */
export const TEMPLATE_LABEL: Readonly<Record<TemplateSetId, string>> = {
  section: 'Section',
  topic: 'Topic',
  person: 'Person',
  show: 'Show',
  fellowship: 'Fellowship',
}

const BAND: FixedRow = { title: 'Sponsor band', note: 'The set’s place, after the first rows' }

export const ARRANGEMENTS: Readonly<Record<TemplateSetId, Arrangement>> = {
  section: {
    top: [
      { title: 'Top sponsor strip', note: 'The set’s place · Sponsorship → Placements' },
      { title: 'Title and description', note: 'From the section record' },
    ],
    above: 'Above the list',
    middle: [
      { title: 'The stories', note: 'Lead row, then 12 a page · newest first' },
      { title: 'Short videos', note: 'Clips whose story is in the section' },
      BAND,
    ],
    below: 'Below the list',
    end: [],
  },
  topic: {
    top: [{ title: 'Title, description and listening query', note: 'From the topic record' }],
    above: 'Above the list',
    middle: [{ title: 'The stories', note: 'Every story tagged with the topic, from any section · lead row, then 12 a page' }, BAND],
    below: 'Below the list',
    end: [],
  },
  person: {
    top: [{ title: 'Name, photo, title, short bio and links', note: 'From the person record' }],
    above: 'Above the list',
    middle: [{ title: 'Their stories', note: 'Everything they are credited on, newest first · 12 a page' }, BAND],
    below: null,
    end: [],
  },
  show: {
    top: [{ title: 'Masthead', note: 'From the production: art, name, tagline, where to follow' }],
    above: 'Sections',
    middle: [{ title: 'Funder foot', note: 'The production’s running agreements' }],
    below: null,
    end: [],
  },
  fellowship: {
    top: [{ title: 'Name, description, fellows and funder line', note: 'From the fellowship and its agreement' }],
    above: 'Above the list',
    middle: [{ title: 'The fellowship’s stories', note: 'Attached to it, newest first · 12 a page' }],
    below: null,
    end: [{ title: 'Fellowship explanation', note: 'Shared text' }],
  },
}

/** Whether a set's pages have sections after the list (`pages.sectionsBelow`). */
export const hasSectionsBelow = (set: TemplateSetId): boolean => ARRANGEMENTS[set].below !== null
