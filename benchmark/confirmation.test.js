import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compareQuestions, phaseSelection } from '../src/confirmationStats.js'

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const report = (...arms) => ({ ids: arms[0].map((_, i) => i + 13), arms: arms.map((rows) => ({ rows })) })
const right = { status: 'correct', choice: 0, reasoning: 95, emitted: 100, ms: 200 }
const wrong = { status: 'wrong', choice: 1, reasoning: 45, emitted: 50, ms: 150 }
const timeout = { status: 'unfinished', choice: null, reasoning: 1024, emitted: 1024, ms: 2000 }

test('An arm running ahead does not enter the paired scores', () => {
  const { count, done, cases, stats } = compareQuestions(report([right, right], [wrong, null], [null, null]))
  assert.equal(count, 0)
  assert.equal(done, 3)
  assert.ok(cases.every((c) => !c.ready && !c.gain && !c.loss && !c.different))
  assert.ok(stats.every((s) => !s.correct && !s.wrong && !s.tokens && s.tokenSavings === undefined))
})

test('Paired costs use sums and gains separate fixes from new deliveries', () => {
  const { count, done, cases, stats } = compareQuestions(
    report(
      [right, wrong, timeout, wrong, right],
      [wrong, right, right, { ...wrong, choice: 3 }, null],
      [right, wrong, timeout, wrong, timeout],
    ),
  )
  assert.equal(count, 4)
  assert.equal(done, 14)
  assert.deepEqual(
    cases.filter((c) => c.gain).map((c) => c.id),
    [14, 15],
  )
  assert.deepEqual(
    cases.filter((c) => c.loss).map((c) => c.id),
    [13],
  )
  assert.deepEqual(
    cases.filter((c) => c.different).map((c) => c.id),
    [13, 14, 15, 16],
  )
  assert.equal(stats[1].losses, 1)
  assert.equal(stats[1].fixes, 1)
  assert.equal(stats[1].deliveries, 1)
  assert.equal(stats[1].tokenSavings, 100 * (1 - 300 / 1224))
  assert.equal(stats[1].timeSavings, 100 * (1 - 700 / 2500))
  assert.equal(stats[2].timeSavings, 0)
})

test('Primary protocol stays disjoint from the pilot and counterbalances the three versions', () => {
  const plan = load('confirmation-plan.json')
  const pilot = load('efficiency-plan-0-12.json')
  assert.deepEqual(plan.configs, pilot.arms)
  assert.deepEqual([...plan.orders].sort(), ['012', '021', '102', '120', '201', '210'])
  assert.equal(plan.blockSize * plan.orders.length, 84)
  assert.equal(plan.budget, 1024)
  const data = load('../public/confirmation.json')
  assert.deepEqual(
    data.ids,
    Array.from({ length: 84 }, (_, i) => 13 + i),
  )
  assert.ok(Date.parse(plan.frozen) <= Date.parse(data.started))
  for (const [i, run] of data.runs.entries()) {
    const block = Math.floor(i / 3)
    assert.equal(run.arm, Number(plan.orders[block][i % 3]))
    assert.deepEqual(
      run.indices,
      Array.from({ length: 14 }, (_, j) => 14 * block + j),
    )
  }
})

test('Reports align with frozen rows and audited results whenever available', () => {
  const plan = load('confirmation-plan.json')
  const audit = load('../public/confirmation-audit.json')
  for (const name of ['', '-long', '-transfer']) {
    const data = load('../public/confirmation' + name + '.json')
    if (['paused', 'queued'].includes(data.status)) continue
    const { cases, count, stats } = compareQuestions(data)
    assert.deepEqual(
      data.arms.map((a) => a.config),
      plan.configs,
    )
    if (name === '-long') {
      assert.deepEqual(data.ids, audit.discordant)
      assert.equal(data.budget, 4096)
    }
    if (name === '-transfer') assert.equal(data.n, 16)
    for (const { rows, ready } of cases)
      if (ready) {
        assert.equal(new Set(rows.map((r) => r.others)).size, 1)
        assert.equal(new Set(rows.map((r) => r.stopLogit)).size, 3)
        assert.ok(rows.every((r) => r.emitted <= data.budget && r.emitted > 0 && r.ms >= r.firstMs))
      }
    if (data.status === 'complete') assert.equal(count, data.n)
    if (name || audit.status !== 'complete') continue
    assert.equal(audit.plan, data.plan)
    assert.deepEqual(
      cases.filter((q) => q.different).map((q) => q.id),
      audit.discordant,
    )
    for (const [i, s] of stats.entries()) {
      const a = audit.arms[i]
      assert.equal(a.tokens, s.tokens)
      assert.equal(a.outcomes.correct ?? 0, s.correct)
      assert.equal(a.outcomes.wrong ?? 0, s.wrong)
      assert.equal(a.losses.length, s.losses)
      assert.equal(a.fixes.length, s.fixes)
      assert.equal(a.deliveries.length, s.deliveries)
      assert.ok(Math.abs(a.timeSavings - s.timeSavings) < 1e-8)
      assert.equal(
        a.passed,
        s.tokenSavings >= 15 &&
          s.timeSavings >= 10 &&
          !s.losses &&
          s.correct >= stats[0].correct &&
          a.tokenCI[0] > 0,
      )
    }
  }
})

