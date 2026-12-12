import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { boundary, crossing, margin } from '../src/ultimaMath.js'
import {
  aggregatePanels,
  compareQuestions,
  liveCases,
  liveStats,
  excludeCalibration,
} from '../src/confirmationStats.js'

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)))
const plan = read('ultima-plan.json'),
  run = read('ultima-run.json')
const { fit, events, diamond, historical } = read('ultima-evidence.json')
const { replay, geometry, phase } = read('ultima-cycles.json')
const q = (id) => events.find((e) => e.id === id)

const row = (n, status = 'correct', ms = n, reasoning = n) => ({ status, emitted: n, reasoning, ms })
const panel = (ids, ...rows) => ({ ids, arms: rows.map((r) => ({ rows: r })) })
const short = { name: 'short', calibration: [23, 26] }
const math = { name: 'math', calibration: [] }

test('live filters surface a difference before every version has answered', () => {
  const data = panel(
    [1, 2, 3, 4],
    [row(100), null, row(90), row(95, 'wrong')],
    [],
    [],
    [row(90), row(90), null, row(95)],
    [row(90, 'invalid'), row(90, 'wrong'), null, null],
  )
  const scored = compareQuestions(data)
  assert.equal(scored.count, 0)
  const cases = liveCases(scored.cases)
  assert.deepEqual(
    cases.map((q) => q.different),
    [true, true, false, true],
  )
  assert.deepEqual(
    cases.map((q) => q.changedReasoning),
    [true, false, false, false],
  )
  assert.deepEqual(
    cases.map((q) => q.loss),
    [true, false, false, false],
  )
  assert.deepEqual(
    cases.map((q) => q.gain),
    [false, false, false, true],
  )
})

test('rank only common prompts across active versions and keep the held-out replays out', () => {
  const reports = [
    panel([13, 14, 23, 26], [row(100), row(999), row(999), row(999)], [row(50), null, row(2), row(2)], []),
    panel([13, 14], [row(400), null], [row(400), row(800)], []),
  ]
  const result = aggregatePanels([short, math], reports, ['Original', 'H1', 'H2'])
  assert.deepEqual(result.graded, [3, 3, 0])
  assert.deepEqual(result.order, [1, 0, 2])
  assert.equal(result.count, 2)
  assert.equal(result.rows[2], null)
  assert.equal(result.rows[1].tokens, 450)
  assert.equal(result.rows[1].efficiency, 25)
  assert.ok(Math.abs(result.rows[1].current.tokenSavings - 10) < 1e-8)
  const waiting = aggregatePanels([math], [panel([1], [], [row(3)], [row(2)])], ['Original', 'H1', 'H2'])
  assert.equal(waiting.count, 0)
  assert.equal(waiting.rows[1].rank, undefined)
  assert.equal(waiting.rows[1].paired, 0)
})

test('quality comes before speed and changing the comparator cannot change ranks', () => {
  const reports = [
    panel(
      [1, 2],
      [row(100), row(100, 'wrong')],
      [row(120), row(120)],
      [row(1, 'invalid'), row(1)],
      [row(100), row(100)],
      [row(5, 'wrong'), row(5, 'wrong')],
    ),
  ]
  const arms = ['Original', 'H1', 'H2', 'H10', 'timer']
  const result = aggregatePanels([math], reports, arms)
  assert.deepEqual(result.order, [3, 1, 0, 2, 4])
  assert.equal(result.rows[3].gain, 1)
  assert.equal(result.rows[2].loss, 1)
  const timer = aggregatePanels([math], reports, arms, 4)
  assert.deepEqual(timer.order, result.order)
  assert.equal(timer.rows[3].gain, 2)
  assert.equal(timer.rows[4].reference, true)
})

test('time, reasoning and total tokens each influence efficiency and equal results share a rank', () => {
  const reports = [
    panel(
      [1],
      [row(100, 'correct', 100, 80)],
      [row(100, 'correct', 80, 80)],
      [row(100, 'correct', 100, 48)],
      [row(80, 'correct', 100, 80)],
    ),
  ]
  const result = aggregatePanels([math], reports, ['Original', 'H1', 'H2', 'H10'])
  assert.deepEqual(
    result.rows.map((s) => s.efficiency),
    [0, 10, 10, 5],
  )
  assert.deepEqual(
    result.rows.map((s) => s.rank),
    [4, 1, 1, 3],
  )
})

test('Ultima keeps the frozen static design and isolates both gate comparisons', () => {
  const base = read('h53-plan.json')
  assert.deepEqual(plan.names, [...base.names, 'H7.1'])
  assert.deepEqual(
    plan.lanes.map((l) => l.calibration),
    [[23, 26], [], [], []],
  )
  for (const [i, lane] of plan.lanes.entries()) {
    assert.equal(lane.prompts, base.lanes[i].prompts)
    assert.equal(lane.targets, base.lanes[i].targets)
    assert.deepEqual(
      lane.order.filter((n) => n !== 11),
      base.lanes[i].order,
    )
    assert.equal(lane.order.length, 12)
  }
  assert.equal(
    plan.lanes.reduce((sum, lane) => sum + lane.ids.length * lane.order.length, 0),
    run.scored,
  )
  assert.equal(run.scored + run.stepwise, 692)
  assert.equal(run.cycles, read('ultima-cycles.json').plan)
  for (const order of run.order) assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4])
  for (const group of run.panels) {
    const d = read('../public/dimension-ultima-' + group + '.json')
    assert.ok(d.ids.length === d.n && d.n > 0)
  }
})

