import test from 'node:test'
import assert from 'node:assert/strict'
import { freeze, score } from './batch.mjs'
import { historical, signTail } from './evaluate.js'
import { routeFor } from '../../src/routes.js'
import examples from './examples.json' with { type: 'json' }

const digest = (n) => n.toString(16).padStart(64, '0')
function sample(n = 12, id = 1, goal = 'speed') {
  const questions = Array.from({ length: n }, (_, i) => 'test-' + i)
  const plan = {
    version: 1,
    id: 'Sim' + id,
    goal,
    family: 'phase',
    split: 'fresh',
    cost: 'native',
    supported: true,
    setupMs: 1000,
    implementation: digest(id),
    protocol: digest(0),
    fit: ['train'],
    questions,
    reference: 'Stock',
    control: 'Flat',
    ablation: 'zero-phase',
  }
  const record = (ms, emitted, status = 'correct') => ({
    ms,
    emitted,
    reasoning: emitted - 1,
    status,
    sequence: digest(345),
  })
  const rows = questions.map((id) => ({
    id,
    reference: record(100, 100),
    control: record(90, 90),
    candidate: record(60, 70),
  }))
  if (goal === 'exact')
    for (const r of rows)
      for (const x of [r.reference, r.control, r.candidate]) {
        x.emitted = 100
        x.reasoning = 99
      }
  if (goal === 'quality') for (const r of rows) r.reference.status = r.control.status = 'wrong'
  return { plan, rows }
}
const run = (t) => score([t], freeze([t.plan])).results[0]
function repeat(t) {
  t.replication = structuredClone(t.rows)
  for (const x of t.replication) x.candidate.ms += 1
  return t
}

