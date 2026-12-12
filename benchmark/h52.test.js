import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pairedStats, comparisonStatus } from '../src/h52Stats.js'
import { compareQuestions } from '../src/confirmationStats.js'
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const base = read('confirmation-plan.json')
const long = read('confirmation-long-plan.json')
const probe = read('h5-probe-plan.json')
for (const panel of ['main', 'long'])
  test('H5.2 frozen controls, balanced order and isolated ' + panel + ' sample', () => {
    const plan = read('h52-' + panel + '-plan.json')
    assert.deepEqual(plan.configs.slice(0, 3), base.configs)
    assert.deepEqual(plan.names, ['original', 'h1', 'h2', 'min', '315', 'mirror'])
    assert.deepEqual(
      plan.configs.slice(4).map((c) => c.row),
      probe.forecasts.map((c) => c.row),
    )
    assert.equal(new Set(plan.configs.map((c) => c.row)).size, 6)
    assert.equal(new Set(plan.configs.map((c) => c.matrix)).size, 1)
    assert.equal(plan.budget, panel === 'main' ? 1024 : 4096)
    assert.deepEqual(plan.ids, panel === 'main' ? Array.from({ length: 84 }, (_, i) => 13 + i) : long.ids)
    assert.equal(plan.blockSize * 6, plan.ids.length)
    assert.deepEqual(plan.criteria, panel === 'main' ? base.criteria : null)
    for (let i = 0; i < 6; i++) assert.equal(new Set(plan.orders.map((order) => order[i])).size, 6)
    assert.equal(
      new Set(plan.orders.flatMap((order) => [...order.slice(1)].map((c, i) => order[i] + c))).size,
      30,
    )
  })
test('paired deltas exclude missing arms and keep amplification losses visible', () => {
  const row = (status, emitted) => ({ status, emitted, ms: 2 * emitted, reasoning: emitted })
  const cases = compareQuestions({
    ids: [13, 14, 15, 16],
    arms: [
      { rows: [row('correct', 200), row('unfinished', 800), null, row('correct', 500)] },
      { rows: [] },
      { rows: [row('invalid', 50), row('correct', 450), row('correct', 900), null] },
    ],
  }).cases
  assert.deepEqual(pairedStats(cases, 2), { n: 2, loss: 1, gain: 1, tokens: -50, time: -50 })
  assert.deepEqual(pairedStats(cases, 1), { n: 0, loss: 0, gain: 0, tokens: null, time: null })
})
test('prediction is checked on matched prefixes only and censored at the original stop', () => {
  const forecast = {
    valid: true,
    predictions: [
      { stop: 66, prefix: 'a' },
      { stop: 22, prefix: 'b' },
      { stop: null, prefix: 'a' },
    ],
  }
  const rows = [
    { closed: true, reasoning: 66, prefix: 'a' },
    { closed: true, reasoning: 22, prefix: 'b' },
    null,
  ]
  assert.equal(comparisonStatus(forecast, rows, 1), 'hit')
  assert.equal(comparisonStatus(forecast, rows, 2), 'beyond')
  rows[1].prefix = 'd'
  assert.equal(comparisonStatus(forecast, rows, 1), 'miss')
  rows[0].prefix = 'c'
  assert.equal(comparisonStatus(forecast, rows, 1), 'invalid')
  assert.equal(comparisonStatus(null, rows, 1), 'pending')
})

test('Next panel starts at E29 inclusive, keeps H2 and isolates previous H5 results', () => {
  const next = read('h53-plan.json')
  assert.deepEqual(next.ids, long.ids.slice(long.ids.indexOf(29)))
  assert.equal(next.budget, 4096)
  assert.equal(next.ids.length, 21)
  assert.deepEqual(next.overlap, [29])
  assert.deepEqual(next.controls, base.configs)
  assert.deepEqual(next.reference, ['original', 'h1', 'h2'])
  assert.deepEqual(next.spectral.names, ['H4-A', 'H4-B', 'H4-C', 'H4-D'])
  assert.equal(next.spectral.status, 'pending_calibration')
  assert.deepEqual(next.names.slice(-3), ['H5.3-A', 'H5.3-B', 'H5.3-C'])
  assert.equal(next.status, 'prepared')
})
