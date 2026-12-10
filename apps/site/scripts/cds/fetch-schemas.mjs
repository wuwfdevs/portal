// Downloads NPR's CDS profile schemas that the outbound documents use, and every schema they reference, into
// src/lib/network/outbound/schemas/. The tests validate each document the site would send against these files, so a change at NPR shows up
// as a failing test after a refresh, not as a 400 from CDS. CDS serves them without a token (`GET /v1/profiles/{name}`, `GET /v1/schemas/{name}`).
//
//   node scripts/cds/fetch-schemas.mjs
//
// Files are written as NPR serves them, pretty-printed. Run it, then `pnpm vitest run src/lib/network/outbound`.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://content.api.npr.org'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/lib/network/outbound/schemas')
// The profiles a WUWF story can list, plus the asset profiles its `assets` use.
const ROOTS = [
  'document', 'publishable', 'story', 'renderable', 'buildout', 'has-images', 'has-audio', 'listenable', 'has-corrections',
  'image', 'audio', 'byline', 'text', 'html-block', 'correction',
].map((name) => `/v1/profiles/${name}`)

const seen = new Set()
const queue = [...ROOTS]
const refsIn = (node, from, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => refsIn(n, from, out))
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === '$ref' && typeof v === 'string' && !v.startsWith('#')) out.push(new URL(v.split('#')[0], `${BASE}${from}`).pathname)
      else refsIn(v, from, out)
    }
  }
  return out
}

await mkdir(OUT, { recursive: true })
while (queue.length) {
  const p = queue.shift().replace(/\.json$/, '')
  if (seen.has(p)) continue
  seen.add(p)
  const res = await fetch(`${BASE}${p}`, { headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`${p}: ${res.status}`)
  const json = await res.json()
  const [, , kind, name] = p.split('/')
  await writeFile(path.join(OUT, `${kind}--${name}.json`), `${JSON.stringify(json, null, 2)}\n`)
  queue.push(...refsIn(json, p))
}
// An index the validator imports, so the files are bundled with the code that reads them (a runtime directory read would not be traced).
const names = [...seen].map((p) => p.split('/').slice(2).join('--')).sort()
const ident = (n) => n.replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase())
await writeFile(
  path.join(OUT, 'index.ts'),
  `// Written by scripts/cds/fetch-schemas.mjs. Do not edit.\n${names.map((n) => `import ${ident(n)} from './${n}.json'`).join('\n')}\n\n` +
    `/** NPR's schemas, keyed by the path CDS serves each from (\`/v1/profiles/story\`). */\nexport const CDS_SCHEMAS: Record<string, unknown> = {\n` +
    `${names.map((n) => `  '/v1/${n.replace('--', '/')}': ${ident(n)},`).join('\n')}\n}\n`,
)
console.log(`Wrote ${seen.size} schemas to ${path.relative(process.cwd(), OUT)}`)
