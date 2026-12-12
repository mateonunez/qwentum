import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const load = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const audit = load('h5-geometry.json')
const byPeriod = new Map(
  load('dimensions.json')
    .filter((r) => r.dimension === 3)
    .map((r) => [r.period, r]),
)
const { periods, pairs, probes, first, controls } = audit
const unit = pairs.find((p) => p.plus.scale === 1)
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' vs ' + y)

test('H5 matched edit norms collapse six raw rows into exactly the two planned hashes', () => {
  const plan = load('dimension-plan.json')
  assert.deepEqual(
    periods.map((d) => d.period),
    plan.screen,
  )
  assert.deepEqual([unit.plus.hash, unit.minus.hash], plan.variants)
  assert.equal(new Set(periods.map(({ period }) => byPeriod.get(period).hash)).size, 6)
  assert.equal(new Set(periods.map((p) => p.matchedHash)).size, 2)
  const m = byPeriod.get(null)
  near(1 - (m.norm / unit.plus.norm) ** 2, audit.freeSquaredFraction)
  for (const p of periods) {
    assert.equal(p.matchedHash, p.scale > 0 ? unit.plus.hash : unit.minus.hash)
    const row = byPeriod.get(p.period)
    row.coeff.forEach((v, i) => near(v, m.coeff[i] + p.scale * (byPeriod.get(315).coeff[i] - m.coeff[i])))
    near(row.norm ** 2, m.norm ** 2 + (unit.plus.norm ** 2 - m.norm ** 2) * p.scale ** 2)
  }
})

test('H5 signed thresholds and probe gaps reproduce the original logits for every scale', () => {
  const arms = load('../public/efficiency.json').arms
  const points = arms[0].rows.flatMap((r) => r.probes.slice(0, 4))
  const gap = (p, coeff) => coeff[0] * p.close + coeff[1] * p.opening + coeff[2] * p.end - p.rival
  assert.equal(probes.length, 24)
  probes.forEach((p, i) => {
    near(p.original, points[i].close - points[i].rival)
    near(p.center, gap(points[i], byPeriod.get(null).coeff))
    near(p.center + p.slope, gap(points[i], byPeriod.get(315).coeff))
  })
  for (const { plus, minus } of pairs) {
    near(plus.norm, minus.norm)
    near(plus.scale, -minus.scale)
    for (const arm of [plus, minus]) {
      const flips = probes.flatMap((p, i) =>
        p.center + p.slope * arm.scale > 0 !== p.original > 0 ? [i] : [],
      )
      assert.deepEqual(arm.flips, flips)
      assert.deepEqual(arm.projectedQ8Flips, flips)
      const [a, b] = arm.projectedQ8Anchors
      near(arm.maxAnchorError, Math.max(Math.abs(a + 1), Math.abs(b - 2)))
    }
  }
  for (const bound of Object.values(first)) {
    const probe = probes[bound.index]
    near(probe.center + probe.slope * bound.scale, 0)
    assert.equal(bound.closes, probe.original < 0)
    assert.ok(
      probes.every((p) => Math.sign(p.center + p.slope * bound.scale * 0.99999) === Math.sign(p.original)),
    )
  }
  for (const test of controls) {
    const variant = arms.find((a) => a.tag === test.tag)
    assert.deepEqual(test.flips, [])
    const a = variant.config
    assert.ok(
      points.every(
        (p) =>
          (a.gain ? p.close * a.gain : (1 + a.a) * p.close - a.a * p.opening) > p.rival === p.close > p.rival,
      ),
    )
    assert.deepEqual(
      test.reasoningDelta,
      variant.rows.map((r, i) => r.reasoning - arms[0].rows[i].reasoning),
    )
    assert.equal(test.reasoningDelta.filter((v) => v < 0).length, 4)
  }
})

test('H5 sampling controls keep both anchors and expose the four-probe dependency', () => {
  assert.deepEqual(
    audit.leaveOneOut.map((d) => d.omitted),
    [35, 491],
  )
  for (const d of audit.leaveOneOut) {
    assert.equal(d.hashes.length, periods.length)
    assert.equal(new Set(d.hashes).size, 1)
  }
  assert.notEqual(audit.leaveOneOut[0].hashes[0], audit.leaveOneOut[1].hashes[0])
  const coefficient = periods.find((p) => p.period === 315).trapezoidScale
  assert.ok(coefficient > 4.03 && coefficient < 4.05)
  assert.deepEqual(
    periods.filter((p) => Math.sign(p.scale) !== Math.sign(p.trapezoidScale)).map((p) => p.period),
    [200, 330],
  )
})
