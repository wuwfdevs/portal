/**
 * Which pictures saved before NPR's two crops existed (`collections/Media.ts`: `wide` 1200 × 675, `squareLarge` 1080 × 1080) would get them if
 * saved again, for `scripts/cds/backfill-crops.ts`. Pure. Payload leaves a size out when the original is smaller than it in both directions
 * (`getImageResizeAction`), so a picture that small is not worth re-saving: it would come back without the crop again.
 */

export const NPR_CROPS = [
  { name: 'wide', width: 1200, height: 675 },
  { name: 'squareLarge', width: 1080, height: 1080 },
] as const

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null

/** The crops this picture lacks and would get if saved again; empty when it has both or is too small for them. */
export function missingNprCrops(media: unknown): string[] {
  if (!isRec(media)) return []
  if (typeof media.mimeType !== 'string' || !/^image\/(jpeg|png|webp|avif|tiff)$/.test(media.mimeType)) return []
  const width = typeof media.width === 'number' ? media.width : 0
  const height = typeof media.height === 'number' ? media.height : 0
  if (!width || !height) return []
  const sizes = isRec(media.sizes) ? media.sizes : {}
  return NPR_CROPS.filter((crop) => {
    const have = isRec(sizes[crop.name]) && typeof (sizes[crop.name] as Rec).filename === 'string' && (sizes[crop.name] as Rec).filename
    const tooSmall = width < crop.width && height < crop.height
    return !have && !tooSmall
  }).map((crop) => crop.name)
}
