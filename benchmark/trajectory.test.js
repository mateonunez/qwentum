import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { timing, change, matched, predict } from '../src/trajectory.js'
import { decode, defaults, bf16, mix, exportMatrix } from '../src/physics.js'

const file = (name) => readFileSync(new URL(name, import.meta.url))
const read = (name) => JSON.parse(file(name))
const hash = (data) => createHash('sha256').update(data).digest('hex')
const data = read('../public/trajectories.json')
const high = read('../public/high.json')
const prior = read('../public/bounded.json')
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' != ' + y)
const series = (values) => values.map((margin, i) => ({ t: data.grid[i], margin }))

test('stability requires a confirmed positive suffix and distinguishes a positive start', () => {
  assert.deepEqual(timing(series([-1, 1, -1, 2, 1])), { first: 64, stable: 256, crossed: true, final: true })
  assert.equal(timing(series([-1, 1, 0, 1])).stable, null)
  assert.equal(timing(series([1, 1, 0])).stable, null)
  assert.equal(timing(series([1, 1])).stable, 0)
  assert.equal(timing(series([1, 1])).crossed, false)
  assert.equal(change(128, 0), 'earlier')
  assert.equal(change(null, 0), 'new')
  assert.equal(change(0, null), 'lost')
  assert.equal(change(0, 128), 'later')
  assert.equal(change(null, null), 'none')
})

test('trajectories are independent, unique High checkpoints on the six matched inputs', () => {
  assert.deepEqual(data.items, high.items)
  assert.equal(data.promptSha256, high.promptSha256)
  assert.equal(data.source, hash(file('../public/high.json')))
  assert.deepEqual(data.grid, [0, 64, 128, 256, 512, 1024])
  assert.deepEqual(data.anchors, [294, 54, 174])
  if (data.status === 'complete') assert.equal(data.arms.length, 5)
  const raw = file('../public/qwen4.bf16')
  const parsed = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength))
  const { a, b, theta } = defaults
  const pair = [parsed.columns[a], parsed.columns[b]]
  for (const [k, arm] of data.arms.entries()) {
    assert.equal(arm.phi, [null, ...data.anchors, data.forecast?.selected][k])
    if (k < 2) assert.equal(arm.sha256, high.arms[k].sha256)
    if (k > 0) {
      const plus = mix(...pair, theta, arm.phi)
      const minus = mix(...pair, theta, (arm.phi + 180) % 360)
      const rounded = pair.map((w, j) => w.map((v, i) => bf16(v + plus[j][i] - minus[j][i])))
      assert.equal(arm.sha256, hash(new Uint8Array(exportMatrix(parsed, defaults, { rounded }))))
    }
    if (arm.finished || data.status === 'complete') assert.equal(arm.rows.length, 6)
    for (const [j, r] of arm.rows.entries()) {
      assert.ok(!('tokens' in r) && !('output' in r))
      const expected = [...new Set(data.grid.map((t) => Math.min(t, r.end)))]
      if (arm.finished) assert.ok(r.finished)
      if (r.finished) {
        assert.equal(r.natural, r.end < 1024)
        assert.ok(r.generationMs > 0)
        assert.deepEqual(
          r.points.map((p) => p.t),
          expected,
        )
        if (k < 2) {
          const ref = prior.arms[k].samples[j]
          assert.equal(r.end, ref.reasoningTokens)
          near(r.points.at(-1).margin, ref.margin)
        }
      }
      r.points.forEach((p, i) => {
        assert.equal(p.t, expected[i])
        assert.equal(p.gaps.length, 3)
        assert.ok(p.ms > 0)
        near(Math.min(...p.gaps), p.margin)
      })
    }
  }
})

test('the frozen forecast and decision are reproducible before reading the validation phase', () => {
  if (!data.forecast) {
    assert.notEqual(data.status, 'complete')
    return
  }
  const f = data.forecast
  assert.deepEqual(f, read('trajectory-plan.json'))
  assert.ok(!data.anchors.includes(f.selected))
  assert.equal(f.scores.length, 360)
  assert.equal(f.sha256, data.arms[4].sha256)
  assert.ok(Date.parse(f.frozen) <= Date.parse(data.arms[4].started))
  assert.ok(Date.parse(f.frozen) >= Date.parse(data.arms[3].finished))
  const rows = data.arms[0].rows.map((r, j) => ({
    ...r,
    points: f.fits[j].times.map((t) => r.points.find((p) => p.t === t) ?? r.points.at(-1)),
  }))
  const rank = (s) => [s.regressions, s.lost, s.later, -s.new, -s.earlier, -s.corrections, s.cost, -s.floor]
  const compare = (a, b) => a.map((v, i) => v - b[i]).find((v) => v !== 0) ?? 0
  let best = null
  for (const [phi, score] of f.scores.entries()) {
    const candidates = f.fits.map((fit, j) => {
      const points = predict(fit, phi)
      const anchor = data.anchors.indexOf(phi)
      if (anchor >= 0) {
        const original = data.arms[1 + anchor].rows[j].points
        points.forEach((p, i) =>
          near(p.margin, i === points.length - 1 ? original.at(-1).margin : original[i].margin),
        )
      }
      return { points, finished: true }
    })
    const summary = matched(rows, candidates)
    for (const k of ['regressions', 'corrections', 'lost', 'new', 'later', 'earlier'])
      assert.equal(summary[k], score[k])
    const starts = candidates.map((r) => timing(r.points).stable)
    assert.deepEqual(starts, score.starts)
    assert.deepEqual(
      candidates.map((r) => timing(r.points).final),
      score.end,
    )
    assert.equal(
      starts.reduce((a, b) => a + (b ?? 0), 0),
      score.cost,
    )
    const floors = candidates.flatMap((r, j) =>
      r.points.filter((p) => starts[j] != null && p.t >= starts[j]).map((p) => p.margin),
    )
    near(floors.length ? Math.min(...floors) : 0, score.floor)
    if (!data.anchors.includes(phi) && (best === null || compare(rank(score), rank(f.scores[best])) < 0))
      best = phi
  }
  assert.equal(best, f.selected)
})
