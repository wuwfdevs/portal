// A fellowship's addresses: its hub at `/fellowships/<slug>` and, past the first, its pages of stories at `/fellowships/<slug>/page/<n>` (the templates canvas, board 29e). Pure.

/** The address of page `page` of a fellowship's stories. */
export function fellowshipHref(slug: string, page = 1): string {
  return page > 1 ? `/fellowships/${slug}/page/${page}` : `/fellowships/${slug}`
}

/** A page number from an address segment: 2 and up, up to four digits; null for anything else (page 1 is the plain address). */
export function fellowshipPageOf(segment: string | undefined): number | null {
  return segment && /^([2-9]|[1-9]\d{1,3})$/.test(segment) ? Number(segment) : null
}
