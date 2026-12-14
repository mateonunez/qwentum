import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaultPlan, jobs, seal, currentRegistry } from './contracts.js'
import { budgetScenario, deadlines, resultSummary, scheduleSummary } from './runReport.js'

const plan = await seal(defaultPlan())
const list = jobs(plan)
const receipt = {
  digest: plan.digest,
  protocol: 'b'.repeat(64),
  state: 'running',
  updated: 1725240000000,
  session: 'private',
  rows: [
    {
      ...list[0],
      end: 'limit',
      reward: 1,
      generated: 65536,
      reasoning: 62000,
      active: 5200,
      toolSeconds: 0,
      turns: 9,
      wall: 6000,
      tag: 'private',
      text: 'private',
    },
  ],
  current: { ...list[1], generated: 2, turns: 1, reasoning: 2, wall: 1, tag: 'private' },
  holds: [],
}

test('Each attempt is bounded independently. A scenario neither pools time nor changes the plan', () => {
  const source = readFileSync(new URL('../../benchmark/bench_runner.py', import.meta.url), 'utf8')
  assert.deepEqual(deadlines, JSON.parse(source.match(/^MAX_SECONDS = (\{.*\})$/m)[1]))
  const scenario = budgetScenario(list, 10)
  assert.equal(scenario.cap, 262144)
  assert.deepEqual(
    scenario.rows.map((r) => r.minimum),
    [2.2, 5.1, 10.1],
  )
  assert.deepEqual(
    scenario.rows.map((r) => r.atRisk),
    [0, 0, 1],
  )
  assert.equal(scenario.seconds, 26214.4)
  assert.equal(budgetScenario([...list, list.at(-1)], 10).rows.at(-1).atRisk, 2)
  for (const invalid of [-1, 0, NaN, Infinity, null])
    assert.equal(budgetScenario(list, invalid).seconds, null)
  assert.equal(budgetScenario(list, 10.1).rows.at(-1).atRisk, 0)
  assert.deepEqual(jobs(plan), list)
})
test('Costs are limited to graded trials. Missing metrics, ungraded holds and saved cutoff scores are distinct', () => {
  const blank = scheduleSummary(list, null)
  assert.equal(blank.focus.job, list[0])
  assert.equal(blank.model, null)
  const now = scheduleSummary(list, receipt)
  assert.equal(now.limited, 1)
  assert.equal(now.limitCredits, 1)
  assert.equal(now.done, 1)
  assert.equal(now.focus.job, list[1])
  assert.equal(now.next.job, list[2])
  assert.equal(now.verification, null)
  assert.equal(now.tools, 0)
  assert.equal(now.rate, 65536 / 6000)
  const pause = scheduleSummary(list, { ...receipt, state: 'paused' })
  assert.equal(pause.held, 1)
  assert.equal(pause.active, undefined)
  assert.equal(pause.waiting.job, list[1])
  const retry = scheduleSummary(list, { ...receipt, state: 'review', current: null, holds: [list[1]] })
  assert.equal(retry.focus.job, list[1])
  assert.equal(retry.held, 1)
})
test('Portable measurements bind public identities, no attempt fields, traces, partial grades or synthetic zeros', async () => {
  const file = await resultSummary(plan, receipt)
  assert.deepEqual(file.coverage, { graded: 1, planned: 3, complete: false })
  assert.equal(file.trials[0].grade.reward, 1)
  assert.equal(file.trials[0].grade.verifySeconds, null)
  assert.equal(file.trials[1].grade, null)
  assert.equal(file.trials[2].grade, null)
  assert.equal(file.benchmarks[2].scoring, 'project-pass-fraction')
  assert.equal(JSON.stringify(file).includes('private'), false)
  assert.equal(file.closeRows.Original.length, 64)
  const comparison = await seal({
    ...defaultPlan(),
    ...currentRegistry,
    mode: 'comparison',
    revision: 2,
    variants: ['Original', 'H31.4'],
  })
  const trial = jobs(comparison)[1]
  const next = await resultSummary(comparison, {
    ...receipt,
    digest: comparison.digest,
    current: null,
    rows: [{ ...receipt.rows[0], ...trial }],
  })
  assert.equal(next.trials[1].variant, 'H31.4')
  assert.match(next.closeRows['H31.4'], /^86310424/)
})
test('Reject mixed identities and ambiguous result exports', async () => {
  for (const patch of [
    { digest: 'bad' },
    { protocol: 'bad' },
    { rows: [] },
    { rows: receipt.rows.concat(receipt.rows) },
    { state: 'complete' },
    { rows: [{ ...receipt.rows[0], reward: null }] },
    { rows: [{ ...receipt.rows[0], variant: 'H29' }] },
  ])
    await assert.rejects(resultSummary(plan, { ...receipt, ...patch }))
  await assert.rejects(resultSummary({ ...plan, capture: false }, receipt))
})
