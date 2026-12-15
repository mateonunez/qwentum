import series from '../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import replay from '../benchmark/ud-replay-v1.json' with { type: 'json' }

function check(ok) {
  if (!ok) throw Error('Invalid local calibration summary')
}

function canonical(item) {
  if (Array.isArray(item)) return item.map(canonical)
  if (item && typeof item === 'object')
    return Object.fromEntries(Object.keys(item).sort().map((key) => [key, canonical(item[key])]))
  return item
}

export function checkedOverview({ summary: s, digest }) {
  // The artifact only uses integers and ASCII. Reject any unreviewed content.
  check(createHash('sha256').update(JSON.stringify(canonical(s))).digest('hex') === digest)
  check(s.schema === replay.id && s.parent === replay.parent && s.graded === false)
  check([s.protocol, s.source].every((x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x)))
  check(s.positions === 3078 && s.probes === 252 && Array.isArray(s.rows))
  const ids = new Set()
  const bounded = (x, max) => Number.isSafeInteger(x) && x >= 0 && x <= max
  const rows = s.rows.map((r) => {
    check(replay.roster.includes(r.id) && !ids.has(r.id))
    check(['row', 'route'].includes(r.kind) && (r.same === null || ids.has(r.same)))
    const { id, kind, support, entered, removed, same, earlyPpm } = r
    check(bounded(earlyPpm, 1_000_000) && bounded(support, s.positions) &&
      bounded(entered, support) && bounded(removed, s.positions - support))
    ids.add(id)
    return { id, kind, support, entered, removed, same, earlyPpm }
  })
  const base = rows.find((r) => r.id === 'Original')
  check(base && rows.every((r) => base.support + r.entered - r.removed === r.support))
  const { top1, top2, recalled, n } = s.recall
  check(n === 6 && [top1, top2, recalled].every((k) => bounded(k, n)) && top2 >= top1 && recalled >= top1)
  return { rows, positions: s.positions, probes: s.probes, recall: { top1, top2, recalled, n }, digest }
}

export function checkedDiagnostics({ summary: s, digest }, development) {
  check(createHash('sha256').update(JSON.stringify(canonical(s))).digest('hex') === digest)
  check(s.schema === 'ud-diagnostics-v1' && s.parent === replay.parent && s.development === development)
  check(s.choices.schema === 'ud-choice-v1' && s.choices.gradesChanged === false)
  const count = (n, limit) => {
    check(Number.isSafeInteger(n) && n >= 0 && n <= limit)
    return n
  }
  const seen = new Set()
  const answers = s.choices.rows.map((r) => {
    const { suite, arm } = r
    const limit = series.lanes.find((x) => x.suite === suite)?.ids.length
    const key = suite + '/' + arm
    check(series.variants.includes(arm) && limit && !seen.has(key))
    seen.add(key)
    const graded = count(r.graded, limit)
    check(graded > 0 && (arm !== 'Original' || graded === limit))
    const invalid = count(r.invalid, graded - count(r.strictCorrect, graded))
    const { correct, wrong, unknown, conflicting } = r.invalidLead
    check([correct, wrong, unknown, conflicting].reduce((n, k) => n + count(k, invalid), 0) === invalid)
    return { suite, arm, invalid, graded, correct, wrong, unknown, conflicting }
  })
  check(series.lanes.every(({ suite }) => seen.has(suite + '/Original')))
  const { positions, eligible, triggers, rows } = s.selectors
  check(positions === 36 && count(eligible, positions) >= 0 && count(triggers, positions) >= 0)
  const rivals = ['H33.1','H33.3','H33.4','H33-Top2','H36'].map((arm) => {
    const { proposed, exposedCorrect, reachableWrong } = rows[arm]
    count(proposed, arm === 'H36' ? Math.min(eligible, triggers) : eligible)
    count(reachableWrong, proposed - count(exposedCorrect, proposed))
    return { arm, proposed, exposedCorrect, reachableWrong }
  })
  return { answers, rivals, eligible, positions, digest }
}

async function localArtifact(file) {
  const stat = await lstat(file)
  check(stat.isFile() && stat.size <= 32768 && stat.uid === process.getuid() && !(stat.mode & 0o077))
  return JSON.parse(await readFile(file, 'utf8'))
}

export async function udOverview(root) {
  const dir = join(root, '.bench-cache', 'ud-study-v1')
  let record
  try {
    record = await localArtifact(join(dir, 'overview.json'))
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
  const result = checkedOverview(record)
  try {
    result.diagnostics = checkedDiagnostics(
      await localArtifact(join(dir, 'diagnostics', 'latest.json')), record.summary.source,
    )
  } catch (e) {
    if (e.code !== 'ENOENT') result.diagnosticsUnavailable = true
  }
  return result
}
