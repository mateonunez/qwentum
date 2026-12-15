// Frozen public inventory. The adjacent test binds these counts to the reports
// without loading large historical reports into Home. Main excludes Diamond.
// Extended excludes both and uses the eligibility rules of efficiency.py.
const extended = 98
const usable = 96
const pilot = 12
const confirmation = 84
const short = 11
const long = 20
export const GPQA_EXPOSURE = Object.freeze({
  diamond: 198,
  main: 250,
  development: 6, // Historical Main and Diamond questions, reused in UD.
  extended,
  usable,
  excluded: extended - usable,
  pilot,
  confirmation,
  fresh: usable - pilot - confirmation,
  short,
  long,
  screened: short + long, // A subset of the 84, never extra independent groups.
})

const code = /^[a-z0-9][a-z0-9._+-]{0,62}$/i
const digest = /^[a-f0-9]{64}$/
// Reserve the local shuffled ID namespaces, including zero padding, panel
// prefixes and seed suffixes. D1–D6 also name the six development groups.
const archived = /(?:^|[._+-])(?:gpqa|(?:d|m|e|diamond|main|extended)[._+-]?\d+)(?:$|[._+-])/i

// Each list contains one { id, group } per independent question. The private
// producer must assign aliases, option permutations and paraphrases the same
// canonical group SHA-256 before formatting, sampling or recruiting donors.
// A pass only establishes separation against the supplied exposure ledger.
// Its completeness and provenance need a separate audit.
export function checkExposure(manifest) {
  const issues = new Set()
  const ids = new Set()
  const groups = new Set()
  for (const phase of ['exposed', 'validation', 'repeat']) {
    const rows = manifest?.[phase]
    if (!Array.isArray(rows) || !rows.length) {
      issues.add(`${phase}.missing`)
      continue
    }
    for (const row of rows) {
      const { id, group } = row ?? {}
      if (typeof id !== 'string' || !code.test(id) || typeof group !== 'string' || !digest.test(group)) {
        issues.add(`${phase}.identity`)
        continue
      }
      if (phase !== 'exposed' && archived.test(id)) issues.add(`${phase}.archived`)
      if (ids.has(id.toLowerCase())) issues.add(`${phase}.duplicateId`)
      if (groups.has(group)) issues.add(`${phase}.duplicateGroup`)
      ids.add(id.toLowerCase())
      groups.add(group)
    }
  }
  // Emit reason codes only. No local group IDs or hashes enter public reports.
  return { ok: !issues.size, issues: [...issues] }
}
