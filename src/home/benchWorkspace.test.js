import test from 'node:test'
import assert from 'node:assert/strict'
import { participants, fallback, addPlan, restore, revision, updateSuite, fresh } from './benchWorkspace.js'
import { seal, jobs, variants } from './contracts.js'
test('the archived pilot cannot populate a new run and an old live pointer expires', () => {
  const digest = fallback.active
  const feed = { digest, rows: [{ index: 0 }], current: { index: 1 }, state: 'running', updated: 1400 }
  assert.equal(fresh({ ...feed, digest: 'wrong' }, digest), null)
  assert.equal(fresh(feed, digest, 1500).current.index, 1)
  assert.equal(fresh(feed, digest, 50000).current, null)
  assert.equal(fresh(feed, digest, 50000).rows.length, 1)
})
test('templates, revisions and ordered budgets survive refresh without editing previous data', async () => {
  const first = fallback.plans[0]
  const draft = revision(first, fallback.plans)
  const next = await seal(updateSuite(draft, 'deepswe', 'caps', 131072))
  assert.equal(jobs(next).length, 4)
  assert.equal(jobs(first).length, 3)
  const repo = addPlan(fallback, next)
  assert.deepEqual(await restore(JSON.stringify(repo)), repo)
  assert.equal(addPlan(repo, first).plans.length, 2)
  const conflict = await seal({ ...draft, context: 12288 })
  assert.throws(() => addPlan(repo, conflict), /conflict/)
  await assert.rejects(restore(JSON.stringify({ plans: [{ ...next, id: 'edited' }] })))
})

test('the roster distinguishes available edits from the reference and the active plan', async () => {
  const plan = fallback.plans[0]
  assert.deepEqual(participants(plan), { included: [], available: variants.slice(1) })
  const next = await seal({ ...revision(plan, [plan]), mode: 'comparison', variants: ['Original', 'H16.3'] })
  assert.deepEqual(participants(next), {
    included: ['H16.3'],
    available: variants.slice(1).filter((id) => id !== 'H16.3'),
  })
  assert.deepEqual([...new Set(jobs(next).map((job) => job.variant))], ['Original', 'H16.3'])
  assert.equal(jobs(next).length, 6)
})
