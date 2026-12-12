import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const report = load('../public/dimension-probe.json')
const plan = load('h5-probe-plan.json')
const crossing = (values) => values.findIndex((value) => value > 0)

test('H5.1 reproduces the archived control and checks every prefix', () => {
  const archive = load('../public/efficiency.json').arms
  assert.equal(report.status, 'complete')
  for (const [arm, index] of [
    [report.base, 0],
    [report.h1, 2],
  ]) {
    assert.equal(arm.row, archive[index].config.row)
    assert.equal(arm.stop, archive[index].rows[2].reasoning)
    assert.equal(arm.status, archive[index].rows[2].status)
  }
  assert.equal(report.count, report.base.stop + 1)
  assert.equal(report.metrics.n, report.count)
  assert.equal(report.disagreements, 0)
  assert.ok(report.metrics.maxRelativeError < 0.02 && report.metrics.maxStopError < 0.15)
  assert.equal(crossing(report.originalMargins), report.base.stop)
  assert.equal(crossing(report.h1Margins), report.h1.stop)
  assert.equal(report.direct, report.h1.stop)
  assert.equal(report.predicted, report.h1.stop)
  const signals = load('dimension-signals.json')
  for (const [key, values] of Object.entries(signals)) {
    assert.equal(values.length, report.count - Number(key === 'cosinePreviousToken'))
    assert.ok(values.every(Number.isFinite))
  }
})

test('H5.1 frozen Q8 forecasts match the first positive margin and measured stops', () => {
  assert.equal(report.arms.length, 2)
  assert.equal(plan.original, report.base.row)
  for (const [i, arm] of report.arms.entries()) {
    const { row, name, norm, predicted } = arm
    assert.deepEqual({ row, name, norm, predicted }, plan.forecasts[i])
    assert.ok(Date.parse(plan.frozen) < Date.parse(arm.started))
    assert.ok(Date.parse(arm.started) < Date.parse(arm.finished))
    assert.equal(crossing(arm.margins), predicted)
    assert.equal(arm.margins.length, predicted + 1)
    assert.equal(arm.stop, predicted)
    assert.equal(arm.prefixMatch, true)
    assert.equal(arm.status, 'correct')
  }
  const [a, b] = report.arms
  assert.ok(a.margins[b.stop] < 0 && b.margins[b.stop] > 0)
  assert.ok(Math.abs(a.norm / b.norm - 1) < 0.001)
})