test('H3 uses a fresh control and a prospectively selected 28-question slice', () => {
  const lock = load('confirmation-blend-plan.json')
  const primary = load('../public/confirmation.json')
  const data = load('../public/confirmation-blend.json')
  assert.deepEqual(lock.ids, primary.ids.slice(-28))
  assert.equal(lock.parent, primary.plan)
  assert.deepEqual(lock.configs[0], primary.arms[0].config)
  assert.equal(lock.configs[1].mixShare, 0.5)
  assert.equal(lock.configs[1].scaleShare, 0.5)
  for (const run of primary.runs.filter((r) => r.indices.some((i) => i >= 56)))
    assert.ok(run.started > lock.frozen)
  if (['paused', 'queued'].includes(data.status)) return
  assert.deepEqual(data.ids, lock.ids)
  assert.deepEqual(
    data.arms.map((a) => a.config),
    lock.configs,
  )
  const { count, stats } = compareQuestions(data)
  if (data.status === 'complete') assert.equal(count, 28)
  const audit = load('../public/confirmation-blend-audit.json')
  if (audit.status !== 'complete') return
  assert.equal(audit.plan, data.plan)
  assert.deepEqual(audit.controlDifferences, [])
  const h3 = stats[1]
  assert.equal(
    audit.arms[1].passed,
    h3.tokenSavings >= 15 &&
      h3.timeSavings >= 10 &&
      !h3.losses &&
      !h3.invalid &&
      audit.arms[1].tokenCI[0] > 0,
  )
})

test('Reasoning changes even when the answer stays correct, independent of total output', () => {
  const first = { ...right, reasoning: 80 }
  const second = { ...right, reasoning: 60 }
  const { cases, stats } = compareQuestions(
    report([first, null, { ...right, reasoning: 0 }], [second, right, first], [right, null, right]),
  )
  assert.equal(cases[0].different, false)
  assert.equal(cases[0].changedReasoning, true)
  assert.deepEqual(cases[0].deltas[1], { tokens: -20, percent: -25 })
  assert.equal(cases[1].changedReasoning, false)
  assert.deepEqual(cases[1].deltas, [null, null, null])
  assert.deepEqual(cases[2].deltas[1], { tokens: 80, percent: null })
  assert.equal(stats[1].reasoning, 140)
  assert.equal(stats[1].tokenSavings, 0)
  assert.equal(stats[1].reasoningSavings, -75)
})

test('Selective projection reproduces both anchors and checks every recorded stop margin', () => {
  const fit = load('selective.json')
  const rows = load('../public/efficiency.json').arms[0].rows
  const anchor = fit.traces[fit.fitIndex]
  assert.equal(anchor.id, 66)
  assert.equal(anchor.split, 'diamond')
  assert.equal(fit.changed, 2044)
  assert.ok(Math.abs(anchor.points[0].delta + 1) < 1e-10)
  assert.ok(Math.abs(anchor.points.at(-1).delta - 2) < 1e-10)
  for (const [i, r] of fit.traces.entries()) {
    for (const point of r.points) {
      const p = rows[i].probes.find((x) => x.t === point.token)
      assert.ok(Math.abs(point.delta - ((fit.close - 1) * p.close + fit.opening * p.opening)) < 1e-10)
      assert.equal(point.flipped, p.close > p.rival !== p.close + point.delta > p.rival)
    }
  }
  const replay = load('../public/selective-replay.json')
  if (replay.status !== 'complete') return
  assert.equal(replay.arms[1].config.row, fit.row)
  assert.equal(compareQuestions(replay).count, 6)
  for (const [i, r] of replay.arms[0].rows.entries()) {
    assert.equal(r.others, replay.arms[1].rows[i].others)
    for (const key of ['emitted', 'reasoning', 'status']) assert.equal(r[key], rows[i][key])
  }
})