test('the 100-slot batch handles fresh, repeated observations without disclosing question IDs', () => {
  const trials = Array.from({ length: 100 }, (_, i) =>
    repeat(sample(12, i + 1, ['speed', 'quality', 'exact'][i % 3])),
  )
  const lock = freeze(trials.map((t) => t.plan))
  const result = score(trials, lock)
  assert.equal(result.results.length, 100)
  assert.ok(result.results.every((x) => x.verdict === 'review'))
  assert.ok(!JSON.stringify(result).includes('test-0'))
  assert.throws(() => score([...trials, sample(12, 101)]), /1–100/)
  assert.throws(() => score([trials[0], trials[0]]), /Duplicate/)
  assert.throws(() => score(trials.slice(1), lock), /changed/)
})
test('locking binds policy, control and fit set before selection', () => {
  const t = repeat(sample())
  assert.equal(score([t]).results[0].reason, 'seal')
  const lock = freeze([t.plan])
  t.plan.control = 'Different'
  assert.throws(() => score([t], lock), /changed/)
  t.plan.fit = ['test-1']
  assert.throws(() => run(t), /separation/)
  t.plan.fit = []
  t.plan.ablation = 'random'
  assert.throws(() => run(t), /zero-phase/)
  const d = sample(6, 2)
  d.plan.split = 'development'
  assert.throws(() => score([d, sample()]), /Reused/)
})
test('sparse, incomplete and duplicate observations cannot advance', () => {
  const t = sample()
  t.rows.pop()
  assert.equal(run(t).reason, 'incomplete')
  t.rows.push(t.rows[0])
  assert.throws(() => run(t), /duplicate/)
  assert.equal(run(sample(4)).reason, 'small')
  const zero = sample()
  zero.rows[0].candidate.ms = 0
  assert.throws(() => run(zero), /active ms/)
})
test('family correction counts questions and ignores tied pairs', () => {
  assert.ok(Math.abs(signTail(6, 0) - 1 / 64) < 1e-12)
  assert.ok(Math.abs(signTail(2, 2) - 11 / 16) < 1e-12)
  assert.ok(Math.abs(signTail(1, 3) - 15 / 16) < 1e-12)
  assert.equal(signTail(0, 0), 1)
  assert.equal(run(repeat(sample(10))).reason, 'uncertain')
  assert.equal(run(repeat(sample(11))).verdict, 'review')
  const t = sample(11)
  t.rows[0].candidate.ms = 90
  assert.equal(run(t).reason, 'uncertain')
})
test('speed cannot offset damage, a tied ablation or a dominated result', () => {
  const t = sample()
  t.rows[0].candidate.status = 'wrong'
  assert.equal(run(t).reason, 'lost')
  t.rows[0].reference.status = t.rows[0].control.status = 'wrong'
  t.rows[0].candidate.early = true
  assert.equal(run(t).reason, 'early')
  const u = sample()
  for (const r of u.rows) r.control.ms = 60
  assert.equal(run(u).reason, 'control')
  const v = sample()
  v.rows[0].reference.ms = 500
  v.rows[0].control.ms = 500
  for (const r of v.rows) r.candidate.ms = 100
  assert.equal(run(v).reason, 'single')
})
test('recoveries with more wrong answers are held locally for investigation', () => {
  const t = sample()
  for (const r of t.rows.slice(0, 2)) r.reference.status = r.control.status = 'unfinished'
  t.rows[0].candidate.status = 'wrong'
  assert.equal(run(t).reason, 'mixed')
  assert.equal(run(t).verdict, 'repeat')
})
test('setup, unavailable runtime, development reuse and modeled costs are visible', () => {
  const t = sample()
  assert.equal(run(t).payback, 25)
  assert.equal(run(t).netSeconds, 39)
  t.plan.setupMs = 40000
  assert.equal(run(t).reason, 'payback')
  t.plan.setupMs = 0
  t.plan.supported = false
  assert.equal(run(t).reason, 'runtime')
  t.plan.supported = true
  t.plan.cost = 'model'
  assert.equal(run(t).reason, 'native')
  t.plan.split = 'development'
  assert.equal(run(t).reason, 'fresh')
})
test('exact paths need complete, identical sequences', () => {
  const t = sample(12, 1, 'exact')
  delete t.rows[0].control.sequence
  assert.throws(() => run(t), /digest/)
  t.rows[0].control.sequence = digest(99)
  assert.equal(run(t).reason, 'sequence')
  t.rows[0].control.sequence = digest(345)
  for (const r of t.rows) r.control.status = r.reference.status = r.candidate.status = 'unfinished'
  assert.equal(run(t).reason, 'prefix')
})
test('a second timing pass is required and reordering rows does not count', () => {
  const t = sample()
  assert.equal(run(t).reason, 'rerun')
  t.replication = t.rows.toReversed()
  assert.equal(run(t).reason, 'rerun')
  repeat(t).replication[0].candidate.status = 'wrong'
  assert.equal(run(t).reason, 'unstable')
})
test('live snapshots never promote, pool incomplete panels or mix pacing', () => {
  const { plan, rows } = sample()
  const panel = {
    ids: plan.questions,
    arms: ['reference', 'candidate'].map((name) => ({ name, rows: rows.map((r) => r[name]) })),
  }
  assert.equal(historical(panel, 'reference')[0].reason, 'historical')
  panel.arms[1].rows[0].targetDuty = 1
  assert.equal(historical(panel, 'reference')[0].reason, 'pacing')
  panel.arms[1].rows[1] = null
  assert.deepEqual(historical(panel, 'reference'), [{ id: 'candidate', reason: 'incomplete', n: 11 }])
  assert.deepEqual(historical(panel, 'candidate'), [])
})
test('both language routes preserve the screen and archived probes stay exploratory', () => {
  for (const lang of ['it', 'en'])
    assert.equal(routeFor('#ultima/hypotheses/screen/' + lang), 'ultima/hypotheses/screen/' + lang)
  assert.ok(examples.results.every((r) => r.verdict === 'drop' && r.split === 'development'))
  const geo = examples.results.find((r) => r.family === 'geometry').main
  assert.equal(geo.changed, 0)
  assert.equal(geo.draft.saved, 635)
  assert.equal(geo.draft.offers, 1518)
  assert.equal(examples.results.find((r) => r.family === 'phase').main.lost, 1)
})
