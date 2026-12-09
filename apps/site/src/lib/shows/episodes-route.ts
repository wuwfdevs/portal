// The paged list of a show's episodes: `<show address>/episodes`, then `/episodes/page/<n>`. Pure.
//
// It exists for a show whose own address is a page of blocks (Unearthing Florida): a List holds at most 12, so "All episodes" needs a page.
// An episode's address has a date segment (`/shows/<slug>/<YYYY-MM-DD>/<episode>`), so the two never meet; a page record at the address wins.

const PAGE_NUMBER = /^[2-9]$|^[1-9]\d{1,3}$/

export const EPISODES_LIST_SIZE = 24

/** The show's address and the page, or null when the address is not an episodes list. */
export function parseEpisodesPath(path: string): { showPath: string; page: number } | null {
  const m = /^(\/.+?)\/episodes(?:\/page\/([^/]+))?$/.exec(path)
  // A show's address never ends in a date (that is an episode's) or in another `/episodes`.
  if (!m || m[1]!.endsWith('/episodes') || /\/\d{4}-\d{2}-\d{2}$/.test(m[1]!)) return null
  if (m[2] === undefined) return { showPath: m[1]!, page: 1 }
  return PAGE_NUMBER.test(m[2]) ? { showPath: m[1]!, page: Number(m[2]) } : null
}

/** The address of a page of a show's episodes: the plain address for page 1. */
export const episodesHref = (showPath: string, page = 1): string => (page > 1 ? `${showPath}/episodes/page/${page}` : `${showPath}/episodes`)
