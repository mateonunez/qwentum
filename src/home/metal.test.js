import test from 'node:test'
import assert from 'node:assert/strict'
import { jobs, validate, seal } from './contracts.js'
import { fallback, participants, planDraft, planForSection, restore } from './benchWorkspace.js'
import { baselineHealth, scheduleSummary, resultSummary } from './runReport.js'
import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import udGpqa from '../../benchmark/bench-ud-gpqa-fit.json' with { type: 'json' }
import baseline from '../../benchmark/bench-baseline-plan.json' with { type: 'json' }
import plan from '../../benchmark/bench-ud-pilot.json' with { type: 'json' }
import spec from '../../benchmark/bench-ud-v1.json' with { type: 'json' }

test('Start clean on Unsloth, preserve a saved Compact plan, and never mix their rows', async () => {
  const fresh = await restore(null)
  assert.equal(fresh.active, baseline.digest)
  assert.equal(planForSection(fresh, 'home/compare/H37').digest, fallback.active)
  assert.equal(planForSection(fresh, 'home/live').digest, baseline.digest)
  assert.equal(planForSection(fallback, 'home/baseline').digest, baseline.digest)
  assert.equal(planForSection(fallback, 'home/live').digest, fallback.active)
  assert.equal(planDraft(baseline, fallback.plans).revision, 2)
  assert.deepEqual(await restore(JSON.stringify(fallback)), fallback)
  assert.equal((await validate(plan)).digest, 'b47fba25aa7a2b2cbef75d929c40c24e3549bceb66ada8747b2cee18fcc4d9a1')
  const draft = planDraft(plan, [plan], 'H16.3')
  assert.deepEqual(participants(draft), { included: [], available: [] })
  assert.equal((await seal(draft)).version, 4)
  assert.deepEqual(jobs(plan), jobs(fallback.plans[0]).slice(0, 1))
  for (const change of [
    { mode: 'comparison', variants: ['Original', 'H37'] },
    { registry: fallback.plans[0].registry }, { version: 3 }, { context: 12288 }, { turnCap: 16384 },
  ]) await assert.rejects(seal({ ...draft, ...change }))
})

test('Unsloth exports carry the runtime, revision, sampling recipe and both GGUF identities', async () => {
  const report = await resultSummary(plan, {
    digest: plan.digest, protocol: 'b'.repeat(64), updated: 1, state: 'complete',
    rows: [{ ...jobs(plan)[0], reward: 0, end: 'limit', generated: 65536 }],
    holds: [], current: null,
  })
  assert.equal(report.runtime, spec.runtime)
  assert.equal(report.model, spec.model)
  assert.equal(report.decoding, spec.decoding)
  assert.equal(report.revision, spec.revision)
  assert.deepEqual(report.closeRows, spec.arms)
  assert.deepEqual(report.weights, spec.shards.map((p) => p.sha256))
})

test('Original check has 12 fixed questions, an independent budget and no Compact transfer', async () => {
  const list = jobs(await validate(baseline))
  assert.equal(list.length, 12)
  assert.equal(list.reduce((sum, j) => sum + j.cap, 0), 12288)
  const { digest, ...draft } = baseline
  for (const changes of [
    { lanes: [...baseline.lanes, ...plan.lanes] },
    { turnCap: 8192 },
    { variants: ['Original', 'H16.3'] },
    { lanes: [{ ...baseline.lanes[0], ids: ['M1'] }] },
  ]) await assert.rejects(seal({ ...draft, ...changes }))
  const report = await resultSummary(baseline, {
    digest, protocol: 'a'.repeat(64), updated: 1, state: 'paused', holds: [], current: null,
    rows: [{ ...list[0], reward: 0, end: 'limit', repeatTokens: 256, reasoning: 1024, generated: 1024 }],
  })
  assert.equal(report.trials[0].grade.repeatTokens, 256)
  assert.equal(report.trials[1].grade, null)
})

test('The local check separates wrong, invalid and capped trials from short repeated spans', () => {
  const list = jobs(baseline)
  const rows = [
    { ...list[0], end: 'submitted', reward: 1, repeatTokens: 48 },
    { ...list[1], end: 'submitted', reward: 0, repeatTokens: 0 },
    { ...list[2], end: 'invalid', reward: 0 },
    { ...list[3], end: 'limit', reward: 0, repeatTokens: 80 },
  ]
  const health = (rows) => baselineHealth(scheduleSummary(list, {
    rows, current: { ...list[4], reasoning: 256 }, state: 'paused',
  }).cells)
  assert.equal(health([]), null)
  assert.equal(health([rows[2]]).loops, null)
  assert.deepEqual(health(rows), {
    graded: 4, correct: 1, wrong: 1, invalid: 1, limit: 1, scanned: 3, loops: 2, longest: 80,
  })
})

test('Unsloth GPQA keeps exactly the two disjoint archived panels', async () => {
  const list = jobs(await validate(udGpqa))
  assert.equal(new Set(list.map((j) => j.id)).size, 31)
  assert.equal(list.filter((j) => j.cap === 1024).length, 11)
  assert.equal(list.filter((j) => j.cap === 4096).length, 20)
  assert.equal(planForSection(fallback, 'home/ud-gpqa').digest, udGpqa.digest)
  const { digest, ...draft } = udGpqa
  await assert.rejects(seal({ ...draft, variants: ['Original', 'H37'] }))
  const record = await resultSummary(udGpqa, {
    digest, protocol: 'a'.repeat(64), updated: 1, state: 'running', holds: [], current: null,
    rows: [{ ...list[0], end: 'limit', reward: 0, gpqaStatus: 'unfinished', repeatTokens: 10, naturalEnd: false }],
  })
  assert.equal(record.trials[0].grade.gpqaStatus, 'unfinished')
  assert.equal(record.trials[1].grade, null)
})

test('Sealed study binds one Original and three distinct native edits, never Compact rows', async () => {
  const list = jobs(await validate(series))
  for (const section of ['home/ud-study', 'home/ud-study-short', 'home/ud-study-long'])
    assert.equal(planForSection(fallback, section), series)
  assert.equal(list.length, 124)
  assert.equal(list.filter((j) => j.cap === 1024).length, 44)
  assert.deepEqual(list.slice(0, 5).map((j) => j.variant), ['Original', 'H1', 'H2', 'H3', 'H1'])
  assert.deepEqual(list.filter((j) => j.variant === 'Original').map((j) => j.id), jobs(udGpqa).map((j) => j.id))
  assert.equal(new Set(Object.values(series.closeRows)).size, 4)
  assert.equal(series.closeRows.Original, spec.arms.Original)
  const { digest, ...draft } = series
  await assert.rejects(seal({ ...draft, variants: ['Original', 'H37'] }))
  await assert.rejects(seal({ ...draft, closeRows: { ...series.closeRows, H1: 'a'.repeat(64) } }))
  const report = await resultSummary(series, {
    digest, protocol: 'a'.repeat(64), updated: 1, state: 'running', holds: [], current: null,
    rows: [{ ...list[0], end: 'limit', reward: 0, gpqaStatus: 'unfinished', repeatTokens: 0, naturalEnd: false }],
  })
  assert.equal(report.originalPlanDigest, udGpqa.digest)
  assert.equal(report.contextWindow, 6144)
  assert.equal(report.gpuLayers, 31)
  assert.deepEqual(report.closeRows, series.closeRows)
  assert.equal(report.trials[1].grade, null)
})
