import assert from 'node:assert/strict'
import { test } from 'node:test'
import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import { pairedProgress } from './udDecisions.js'

const { digest } = series
const rows = series.lanes.flatMap(({ suite, ids }) => ids.flatMap((id) =>
  ['H1', 'Original'].map((variant) => {
    const n = variant === 'Original' ? 100 : 50
    return { suite, id, variant, reasoning: n, generated: n + 2, active: n, gpqaStatus: 'correct', repeatScan: null }
  })))

test('The preview requires unique, matched, scanned rows from the sealed study', () => {
  assert.deepEqual(pairedProgress(null), [])
  assert.deepEqual(pairedProgress({ digest: 'other', rows }), [])
  assert.deepEqual(pairedProgress({ digest, rows: rows.concat(rows[0]) }), [])
  const partial = pairedProgress({ digest, rows: rows.slice(1) })
  assert.equal(partial[0].matched, 10)
  assert.equal(partial[0].decision, 'pending')
  assert.equal(partial[1].lost, undefined)
  assert.equal(partial[3].decision, 'review')
  const [unverified] = pairedProgress({ digest, rows: [{ ...rows[0], repeatScan: undefined }, ...rows.slice(1)] })
  assert.equal(unverified.longLoops, null)
  assert.equal(unverified.decision, 'pending')
})

test('Cost cannot compensate for a lost answer, a new failure or a loop', () => {
  const change = (i, attrs) => pairedProgress({ digest, rows: rows.map((r, k) => k === i ? { ...r, ...attrs } : r) })[0]
  assert.equal(change(0, {}).decision, 'review')
  assert.equal(change(0, { gpqaStatus: 'invalid' }).newInvalid, 1)
  assert.equal(change(0, { gpqaStatus: 'unfinished' }).lost, 1)
  assert.equal(change(0, { gpqaStatus: 'wrong' }).decision, 'hold')
  assert.equal(change(0, { repeatScan: { length: 256 } }).decision, 'hold')
  assert.equal(change(0, { active: 800 }).decision, 'hold')
  assert.equal(change(1, { gpqaStatus: 'wrong' }).corrected, 1)
  assert.equal(change(1, { gpqaStatus: 'unfinished' }).recovered, 1)
})