test('Period search excludes clipped targets and keeps the sign control visible', () => {
  const results = load('period.json')
  assert.deepEqual(
    results.map((r) => r.n),
    [6, 6, 5, 5, 5],
  )
  assert.deepEqual(results[0].periods, [319, 317, 308, 314, 313, 315])
  assert.equal(results[0].time.sign, 4)
  assert.equal(results[0].last.sign, 5)
  assert.equal(results[0].permutationsAtLeastAsGood, 234)
})
test('H4 has disjoint fit and check rows and four static edits with the same wave dimension', () => {
  const plan = load('spectral-plan.json')
  assert.equal(plan.grid.length, 36)
  assert.equal(plan.grid.at(-1), 512)
  assert.equal(plan.parameterCount, 6)
  const fit = load('../public/spectral.json')
  if (!fit.arms.length) return
  assert.equal(fit.arms.length, 4)
  assert.ok(fit.maxRelativeError <= plan.limits.maxRelativeError)
  assert.ok(fit.maxStopError <= plan.limits.maxStopError)
  assert.deepEqual(fit.arms[0].freq, plan.riemann)
  assert.equal(new Set(fit.configs.map((c) => c.row)).size, 5)
  for (const arm of fit.arms) {
    assert.equal(arm.coef.length, 6)
    assert.equal(arm.freq.length, 3)
    assert.ok(arm.rmse >= 0)
    for (const [i, t] of plan.grid.entries()) {
      const y = arm.freq.reduce(
        (v, f, j) =>
          v + arm.coef[j] * Math.cos(f * Math.log1p(t)) + arm.coef[j + 3] * Math.sin(f * Math.log1p(t)),
        0,
      )
      assert.ok(Math.abs(y - arm.curve[i]) < 1e-8)
    }
  }
  if (fit.status === 'complete') {
    const run = load('../public/spectral-test.json')
    if (fit.phase === 'fit') {
      // The common-panel runner freezes all four edits without launching the standalone pilot.
      const common = load('unified-plan.json')
      assert.equal(common.spectral, fit.plan)
      assert.equal(fit.done, 216)
      assert.equal(fit.total, fit.done)
      assert.deepEqual(fit.configs.slice(1).map(a => a.name), common.arms.filter(n => n.startsWith('H4-')))
      assert.equal(run.status, 'paused')
      assert.deepEqual(run.arms, [])
      return
    }
    assert.equal(fit.phase, 'done')
    assert.deepEqual(
      run.arms.map((a) => a.config),
      fit.configs,
    )
    assert.equal(compareQuestions(run).count, 12)
    assert.deepEqual(fit.controlDifferences, [])
  }
})
test('Third direction separates the six periods while the mirror preserves both anchor shifts and edit norm', () => {
  const rows = load('dimensions.json')
  const plan = load('dimension-plan.json')
  for (const n of [2, 3]) {
    const hashes = rows.filter((r) => r.dimension === n && Number.isFinite(r.period)).map((r) => r.hash)
    assert.equal(hashes.length, 6)
    assert.equal(new Set(hashes).size, n === 2 ? 1 : 6)
  }
  const [point, mirror] = plan.variants.map((hash) => rows.find((r) => r.hash === hash))
  const min = rows.find((r) => r.dimension === 3 && r.period === null)
  for (const [j, c] of min.coeff.entries())
    assert.ok(Math.abs(2 * c - point.coeff[j] - mirror.coeff[j]) < 1e-10)
  assert.ok(Math.abs(point.norm - mirror.norm) < 1e-12)
  assert.equal(point.changed, 2048)
  assert.equal(point.flips, 0)
  const run = load('../public/dimension-test.json')
  if (run.status !== 'complete') return
  assert.equal(compareQuestions(run).count, 12)
  assert.deepEqual(
    run.arms.slice(1, 3).map((a) => a.config.row),
    plan.variants,
  )
  assert.deepEqual(load('../public/dimension-fit.json').controlDifferences, [])
})

test('Live follows the active run and manual selection survives stage changes', () => {
  const statuses = ['complete', 'running', 'paused', 'paused']
  assert.deepEqual(phaseSelection(statuses, null, 0), { stage: 1, running: 1 })
  assert.equal(phaseSelection(statuses, 0, 1).stage, 0)
  assert.equal(phaseSelection(['complete', 'complete', 'paused', 'paused'], null, 1).stage, 1)
  assert.equal(phaseSelection(['complete', 'complete', 'starting', 'paused'], null, 1).stage, 2)
  assert.equal(phaseSelection(statuses, 3, 1).stage, 3)
})
