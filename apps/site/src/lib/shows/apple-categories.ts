// Apple Podcasts' categories (the list Apple publishes for `<itunes:category>`), as one select: a top-level category on its own, or
// "Category › Subcategory". Stored as the value below; `appleCategoryOf` turns it back into the feed's nested tags.

const TREE: Record<string, readonly string[]> = {
  Arts: ['Books', 'Design', 'Fashion & Beauty', 'Food', 'Performing Arts', 'Visual Arts'],
  Business: ['Careers', 'Entrepreneurship', 'Investing', 'Management', 'Marketing', 'Non-Profit'],
  Comedy: ['Comedy Interviews', 'Improv', 'Stand-Up'],
  Education: ['Courses', 'How To', 'Language Learning', 'Self-Improvement'],
  Fiction: ['Comedy Fiction', 'Drama', 'Science Fiction'],
  Government: [],
  History: [],
  'Health & Fitness': ['Alternative Health', 'Fitness', 'Medicine', 'Mental Health', 'Nutrition', 'Sexuality'],
  'Kids & Family': ['Education for Kids', 'Parenting', 'Pets & Animals', 'Stories for Kids'],
  Leisure: ['Animation & Manga', 'Automotive', 'Aviation', 'Crafts', 'Games', 'Hobbies', 'Home & Garden', 'Video Games'],
  Music: ['Music Commentary', 'Music History', 'Music Interviews'],
  News: ['Business News', 'Daily News', 'Entertainment News', 'News Commentary', 'Politics', 'Sports News', 'Tech News'],
  'Religion & Spirituality': ['Buddhism', 'Christianity', 'Hinduism', 'Islam', 'Judaism', 'Religion', 'Spirituality'],
  Science: ['Astronomy', 'Chemistry', 'Earth Sciences', 'Life Sciences', 'Mathematics', 'Natural Sciences', 'Nature', 'Physics', 'Social Sciences'],
  'Society & Culture': ['Documentary', 'Personal Journals', 'Philosophy', 'Places & Travel', 'Relationships'],
  Sports: ['Baseball', 'Basketball', 'Cricket', 'Fantasy Sports', 'Football', 'Golf', 'Hockey', 'Rugby', 'Running', 'Soccer', 'Swimming', 'Tennis', 'Volleyball', 'Wilderness', 'Wrestling'],
  Technology: [],
  'True Crime': [],
  'TV & Film': ['After Shows', 'Film History', 'Film Interviews', 'Film Reviews', 'TV Reviews'],
}

const SEP = ' › '

/** Every choice, top-level categories first in each group: `{ label, value }` for a Payload select (the label is the value). */
export const APPLE_CATEGORY_OPTIONS: { label: string; value: string }[] = Object.entries(TREE).flatMap(([top, subs]) => [top, ...subs.map((s) => `${top}${SEP}${s}`)].map((v) => ({ label: v, value: v })))

/** A stored choice as Apple's category and subcategory, or null for nothing chosen or a value not on the list. */
export function appleCategoryOf(value: string | null | undefined): { category: string; subcategory: string | null } | null {
  if (!value) return null
  const [category, subcategory = null] = value.split(SEP)
  const subs = TREE[category]
  if (!subs) return null
  if (subcategory !== null && !subs.includes(subcategory)) return null
  return { category, subcategory }
}
