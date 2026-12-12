import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { decode, defaults, exportMatrix, measure, bf16 } from '../src/physics.js'

const file = (name) => readFileSync(new URL(name, import.meta.url))
const json = (name) => JSON.parse(file(name))
const hash = (a) => createHash('sha256').update(new Uint8Array(a)).digest('hex')
const f = json('margin-plan.json')
const live = json('../public/margins.json')
const prev = json('gpqa-scores.json')
const bytes = file('../public/qwen4.bf16')
const data = decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
const abs = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`)

test('opposite phases implement the direct complex edit and change only two BF16 columns', () => {
  for (const arm of f.arms) {
    const p = { ...defaults, phi: arm.phi }
    if (arm.mode === 'base') {
      assert.equal(hash(data.matrix), arm.sha256)
      continue
    }
    const m = measure(data, p)
    if (arm.mode === 'contrast') {
      const [a, b] = m.before
      const x = Math.SQRT2 * Math.cos((p.phi * Math.PI) / 180)
      const y = Math.SQRT2 * Math.sin((p.phi * Math.PI) / 180)
      m.rounded = [
        a.map((v, i) => bf16(v + x * b[i] + (i % 2 ? 1 : -1) * y * b[i ^ 1])),
        b.map((v, i) => bf16(v - x * a[i] + (i % 2 ? 1 : -1) * y * a[i ^ 1])),
      ]
    }
    assert.equal(hash(exportMatrix(data, p, m)), arm.sha256)
    assert.ok(Math.abs(arm.energyRatio - (arm.mode === 'contrast' ? 3 : 1)) < 0.001)
  }
})

test('the frozen decisions maximize corrections and protect every originally correct answer', () => {
  assert.deepEqual(live.forecast, f)
  assert.equal(live.setup.plan, hash(file('margin-plan.json')))
  assert.equal(f.source, hash(file('gpqa-scores.json')))
  assert.equal(live.setup.banks.diamond.ids, prev.setup.idsSha256)
  assert.equal(live.setup.banks.main.n, 250)
  for (const c of Object.values(f.curves)) {
    assert.equal(c.wins.length, 360)
    for (let p = 0; p < 360; p++) {
      assert.equal(c.wins[p], c.crossing.filter((a) => a.original < 0 && a.values[p] > 0).length)
      assert.equal(c.losses[p], c.crossing.filter((a) => a.original > 0 && a.values[p] <= 0).length)
      assert.equal(c.wins[p] > 0, c.rescue[p] > 0)
      assert.equal(c.losses[p] === 0, c.safety[p] > 0)
    }
  }
  const c = f.curves.contrast
  const feasible = c.wins.flatMap((w, i) => (w && !c.losses[i] ? [i] : []))
  const best = (i) => Math.min(c.rescue[i], c.safety[i])
  assert.equal(f.primary, feasible.sort((i, j) => c.wins[j] - c.wins[i] || best(j) - best(i))[0])
  assert.equal(f.secondary, feasible.sort((i, j) => c.wins[j] - c.wins[i] || c.rescue[j] - c.rescue[i])[0])
  assert.equal(f.arms[4].sha256, f.arms[0].sha256)
})

test('live snapshots contain only paired comparisons and correct before/after margins', () => {
  const done = live.status === 'complete'
  if (done) assert.equal(live.runs.length, f.arms.length)
  const complete = live.runs.filter((r) => r.finished)
  const saved = complete.length ? json('margin-scores.json') : null
  if (saved) assert.deepEqual(saved.setup, live.setup)
  for (const [i, r] of live.runs.entries()) {
    assert.ok(Date.parse(r.started) > Date.parse(f.frozen))
    assert.equal(r.sha256, f.arms[i].sha256)
    if (r.mode !== 'base') assert.equal(r.correct - r.baseCorrect, r.wins.length - r.losses.length)
    if (!r.finished) {
      assert.ok(!done)
      continue
    }
    const items = saved.runs[i].items
    assert.equal(items.length, live.setup.banks[r.split].n)
    assert.equal(r.n, items.length)
    assert.equal(r.correct, items.filter((a) => a.correct).length)
    if (r.mode === 'base') continue
    const base = (r.split === 'diamond' ? prev.runs[0] : saved.runs[3]).items
    const idx = (fn) => items.flatMap((a, k) => (fn(a, base[k]) ? [k + 1] : []))
    assert.deepEqual(
      r.wins,
      idx((a, b) => a.correct && !b.correct),
    )
    assert.deepEqual(
      r.losses,
      idx((a, b) => !a.correct && b.correct),
    )
    items.forEach((v, k) => assert.equal(v.input, base[k].input))
    for (const a of r.changes) {
      assert.equal(a.before > 0, base[a.id - 1].correct)
      assert.equal(a.after > 0, items[a.id - 1].correct)
      const source = f.curves[r.mode].crossing.find((c) => c.id === a.id)
      if (a.predicted !== null) abs(a.predicted, source.values[r.phi])
    }
  }
})

test('original letter frequencies match both sets of measured logits', () => {
  const audit = json('baseline-check.json')
  const raw = json('margin-scores.json')
  for (const [item, record] of [
    [audit, prev.runs[0]],
    [audit.main, raw.runs[3]],
  ]) {
    const counts = [0, 0, 0, 0]
    for (const { logits } of record.items) counts[logits.indexOf(Math.max(...logits))]++
    assert.deepEqual(counts, item.choices)
    assert.equal(record.items.filter((it) => it.correct).length, item.correct)
    assert.equal(
      item.labels.reduce((a, b) => a + b),
      record.items.length,
    )
  }
})

test('the independent result counts wrong-to-wrong changes separately', () => {
  if (live.status !== 'complete') return
  const [a, b] = json('margin-scores.json')
    .runs.slice(-2)
    .map((r) => r.items)
  const pick = (r) => r.logits.indexOf(Math.max(...r.logits))
  const changed = a.flatMap((r, i) => (pick(r) !== pick(b[i]) ? [i] : []))
  const other = changed.filter((i) => !a[i].correct && !b[i].correct)
  assert.equal(changed.length, other.length + live.runs[4].wins.length + live.runs[4].losses.length)
  assert.equal(other.length, 1)
})
