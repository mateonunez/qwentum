import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)))
const plan = read('h53-plan.json')
const projection = read('h53-projection.json')

test('each comparison includes the same eleven distinct arms, including the two-digit index', () => {
  assert.deepEqual(plan.names, [
    ...plan.reference,
    'min',
    ...plan.spectral.names,
    'H5.3-A',
    'H5.3-B',
    'H5.3-C',
  ])
  assert.deepEqual(
    plan.lanes.map((l) => [l.name, l.ids.length, l.budget]),
    [
      ['short', 14, 1024],
      ['long', 21, 4096],
      ['math', 8, 1024],
      ['python', 8, 1024],
    ],
  )
  assert.equal(new Set(plan.lanes.map((l) => l.prompts)).size, 4)
  assert.deepEqual(plan.lanes[1].ids, plan.ids)
  assert.deepEqual(
    plan.lanes[0].ids,
    Array.from({ length: 14 }, (_, i) => 13 + i),
  )
  for (const lane of plan.lanes) {
    assert.deepEqual(
      [...lane.order].sort((a, b) => a - b),
      plan.names.map((_, i) => i),
    )
    const live = read('../public/dimension-h53-' + lane.name + '.json')
    assert.deepEqual(live.ids, lane.ids)
    assert.equal(live.budget, lane.budget)
    assert.equal(live.n, lane.ids.length)
  }
  assert.equal(
    plan.lanes.reduce((sum, l) => sum + l.ids.length * l.order.length, 0),
    561,
  )
  assert.equal(plan.criteria.maxNewWrongNet, 0)
  assert.equal(plan.criteria.maxLosses, 0)
  assert.equal(plan.criteria.minTokenSavings, 15)
  assert.equal(plan.criteria.minTimeSavings, 10)
  assert.equal(plan.criteria.independentConfirmationRequired, true)
})

test('the first positive Q8 margin ends every forecast on the Diamond 66 calibration path', () => {
  assert.deepEqual(projection.protected, [...Array(17).keys(), 686])
  assert.ok(projection.maxResidual < 1e-8)
  assert.deepEqual(
    projection.sweep.map((x) => [x.scale, x.raw.stop, x.protected.stop]),
    [
      [1, 134, 134],
      [1.25, 2, 134],
      [1.87, 2, 134],
      [1.95, 2, 134],
      [2, 1, 134],
      [-2, 398, 311],
    ],
  )
  for (const entry of projection.sweep)
    for (const trace of [entry.raw, entry.protected]) {
      assert.equal(
        trace.stop,
        trace.margins.findIndex((m) => m > 0),
      )
      assert.equal(trace.margins.length, trace.stop + 1)
      if (trace.stop >= 134) {
        assert.ok(Math.abs(trace.at134 - trace.margins[134]) < 1e-6)
        assert.ok(Math.abs(trace.maxBefore134 - Math.max(...trace.margins.slice(0, 134))) < 1e-6)
      }
    }
  const mirror = projection.sweep.find((x) => x.scale === 2).protected
  assert.equal(mirror.maxBefore134.toFixed(2), '-5.31')
  assert.equal(mirror.at134.toFixed(2), '3.61')
})

test('the comparison reuses minimum norm and only the three protected edits', () => {
  const previous = read('h52-main-plan.json')
  const rows = plan.protectedRows
  assert.deepEqual(
    rows.map((x) => x.name),
    ['min', 'H5.3-A', 'H5.3-B', 'H5.3-C'],
  )
  assert.equal(rows[0].row, previous.configs[3].row)
  assert.deepEqual(
    rows.slice(1).map((x) => x.row),
    [2, -2, 1].map((scale) => projection.sweep.find((x) => x.scale === scale).protected.row),
  )
  assert.equal(new Set([...rows, ...previous.configs.filter((_, i) => i !== 3)].map((x) => x.row)).size, 9)
  assert.equal(new Set([...rows, ...plan.controls].map((x) => x.matrix)).size, 1)
})