test('the two stopping inequalities and every earlier margin hold throughout the displayed region', () => {
  assert.ok(boundary(q(23), 0) > boundary(q(26), 0))
  const vertices = [
    [boundary(q(23), fit.betaMin), fit.betaMin],
    ...[23, 26].map((n) => [boundary(q(n), 1.25), 1.25]),
  ]
  for (const id of [23, 26])
    for (const point of vertices)
      assert.ok(
        q(id)
          .terms.slice(0, -1)
          .every((row) => margin(row, ...point) < 0),
      )
  assert.ok(Math.abs(crossing(q(23), fit.optimum, 1).at + crossing(q(26), fit.optimum, 1).at) < 1e-8)
  assert.deepEqual(
    events.filter((e) => !crossing(e, fit.alpha, 1).met).map((e) => e.id),
    [17, 20, 29],
  )
  assert.equal(crossing(q(23), 1, 1.25).first, 154)
  assert.deepEqual(
    diamond.map((m) => m.stop),
    [134, 134],
  )
  assert.equal(diamond[0].row, plan.candidate.row)
  assert.notEqual(diamond[0].row, diamond[1].row)
  assert.ok(historical.pairs.every((p) => Object.values(p).reduce((a, b) => a + b) === 84))
})

test('three-dimensional fit is exploratory and the two-direction identity rules out all three signs', () => {
  const [a, b, c] = geometry.identity
  assert.ok(a > 0 && b > 0 && c > 0)
  for (const point of [
    [0, 0],
    [1, 0],
    [0, 1],
  ]) {
    const f = (n) => margin(q(n).terms.at(-1), ...point)
    assert.ok(Math.abs(a * f(17) + b * f(23) + c - f(26)) < 1e-8)
  }
  assert.equal(geometry.n, 8940)
  assert.deepEqual(
    geometry.folds.filter((x) => x.worst <= 0).map((x) => x.id),
    [17, 23, 26],
  )
  assert.deepEqual(
    geometry.models.map((x) => x.worst > 0),
    [false, false, false, true],
  )
  assert.ok(geometry.points.every((p) => p.worst > 0))
})

test('the adaptive replay uses only prior margins and ties the time control', () => {
  const traces = read('../public/dimension-h52-long-block-0.json').series
  for (const c of replay.cases) {
    assert.equal(c.gate, c.timer)
    for (const [d, t] of [
      [c.atH2, c.t2],
      [c.atH1, c.t1],
    ]) {
      const w = traces[c.id][0].slice(Math.max(0, t - 512), t)
      const unit = (x) => {
        const avg = x.reduce((s, n) => s + n, 0) / x.length
        const z = x.map((v) => v - avg)
        return z.map((v) => v / Math.hypot(...z))
      }
      const u = unit(w.slice(d.lag)),
        v = unit(w.slice(0, -d.lag))
      const energy = (s) => u.reduce((sum, n, i) => sum + (n + s * v[i]) ** 2, 0)
      assert.ok(Math.abs((energy(1) - energy(-1)) / 4 - d.r) < 1e-10)
    }
  }
  assert.deepEqual(
    replay.cases.map((c) => c.atH1.lag),
    [97, 51, 105, 114],
  )
  assert.deepEqual(
    replay.totals.map((a) => a.reasoning),
    [10690, 3154, 1770, 3052, 3052],
  )
  assert.ok(replay.totals.slice(-2).every((a) => a.ms === null))
  assert.equal(phase.uniqueRows, 360)
  assert.equal(phase.stops.filter((t) => t === 686).length, 360)
  assert.deepEqual(
    read('ultima-h72.json').checks.map((r) => r.satisfied),
    [134, 135],
  )
})

test('live counts exclude calibration and deltas use common IDs while other arms are pending', () => {
  const ok = (n) => ({ status: 'correct', ms: 2 * n, emitted: n, reasoning: n - 1 })
  const p = {
    ids: [21, 22, 23, 24, 26],
    arms: [
      { rows: [ok(100), null, ok(999), ok(99), null] },
      { rows: [ok(50), ok(50), ok(120), null, null] },
      { rows: [] },
    ],
  }
  const stats = liveStats(excludeCalibration(p, [23, 26]))
  assert.equal(stats[1].correct, 2)
  assert.equal(stats[1].paired, 1)
  assert.equal(stats[1].tokenSavings, 50)
  assert.equal(stats[2], null)
})
