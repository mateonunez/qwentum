import { test } from 'node:test'
import assert from 'node:assert/strict'
import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import evidence from '../../benchmark/ud-future-screen-v1.json' with { type: 'json' }
import { routeFor } from '../routes.js'
import { jobs, validate } from './contracts.js'
import { futurePairs } from './futurePairs.js'
import { resultSummary } from './runReport.js'

const trials = jobs(plan)
const make = (variant, id, status, extra = {}) => ({
  ...trials.find(j => j.id === id && j.variant === variant),
  gpqaStatus: status,
  reward: Number(status === 'correct'),
  end: ({ invalid: 'invalid', unfinished: 'limit' })[status] ?? 'submitted',
  generated: 100, reasoning: 90, active: 5, closes: 1, ...extra,
})
const feed = rows => ({ digest: plan.digest, rows })
const result = rows => futurePairs(feed(rows), 'gpqa-long')[0]

test('Future plan and evidence are separate from the historical series and cannot be resealed from the editor', async () => {
  assert.deepEqual(await validate(plan), plan)
  assert.equal(evidence.historical.source, plan.sourceReceipt)
  assert.equal(evidence.historical.graded, 248)
  assert.deepEqual(Object.keys(plan.candidates), ['H39', 'H39.1'])
  assert.equal(plan.screen.autoTransfer, false)
  assert.equal(trials.length, 217)
  assert.deepEqual(trials.slice(0,7).map(j => j.variant), plan.variants)
  assert.equal(trials[77].id, 'E32')
  assert.equal(trials[77].variant, 'H37')
  assert.ok(trials.slice(0,77).every(j => j.cap === 1024))
  assert.ok(trials.slice(77).every(j => j.cap === 4096))
  for (const id of plan.variants) {
    assert.equal(new Set(trials.filter(j => j.variant === id).map(j => j.id)).size, 31)
  }
  for (const suffix of ['', '-short', '-long']) for (const lang of ['it', 'en']) {
    const route = 'home/ud-future' + suffix + '/' + lang
    assert.equal(routeFor('#' + route), route)
  }
  await assert.rejects(validate({ ...plan, afterClose: { ...plan.afterClose, H39: 'mask' } }))
  await assert.rejects(validate({ ...plan, digest: plan.source }))
})

test('Matching excludes duplicates, cross-release grades and missing pairs', () => {
  const parent = make('H37', 'E32', 'invalid')
  const restore = make('H39', 'E32', 'correct')
  const rows = [parent, restore]
  assert.equal(result([parent]).matched, 0)
  assert.equal(result([parent]).format, undefined)
  assert.equal(result([...rows, restore]).matched, 0)
  assert.equal(result([parent, { ...restore, cap: 1024 }]).matched, 0)
  assert.equal(result([parent, { ...restore, reward: null }]).matched, 0)
  assert.equal(futurePairs({ digest: plan.source, rows }, 'gpqa-long')[0].matched, 0)
  assert.equal(futurePairs(feed(rows), 'gpqa-short')[0].matched, 0)
  assert.deepEqual(futurePairs(feed(rows), 'gpqa-long').map(x => x.matched), [1,0,0,0,0,0])
  assert.equal(result([parent, { ...restore, active: null }]).active, null)
  assert.equal(result([parent, { ...restore, closes: undefined }]).repeats, null)
})

test('Exports keep comparison denominators separate and exclude private observations', async () => {
  const rows = [
    make('Original', 'E32', 'wrong', { observation: [1,0,1,2], tokenIds: [42] }),
    make('H37', 'E32', 'invalid', { closes: 2 }), make('H39', 'E32', 'correct'),
  ]
  const totals = { graded: 1, comparable: 1, terminal: 0, history: 0, fourth: 1 }
  const report = await resultSummary(plan, {
    ...feed(rows), updated: 500, protocol: 'a'.repeat(64),
    coverage: { 'gpqa-long': { ...totals, key: 'secret' } },
  })
  assert.equal(report.coverage.planned, 217)
  assert.equal(report.autoTransfer, false)
  assert.equal(report.comparisons[0].pairCoverage, null)
  assert.equal(report.comparisons[1].pairs[0].fromInvalid, 1)
  assert.deepEqual(report.comparisons[1].pairCoverage, totals)
  assert.equal(report.trials[77].grade.closes, 2)
  assert.doesNotMatch(JSON.stringify(report), /secret|tokenIds|\[1,0,1,2\]/)
})

test('A readable answer can still be wrong. Separate matched quality changes and total costs', () => {
  const outcomes = [
    ['E32', 'invalid', 'wrong'], ['E33', 'invalid', 'correct'], ['E39', 'wrong', 'correct'],
    ['E44', 'unfinished', 'correct'], ['E47', 'correct', 'invalid'], ['E49', 'correct', 'unfinished'],
  ]
  const rows = outcomes.flatMap(([id, before, after]) => [
    make('H37', id, before),
    make('H39', id, after, { generated: 75, reasoning: 45, active: 6, closes: after === 'invalid' ? 2 : 1 }),
  ])
  const r = result(rows)
  assert.deepEqual([r.format, r.fromInvalid, r.fromLimit, r.corrected], [2,1,1,1])
  assert.deepEqual([r.lost, r.newInvalid, r.newWrong, r.newUnfinished, r.repeats], [2,1,1,1,1])
  assert.equal(r.tokens, 0.25)
  assert.equal(r.reasoning, 0.5)
  assert.ok(Math.abs(r.active + 0.2) < 1e-8)
  const controls = futurePairs(feed([make('H39.1', 'E32', 'correct'), make('H29-M', 'E32', 'wrong'),
    make('Original', 'E32', 'invalid')]), 'gpqa-long')
  assert.deepEqual(controls.slice(3).map(c => [c.reference, c.matched]), [['H29',0],['H29-M',1],['Original',1]])
})
