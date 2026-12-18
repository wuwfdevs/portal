import { AudioPlayer } from './AudioPlayer/config'
import { Banner } from './Banner/config'
import { Code } from './Code/config'
import { Correction } from './Correction/config'
import { DataViz } from './DataViz/config'
import { Embed } from './Embed/config'
import { Gallery } from './Gallery/config'
import { LegacyHtml } from './LegacyHtml/config'
import { LinkLine } from './LinkLine/config'
import { ListeningAsk } from './ListeningAsk/config'
import { MediaBlock } from './MediaBlock/config'
import { PullQuote } from './PullQuote/config'
import { SportsBoxScore } from './SportsBoxScore/config'
import { SportsGameBand } from './SportsGameBand/config'
import { SportsStandings } from './SportsStandings/config'
import { VideoPlayer } from './VideoPlayer/config'
import { Widget } from './Widget/config'

/**
 * Every block an editor can put in a story body. The set follows what Grove's own data uses (the template census):
 * picture, gallery, pull quote, embed (a frame from another site, or a post on X or Facebook), audio and video, plus preserved
 * HTML for migrated content that cannot be mapped. There is no promo block: none of the sampled stories used one.
 * Grove's "Ad" element is deliberately absent: this site has no ads inside story text.
 * `dataViz` is also not from the census: a chart, map or table from the data library (`lib/dataviz`), added by editors, never produced by the converter.
 * One block is NOT from the census element list: `linkLine`, a short label and a link. Grove had no such element; editors
 * typed a bold "RELATED:" and a link, or a centred "Support Local Stories. Donate Here." line, into a paragraph. The
 * converter recognizes exactly those two patterns and builds this block from them (owner decisions, 2026-11-03).
 * `correction` (a correction, update or editor's note, dated) is the owner's too (2026-12-08): a block rather than a field on the story.
 */
export const bodyBlocks = [Banner, Code, MediaBlock, Gallery, PullQuote, LinkLine, Correction, ListeningAsk, Embed, DataViz, AudioPlayer, VideoPlayer, Widget, SportsGameBand, SportsBoxScore, SportsStandings, LegacyHtml]

/** What can open a story: one picture, one gallery or one video. The same definitions as the body, defined once. */
export const featuredMediaBlocks = [MediaBlock, Gallery, VideoPlayer, Embed]
