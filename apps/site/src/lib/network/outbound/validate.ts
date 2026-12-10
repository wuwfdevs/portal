import Ajv2019, { type ValidateFunction } from 'ajv/dist/2019'

import { CDS_SCHEMAS } from './schemas'

/**
 * Checks a document against NPR's own profile schemas (vendored by `scripts/cds/fetch-schemas.mjs`), as CDS does before it accepts a write:
 * "The body must validate against every profile it lists." The document is checked against `document` and every profile it lists, and each
 * asset against `document` and its own profiles. Used by the tests and by the job's dry run, so a document that CDS would refuse is caught
 * before it is sent.
 */

const BASE = 'https://content.api.npr.org'

let ajv: Ajv2019 | null = null
const validators = new Map<string, ValidateFunction>()

function compiler(): Ajv2019 {
  if (ajv) return ajv
  // NPR's schemas use formats Ajv does not know (`iri-reference`, `uri-template`) and a few keywords Ajv's strict mode questions (`minLength` on
  // arrays). The structure is what is checked; formats are not.
  ajv = new Ajv2019({ strict: false, validateFormats: false, allErrors: true })
  for (const [key, schema] of Object.entries(CDS_SCHEMAS)) {
    // Some schemas' own `$id` differs from where CDS serves them (`/v1/schema/link` served at `/v1/schemas/link`); the address is what refs use.
    ajv.addSchema({ ...(schema as Record<string, unknown>), $id: `${BASE}${key}` })
  }
  return ajv
}

function validatorFor(profileHref: string): ValidateFunction | null {
  const key = profileHref.replace(/^https?:\/\/[^/]+/, '')
  if (!CDS_SCHEMAS[key]) return null
  const known = validators.get(key)
  if (known) return known
  const compiled = compiler().getSchema(`${BASE}${key}`)
  if (!compiled) return null
  validators.set(key, compiled)
  return compiled
}

const profileHrefs = (doc: Record<string, unknown>): string[] =>
  Array.isArray(doc.profiles) ? doc.profiles.map((p) => (p && typeof p === 'object' ? String((p as { href?: unknown }).href ?? '') : '')).filter(Boolean) : []

export type SchemaProblem = { where: string; profile: string; message: string }

function check(doc: Record<string, unknown>, where: string, problems: SchemaProblem[]): void {
  const hrefs = new Set(['/v1/profiles/document', ...profileHrefs(doc)])
  for (const href of hrefs) {
    const validate = validatorFor(href)
    if (!validate) {
      problems.push({ where, profile: href, message: 'No schema for this profile in the vendored set (refresh with scripts/cds/fetch-schemas.mjs).' })
      continue
    }
    if (!validate(doc)) {
      for (const e of validate.errors ?? []) problems.push({ where, profile: href, message: `${e.instancePath || '(root)'} ${e.message ?? ''}`.trim() })
    }
  }
}

/** Every way the document breaks NPR's schemas; an empty list means CDS should accept its shape. */
export function schemaProblems(document: Record<string, unknown>): SchemaProblem[] {
  const problems: SchemaProblem[] = []
  check(document, 'document', problems)
  const assets = document.assets && typeof document.assets === 'object' ? (document.assets as Record<string, unknown>) : {}
  for (const [id, asset] of Object.entries(assets)) {
    if (asset && typeof asset === 'object') check(asset as Record<string, unknown>, `assets.${id}`, problems)
  }
  return problems
}
