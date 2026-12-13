import test from 'node:test'
import assert from 'node:assert/strict'
import {
  temporalView,
  temporalId,
  temporalPlans,
  paired,
  followupId,
  interferenceId,
  initialShifts,
} from '../src/temporalGpqa.js'
import { signals } from '../research/monitor.js'
import { readFileSync } from 'node:fs'

const hashes = [temporalId, followupId, interferenceId]
function fixture() {
  const [a, b, c] = temporalPlans
  const report = (spec) => ({
    plan: hashes[temporalPlans.indexOf(spec)],
    id: spec.id,
    status: 'queued',
    panels: spec.lanes.map((l) => ({
      ...l,
      arms: spec.arms.map((name) => ({ name, rows: l.ids.map(() => null) })),
    })),
  })
  const controls = [...new Set([...a.controls, ...c.controls])]
  const panels = a.lanes.map((l) => ({
    ...l,
    arms: Array.from({ length: 59 }, (_, i) => ({
      name: controls[i] ?? 'Mock' + i,
      rows: l.ids.map(() => null),
    })),
  }))
  return [
    report(a),
    { plan: a.parent, weights: a.weights, panels, stage: 'score' },
    panels[0],
    false,
    report(b),
    false,
    report(c),
    false,
  ]
}

test('the 59-arm roster stays separate and temporal stages are chained', () => {
  const args = fixture()
  const [first, data, , , next] = args
  let view = temporalView(...args)
  assert.equal(view.sources[0].arms.length, 59)
  assert.equal(view.next.sources[0].arms.length, 61)
  assert.equal(view.done, 0)
  next.panels[0].arms[0].rows[0] = {}
  assert.equal(temporalView(...args).next, null)
  data.stage = 'selection'
  first.seals = ['a', 'b']
  next.seals = ['a', 'b', 'c']
  assert.equal(temporalView(...args).next, null)
  first.status = 'complete'
  for (const p of first.panels) for (const a of p.arms) a.rows.fill({})
  view = temporalView(...args)
  assert.equal(view.done, 62)
  assert.equal(view.next.done, 1)
  assert.equal(view.current.id, next.id)
  assert.equal(data.panels[0].arms.length, 59)
  next.seals[0] = 'other'
  assert.equal(temporalView(...args).next, null)
  first.panels[0].ids = [99]
  assert.equal(temporalView(...args), null)
})
test('H38 follows both batches and remains separate in the monitor', () => {
  const args = fixture()
  const [first, data, short, , next, , third] = args
  const row = { status: 'correct', ms: 123, reasoning: 12 }
  assert.equal(temporalView(...args).batches[2].done, 0)
  third.panels[0].arms[0].rows[0] = row
  assert.equal(temporalView(...args).batches[2], null)
  data.stage = 'selection'
  first.seals = ['a', 'b']
  next.seals = ['a', 'b', 'c']
  third.seals = ['a', 'b', 'c', 'd']
  for (const batch of [first, next]) {
    assert.equal(temporalView(...args).batches[2], null)
    batch.status = 'complete'
    for (const p of batch.panels) for (const a of p.arms) a.rows.fill(row)
  }
  short.arms.find((a) => a.name === 'H31').rows[0] = row
  const view = temporalView(...args)
  assert.equal(view.current.id, third.id)
  assert.equal(view.batches[2].done, 1)
  assert.equal(
    signals(
      short,
      view.batches.map((b) => b.report.panels[0]),
    ).find((x) => x.name === 'H38-C').n,
    1,
  )
  assert.equal(short.arms.length, 59)
  third.seals[2] = 'wrong'
  assert.equal(temporalView(...args).batches[2], null)
})
test('initial H38 contrasts ignore missing or mismatched data and separate ties', () => {
  const panel = fixture()[6].panels[0]
  for (const [j, arm] of panel.arms.entries()) {
    arm.rows[0] = { others: 'abc', stopLogit: [1, 0, 3][j] }
    arm.rows[1] = { others: 'def', stopLogit: [5, 5, 7][j] }
    arm.rows[2] = { others: String(j), stopLogit: 0 }
  }
  const x = initialShifts(panel)
  assert.deepEqual(x[0], { id: panel.ids[0], plus: -1, minus: 2, opposed: true })
  assert.equal(x[1].opposed, false)
  assert.equal(x[2], null)
  assert.equal(x[3], null)
})
test('paired counts separate recoveries, wrong, invalid and unfinished', () => {
  const row = (status) => ({ status, reasoning: 11, emitted: 12, ms: 48 })
  const m = paired(
    ['correct', 'correct', 'wrong', 'invalid', 'unfinished', 'wrong'].map(row),
    ['wrong', 'unfinished', 'correct', 'wrong', 'correct'].map(row),
  )
  assert.deepEqual(m, {
    n: 5,
    correct: 2,
    gains: 2,
    fixes: 1,
    losses: 2,
    newWrong: 1,
    newInvalid: 1,
    wrong: 1,
    invalid: 1,
    unfinished: 1,
    reasoning: 0,
    emitted: 0,
    ms: 0,
  })
})
test('temporal output files are isolated from the public common run', () => {
  for (const [i, plan] of temporalPlans.entries()) {
    const output = JSON.parse(
      readFileSync(new URL('../public/dimension-' + plan.id + '.json', import.meta.url)),
    )
    assert.equal(output.plan, hashes[i])
    assert.equal(plan.generations, i ? 93 : 62)
    assert.deepEqual(
      output.panels.map((p) => p.arms.map((a) => a.name)),
      [plan.arms, plan.arms],
    )
  }
})
