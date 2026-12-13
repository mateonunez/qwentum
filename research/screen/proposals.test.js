import assert from 'node:assert/strict'
import test from 'node:test'
import { fields, firstBatch as proposals, requirements, decision, ceiling } from './proposals.js'
import archive from './ceilings.json' with { type: 'json' }
import rivals from './challengers.json' with { type: 'json' }
import sky from './sky-result.json' with { type: 'json' }

test('Ten disciplines have ten bilingual hypotheses with formulas, primary links and controls', () => {
  assert.equal(fields.length, 10)
  for (const [, , ideas] of fields) assert.equal(ideas.length, 10)
  for (const [i, p] of proposals.entries()) {
    assert.equal(p.id, 'P' + String(i + 1).padStart(3, '0'))
    assert.ok(Object.hasOwn(requirements, p.needs))
    for (const pair of [p.title, p.how, p.test]) {
      assert.ok(pair.every((x) => typeof x === 'string' && x.trim().length))
      assert.notEqual(pair[0], pair[1])
    }
    assert.ok(p.formula.trim())
    assert.equal(new URL(p.source).protocol, 'https:')
    assert.doesNotMatch(p.source, /quant-ph\/\d{4}\./)
  }
  for (const label of [(p) => p.title[0], (p) => p.title[1], (p) => p.formula])
    assert.equal(new Set(proposals.map(label)).size, 100)
})

test('The structural screen never upgrades a proposal to evidence', () => {
  const grouped = Object.groupBy(proposals, (p) => decision(p.kind))
  assert.equal(grouped.open?.length ?? 0, 0)
  assert.deepEqual(
    grouped.region.map((p) => p.id),
    ['P085', 'P086'],
  )
  assert.deepEqual(
    grouped.blocked.map((p) => p.id),
    ['P096'],
  )
  assert.equal(grouped.bounded.length, 97)
  assert.ok(grouped.bounded.every((p) => Number.isFinite(ceiling(p.kind))))
  assert.equal(ceiling('context').toFixed(3), '0.105')
  assert.equal(ceiling('region'), null)
  assert.equal(decision('copy', 0.52326), 'open')
  assert.equal(decision('copy', 0.70782), 'bounded')
  assert.equal(ceiling('copy').toFixed(3), '6.905')
  assert.equal(ceiling('table').toFixed(3), '9.244')
  assert.throws(() => ceiling('copy', -1))
})

test('The fixed P028 atlas is bounded even when verification is free', () => {
  assert.equal(sky.archive, archive.sha256)
  assert.equal(sky.primary.perTrace.length, archive.traces)
  assert.equal(sky.primary.total.oracle, 11)
  assert.ok(sky.primary.total.oracle <= sky.primary.total.covered)
  assert.equal(ceiling('context', 0), (100 * 11) / archive.tokens)
  assert.equal(decision('context', 0), 'bounded')
})

test('Raw-row exclusions share the archive hash and stay below target even with free verification', () => {
  assert.equal(archive.sha256, rivals.sha256)
  assert.match(rivals.weights, /^[0-9a-f]{64}$/)
  assert.equal(rivals.rows, 598)
  for (const [id, b] of Object.entries(rivals.bounds)) {
    assert.equal(proposals.find((p) => p.id === id).kind, id)
    assert.equal(b.pairs.length, archive.traces)
    assert.ok(b.pairs.reduce((x, y) => x + y, 0) <= b.possible)
    assert.equal(decision(id, 0), 'bounded')
  }
})
