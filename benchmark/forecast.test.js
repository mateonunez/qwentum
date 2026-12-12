import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { decode, defaults, exportMatrix, measure } from '../src/physics.js'

const file = (name) => readFileSync(new URL(name, import.meta.url))
const read = (name) => JSON.parse(file(name))
const hash = (b) => createHash('sha256').update(new Uint8Array(b)).digest('hex')
const anchors = read('anchors.json')
const report = read('../public/benchmark-en.json')
const f = read('forecast.json')
const d = read('../public/gpqa.json')
const base = file('../public/qwen4.bf16')
const data = decode(base.buffer.slice(base.byteOffset, base.byteOffset + base.byteLength))
const close = (v, w) => assert.ok(Math.abs(v - w) < 1e-10, `${v} != ${w}`)
const mean = (values) => values.reduce((a, b) => a + b) / values.length
const nll = (v, k) => Math.log(v.reduce((sum, z) => sum + Math.exp(z - v[k]), 0))
function patch(phi) {
  if (phi === null) return hash(data.matrix)
  const p = { ...defaults, phi }
  return hash(exportMatrix(data, p, measure(data, p)))
}

test('recompute every phase from the three local probes with the discrete Fourier basis', () => {
  assert.equal(f.anchorFileSha256, hash(file('anchors.json')))
  assert.equal(f.devIdsSha256, report.idsSha256)
  assert.deepEqual(
    anchors.runs.map((r) => r.phi),
    [0, 120, 240],
  )
  for (const a of anchors.runs) {
    assert.equal(a.sha256, patch(a.phi))
    assert.equal(a.logits.length, 48)
    assert.equal(a.timing.samples.length, 48)
    assert.ok(Date.parse(a.finished) < Date.parse(f.frozen))
  }
  const local = (key) =>
    mean(report.rows.map((r) => nll(r[key].probabilities.map(Math.log), 'ABCD'.indexOf(r.expected))))
  const orig = local('before')
  close(f.developmentLoss, orig)
  close(f.observed347, orig - local('after'))
  assert.equal(f.predictedGain.length, 360)
  f.predictedGain.forEach((v, phi) => {
    const predicted = report.rows.map((r, j) => {
      const values = [0, 1, 2, 3].map((k) =>
        anchors.runs.reduce(
          (sum, a) => sum + (a.logits[j][k] * (1 + 2 * Math.cos(((phi - a.phi) * Math.PI) / 180))) / 3,
          0,
        ),
      )
      return nll(values, 'ABCD'.indexOf(r.expected))
    })
    close(v, orig - mean(predicted))
  })
  const ranked = f.predictedGain.map((_, i) => i).sort((a, b) => f.predictedGain[b] - f.predictedGain[a])
  const p = ranked[0]
  assert.deepEqual(f.selected, [
    p,
    ranked.find((i) => Math.abs(p - i) >= 45 && Math.abs(p - i) <= 315),
    ranked.at(-1),
  ])
})

test('the live GPQA report preserves the forecast, run order, matrix and paired denominators', () => {
  assert.equal(d.setup.forecastSha256, hash(file('forecast.json')))
  assert.deepEqual(d.forecast, f)
  assert.notEqual(d.setup.idsSha256, f.devIdsSha256)
  assert.equal(d.setup.items, 198)
  assert.ok(d.setup.maxInput < d.setup.context)
  const phases = [null, ...f.selected]
  assert.deepEqual(
    d.runs.map((r) => r.phi),
    phases.slice(0, d.runs.length),
  )
  if (d.status === 'complete') assert.equal(d.runs.length, phases.length)
  for (const [i, r] of d.runs.entries()) {
    assert.ok(Date.parse(r.started) > Date.parse(f.frozen))
    assert.equal(r.sha256, patch(r.phi))
    assert.ok(r.n >= 0 && r.correct >= 0 && r.correct <= r.n && r.n <= d.setup.items)
    if (i < d.runs.length - 1 || d.status === 'complete') assert.equal(r.n, d.setup.items)
    if (i && r.n) {
      assert.equal(r.correct - r.baseCorrect, r.wins - r.losses)
      assert.ok(r.wins + r.losses <= r.flips && r.flips <= r.n)
      if (r.n === d.setup.items) {
        assert.equal(r.baseCorrect, d.runs[0].correct)
        close(r.pairedGain, d.runs[0].loss - r.loss)
        assert.ok(r.interval.length === 2 && r.interval[0] <= r.interval[1])
      } else assert.equal(r.interval, null)
    }
  }
})

test('completed arms match saved raw letter logits, scores and input lengths', () => {
  if (!d.runs[0].finished) return
  const scores = read('gpqa-scores.json')
  assert.deepEqual(scores.setup, d.setup)
  d.runs.forEach((r, i) => {
    if (!r.finished) return
    const saved = scores.runs[i]
    assert.equal(saved.sha256, r.sha256)
    assert.equal(saved.runtime, 'Q8_0')
    assert.equal(saved.items.length, 198)
    assert.equal(saved.items.filter((it) => it.correct).length, r.correct)
    close(mean(saved.items.map((it) => it.loss)), r.loss)
    const base = scores.runs[0].items
    for (const [j, it] of saved.items.entries()) {
      assert.equal(it.input, base[j].input)
      assert.ok(it.ms > 0)
      assert.equal(it.logits.indexOf(Math.max(...it.logits)), it.pick)
      assert.ok(
        [0, 1, 2, 3].some(
          (k) => Math.abs(nll(it.logits, k) - it.loss) < 1e-10 && (k === it.pick) === it.correct,
        ),
      )
    }
    if (i) {
      assert.equal(r.wins, saved.items.filter((it, j) => it.correct && !base[j].correct).length)
      assert.equal(r.losses, saved.items.filter((it, j) => !it.correct && base[j].correct).length)
      assert.equal(r.increased, saved.items.filter((it, j) => it.loss < base[j].loss).length)
      assert.deepEqual(
        r.changedItems,
        saved.items.flatMap((it, j) => (it.pick === base[j].pick ? [] : [j + 1])),
      )
      assert.equal(r.flips, saved.items.filter((it, j) => it.pick !== base[j].pick).length)
    }
  })
})
