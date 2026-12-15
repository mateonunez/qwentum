import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readNativeStudy } from './nativeStudy.js'
import data from './native-study-v1.json' with { type: 'json' }
import plan from './convergence-plan-v1.json' with { type: 'json' }
import replay from './semantic-convergence-v1.json' with { type: 'json' }

const read = (d) => readNativeStudy(d, plan, replay.plan)

test('native observations are an aggregate supplement, with no ranking or promotion path', () => {
  const blob = readFileSync(new URL('./native-study-v1.json', import.meta.url))
  assert.equal(
    createHash('sha256').update(blob).digest('hex'),
    '7bbcbb7ce049eb1b610d9d26ec1d7d94b379398794d61de24d24569ccc5d8176',
  )
  assert.equal(data.study, '8cfa771e54e1ae2a7b5d9c8d2e754cc92c3a2b0e52fcea56bc2f9d210145620b')
  assert.equal(data.split, 'development')
  const native = read(data)
  const scan = (node) => {
    if (node !== null && typeof node === 'object') Object.values(node).forEach(scan)
    else assert.ok(node === null || typeof node === 'boolean' || Number.isFinite(node))
  }
  scan(native)
  assert.ok(native)
  assert.equal(native.P117.eligible, false)
  assert.equal(native.P118.eligible, false)
  assert.equal(native.P118.nativeSavings, null)
  assert.equal(replay.development.fullAnswers, null)
})

test('the 35 supported r2 points and the five selected r1 targets have different denominators', () => {
  const { sensitivity, r2 } = read(data)
  assert.equal(r2.cloneAfterDraw.paired, 35)
  assert.equal(r2.cloneAfterDraw.changedFirst, 32)
  assert.equal(r2.cloneAfterDraw.changedStatus, 22)
  assert.deepEqual([r2.confirmed, r2.changedStatusPredicted], [14, 10])
  assert.equal(sensitivity.agreement.at(-1), 4)
  assert.deepEqual(
    ['H16', 'H37', 'H31'].map((k) => {
      const r = sensitivity.schedules[k]
      return [r.selected, r.outcomes['after-draw-t'].correct, r.agreement.at(-1)]
    }),
    [
      [5, 2, 1],
      [5, 1, 0],
      [5, 1, 0],
    ],
  )
})

test('an extra correct answer hides a loss and the motion ablation makes the same decisions', () => {
  const { P118: p, earlyTransitions } = read(data)
  assert.deepEqual([p.groups, p.reached, p.missing, p.sameWithoutMotion], [6, 72, 0, 18])
  assert.deepEqual(p.policies.freeze, p.policies.quiet)
  const f = p.policies.freeze
  assert.deepEqual([f.triggered.all, f.pairs.correct, f.pairs.strictGained, f.pairs.strictLost], [4, 7, 2, 1])
  assert.deepEqual([f.savedEmitted, f.withoutBest], [7820, 3759])
  assert.equal(earlyTransitions.wrong.correct, 1)
  assert.equal(earlyTransitions.unfinished.correct, 1)
  assert.equal(earlyTransitions.correct.wrong, 1)
})

test('the speculative streams diverged before a tie-break could choose another donor', () => {
  const { P117: p } = read(data)
  assert.equal(p.parity, false)
  assert.equal(p.matchesPilot, true)
  assert.equal(p.controls.repeat.firstDifference, null)
  for (const name of ['text', 'signs']) {
    assert.equal(p.controls[name].firstDifference, 43)
    assert.deepEqual(p.controls[name].fork, { batchOffset: 0, checks: 5, tieBeforeDifference: false })
  }
})

test('missing evidence, invented timing, grade drift and false parity stay out of the reader', () => {
  for (const change of [
    (d) => delete d.outputs.exact,
    (d) => d.r2.cloneAfterDraw.paired++,
    (d) => d.sensitivity.schedules.H37.outcomes.reset.correct--,
    (d) => (d.P118.nativeSavings = 0),
    (d) => d.P118.reached--,
    (d) => d.P118.policies.freeze.pairs.strictLost--,
    (d) => delete d.P118.policies.margin,
    (d) => d.earlyTransitions.wrong.correct--,
    (d) => (d.P117.controls.serial.firstDifference = 0),
    (d) => delete d.P117.controls.text.fork,
    (d) => (d.P117.parity = true),
    (d) => (d.P117.eligible = true),
  ]) {
    const row = structuredClone(data)
    change(row)
    assert.equal(read(row), null)
  }
  assert.equal(read(null), null)
})
