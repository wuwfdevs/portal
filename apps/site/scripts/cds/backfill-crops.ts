// STAGING ONLY (production gets it at launch, with the rest). Gives pictures saved before NPR's two crops existed (`wide` 1200 x 675 and
// `squareLarge` 1080 x 1080, `collections/Media.ts`) those crops, so a shared story's lead picture meets NPR's Local Headlines
// (`CDS-DISTRIBUTION.md`, section 4). Each picture's original is read from the bucket and saved back under its OWN name
// (`overwriteExistingFiles`), so Payload makes every size again from it and no address changes. Nothing is deleted; the record's other fields
// are left as they are (the republishing answer is filled from the credit if it was empty, as on any save).
//
//   pnpm exec tsx scripts/cds/backfill-crops.ts                       # DRY RUN (default): counts what would change, writes nothing
//   pnpm exec tsx scripts/cds/backfill-crops.ts --apply [--limit N]   # makes the crops, N pictures at most (default: all)
//   --local-rehearsal   lets it run against a database on this machine, reading the originals from public/media
//
// Safety, in this order: refuses unless DATABASE_URL is provably the STAGING project (`lib/assets/staging-guard.ts`) or, with
// --local-rehearsal, a local database; refuses a hosted run without NODE_ENV=production (development mode would push schema changes);
// refuses a hosted run without the bucket settings. Only pictures too small for neither crop are touched (`missingNprCrops`).
// It never prints a password or a key.

import fs from 'node:fs'
import path from 'node:path'

import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })
dotenv.config()

const args = process.argv.slice(2)
const has = (n: string) => args.includes(`--${n}`)
const flag = (n: string) => args.flatMap((a, i) => (a === `--${n}` ? [args[i + 1] ?? ''] : []))[0]
const apply = has('apply')
const limit = flag('limit') ? Number(flag('limit')) : Infinity
if (!(limit > 0)) throw new Error('--limit takes a positive number.')

const { checkStagingDatabase } = await import('../../src/lib/assets/staging-guard')
const { STORAGE_PREFIXES } = await import('../../src/plugins/storage')
const { missingNprCrops } = await import('../../src/lib/network/outbound/crops')
const { openStorage } = await import('../grove/storage-client')

const guard = checkStagingDatabase(process.env.DATABASE_URL, { allowLocal: has('local-rehearsal') })
if (!guard.ok) throw new Error(`Refusing to run: ${guard.reason}`)
const hosted = guard.where === 'staging'
if (hosted && process.env.NODE_ENV !== 'production') throw new Error('Refusing to run against a hosted database without NODE_ENV=production (development mode would push schema changes to it).')
const storage = await openStorage()
if (hosted && !storage) throw new Error('Refusing to run: the bucket settings are incomplete. Set S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.')
const localDir = path.resolve('public/media')
console.log(`database: ${guard.where}${apply ? '' : '   (DRY RUN: nothing will be changed; add --apply)'}`)
console.log(`originals: ${storage ? `bucket "${storage.target.bucket}"` : localDir}`)

const read = async (filename: string): Promise<Uint8Array | null> => {
  if (filename.includes('/') || filename.includes('\\')) return null
  if (storage) return storage.get(`${STORAGE_PREFIXES.media}/${filename}`)
  const file = path.join(localDir, filename)
  return fs.existsSync(file) ? fs.readFileSync(file) : null
}

const { getPayload } = await import('payload')
const config = (await import('../../src/payload.config')).default
const payload = await getPayload({ config: await config })

type Pic = { id: number | string; filename?: string | null; mimeType?: string | null }
const todo: { pic: Pic; crops: string[] }[] = []
let pictures = 0
for (let page = 1; ; page += 1) {
  const r = await payload.find({ collection: 'media', depth: 0, limit: 100, page, sort: 'id', overrideAccess: true })
  for (const doc of r.docs) {
    pictures += 1
    const crops = missingNprCrops(doc)
    if (crops.length) todo.push({ pic: doc as unknown as Pic, crops })
  }
  if (!r.hasNextPage) break
}
const counts = { wide: todo.filter((t) => t.crops.includes('wide')).length, squareLarge: todo.filter((t) => t.crops.includes('squareLarge')).length }
console.log(`\npictures: ${pictures}; would gain a crop: ${todo.length} (wide ${counts.wide}, square ${counts.squareLarge})`)

if (!apply) {
  console.log('\nDRY RUN: nothing was changed. Run again with --apply.')
  process.exit(0)
}

let done = 0
const failures: { id: number | string; error: string }[] = []
for (const { pic } of todo.slice(0, Number.isFinite(limit) ? limit : undefined)) {
  try {
    if (!pic.filename || !pic.mimeType) throw new Error('the record has no file name or type')
    const data = await read(pic.filename)
    if (!data) throw new Error('its original is not in storage')
    // A fresh context for every call: the storage plugin leaves state on a context object that must not be reused.
    const saved = await payload.update({
      collection: 'media',
      id: pic.id,
      overrideAccess: true,
      overwriteExistingFiles: true,
      context: { disableRevalidate: true },
      file: { data: Buffer.from(data), mimetype: pic.mimeType, name: pic.filename, size: data.length },
      data: {} as never,
    })
    if ((saved as { filename?: string }).filename !== pic.filename) throw new Error(`its file name changed to ${(saved as { filename?: string }).filename}`)
    const still = missingNprCrops(saved)
    if (still.length) throw new Error(`still without ${still.join(' and ')}`)
    done += 1
    if (done % 25 === 0) console.log(`  ${done} done`)
  } catch (err) {
    failures.push({ id: pic.id, error: (err as Error).message.slice(0, 200) })
  }
}
console.log(`\ngave ${done} pictures their crops; ${failures.length} failed.`)
for (const f of failures.slice(0, 20)) console.log(`  FAILED media/${f.id}: ${f.error}`)
process.exit(failures.length ? 1 : 0)
