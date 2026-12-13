import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

export const read = (path) => readFileSync(path, 'utf8')
export const json = (path) => JSON.parse(read(path))
export const hash = (data) => createHash('sha256').update(data).digest('hex')

const sources = [
  'unified',
  'short-extension-v1',
  'short-extension-v2',
  'short-queue',
  'h33-v1',
  'gpqa-final-v1',
  'long-extension-v1',
  'gpqa-focus-v1',
  'gpqa-temporal-v1',
  'gpqa-temporal-v2',
  'gpqa-temporal-v3',
]
const grades = ['correct', 'wrong', 'invalid', 'unfinished']

// Reject conflicting sources. A placeholder in an earlier schedule cannot hide a later measurement.
export function measure(rows, ref) {
  const sums = { correct: 0, wrong: 0, invalid: 0, unfinished: 0, reasoning: 0, emitted: 0, activeMs: 0 }
  const deltas = { corrections: 0, recovered: 0, lost: 0, newWrong: 0, newInvalid: 0, newUnfinished: 0 }
  assert(rows.length && rows.length === ref.length)
  rows.forEach(({ status, reasoning, emitted, ms }, i) => {
    const prior = ref[i].status
    assert(grades.includes(status) && grades.includes(prior))
    assert(Number.isInteger(reasoning) && reasoning >= 0 && Number.isInteger(emitted) && emitted >= reasoning)
    assert(Number.isFinite(ms) && ms >= 0)
    sums[status]++
    sums.reasoning += reasoning
    sums.emitted += emitted
    sums.activeMs += ms
    if (status === prior) return
    if (status === 'correct') deltas[prior === 'wrong' ? 'corrections' : 'recovered']++
    if (prior === 'correct') deltas.lost++
    if (status === 'wrong') deltas.newWrong++
    if (status === 'invalid') deltas.newInvalid++
    if (status === 'unfinished') deltas.newUnfinished++
  })
  sums.activeMs = Math.round(sums.activeMs)
  return { sums, deltas }
}

export function evidence() {
  const focus = json('benchmark/gpqa-focus-v1.json').roster
  const base = { short: {}, long: {} }
  const panels = {}
  for (const suffix of sources) {
    const source = 'public/dimension-' + suffix + '.json'
    const report = json(source)
    for (const p of report.panels) {
      const lane = p.budget === 4096 ? 'long' : 'short'
      if (['math', 'python'].includes(p.name)) continue
      assert.equal(p.ids.length, lane === 'short' ? 11 : 20)
      assert.equal(new Set(p.ids).size, p.ids.length)
      assert.equal(p.budget, lane === 'short' ? 1024 : 4096)
      const spec = { n: p.ids.length, budget: p.budget, order: hash(JSON.stringify(p.ids)) }
      panels[lane] ??= spec
      assert.deepEqual(panels[lane], spec)
      for (const arm of p.arms) {
        const { name, rows } = arm
        const supplementary = suffix.startsWith('gpqa-temporal')
        if (lane === 'long' && !supplementary && !focus.includes(name)) continue
        assert.equal(rows.length, p.ids.length)
        const n = rows.filter(Boolean).length
        const old = base[lane][name]
        assert(!old?.n || !n, 'Ambiguous receipts for ' + name)
        if (old?.n) continue
        base[lane][name] = { source, n, rows, series: supplementary ? 'temporal' : 'main' }
      }
    }
  }
  assert(focus.every((id) => base.long[id]))
  const scores = {}
  for (const [lane, arms] of Object.entries(base)) {
    const full = Object.entries(arms).filter(([, a]) => a.n === panels[lane].n)
    assert(full.some(([name]) => name === 'Original'))
    for (const [id, { source, n, rows, series }] of Object.entries(arms)) {
      const observation = ((scores[id] ??= {})[lane] = { series, source, n })
      if (n !== panels[lane].n) continue
      const { sums } = measure(rows, rows)
      const paired = {}
      for (const [name, ref] of full) {
        if (
          name !== id &&
          ['Original', 'H16.3', 'H31', 'H16', 'H7.3', 'H1', 'H33.1', 'H34-Control', 'H31.1'].includes(name)
        ) {
          paired[name] = measure(rows, ref.rows).deltas
        }
      }
      Object.assign(observation, { digest: hash(JSON.stringify(rows)), ...sums, paired })
    }
  }
  return { panels, scores }
}

// Verify the frozen subset. Fresh rows can arrive while a reader checks the published edition.
export function verify(frozen) {
  const current = evidence()
  assert.deepEqual(current.panels, frozen.panels)
  for (const [id, byLane] of Object.entries(frozen.scores)) {
    for (const [lane, s] of Object.entries(byLane)) {
      const live = current.scores[id][lane]
      assert(live.n >= s.n, id + ' lost rows')
      if (s.digest) {
        const { paired, ...rest } = live
        assert.deepEqual(
          { ...rest, paired: Object.fromEntries(Object.keys(s.paired).map((ref) => [ref, paired[ref]])) },
          s,
          id + ' evidence changed',
        )
      }
    }
  }
}
