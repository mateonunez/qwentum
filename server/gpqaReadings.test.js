import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readings } from './gpqaReadings.js'
import { runMatrix, runStandings, semanticTally } from '../src/home/runResults.js'

test('private readings are bound to the exact prompt, stream, arm, plan and rule', () => {
  const stream = 'a'.repeat(64), source = 'b'.repeat(64)
  const rule = 'gpqa-choice-v1'
  const row = { index: 4, id: 'E1', variant: 'H1', naturalEnd: true, gpqaStatus: 'invalid' }
  const entries = [[4, stream, 'E1', 'H1', 'conflict', null, 1]]
  const digest = createHash('sha256').update(JSON.stringify([rule, source, entries])).digest('hex')
  const packet = { rule, entries, digest }
  const lookup = readings(source, packet, null)
  assert.deepEqual(lookup(row, stream), { result: 'conflict', reviewers: 1 })
  assert.equal(lookup(row, 'd'.repeat(64)), undefined)
  for (const change of [{ id: 'E2' }, { variant: 'H2' }, { index: 1 }, { naturalEnd: false }, { gpqaStatus: 'wrong' }])
    assert.equal(lookup({ ...row, ...change }, stream), undefined)
  assert.equal(readings(stream, packet, null), undefined)
  assert.equal(readings(source, { ...packet, rule: 'new' }, null), undefined)
  assert.equal(readings(source, { ...packet, entries: [] }, null), undefined)
  const truncated = [[4, stream, 'E1', 'H1', 'unclear', null, 1]]
  const seal = createHash('sha256').update(JSON.stringify([rule, source, truncated])).digest('hex')
  const capped = readings(source, { rule, entries: truncated, digest: seal }, null)
  assert.deepEqual(capped({ ...row, naturalEnd: false }, stream), { result: 'unclear', reviewers: 1 })
})

test('semantic diagnostic keeps missing reviews separate and preserves strict ranks', () => {
  const invalid = { gpqaStatus: 'invalid', reward: 0, end: 'invalid' }
  const read = { ...invalid, reading: { result: 'correct' } }
  assert.deepEqual(semanticTally([invalid, read, { ...invalid, reading: { result: 'conflict' } }]),
    { correct: 1, pending: 1, conflicts: 1, reviewed: 2 })
  const plan = { lanes: [{ suite: 'gpqa-long', caps: [4096], ids: ['E1', 'E2'] }], variants: ['Original', 'H1'] }
  const jobs = plan.lanes[0].ids.flatMap(id => plan.variants.map(variant =>
    ({ suite: 'gpqa-long', variant, id, cap: 4096 }))).map((j, index) => ({ ...j, index }))
  const rows = jobs.slice(0, 3).map((j, i) => ({ ...j, ...(i ? read : {
    gpqaStatus: 'correct', reward: 1, end: 'submitted' }) }))
  const matrix = runMatrix({ plan, jobs, feed: { rows } })
  const result = runStandings(matrix, false)
  assert.equal(result.shared, 1)
  assert.deepEqual(result.rows.map(r => [r.rank, r.solved, r.reading.correct]), [[1,1,1],[2,0,1]])
  assert.equal(rows[1].reward, 0)
})
