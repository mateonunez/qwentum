import assert from 'node:assert/strict'
import { test } from 'node:test'
import plan from './transfer-v1.json' with { type: 'json' }
import { transferCount, transferGroups } from '../src/transfer.js'
import { withCharge } from '../src/unifiedView.js'

test('post-GPQA catalog keeps its three denominators separate and admits no variants', () => {
  assert.equal(plan.status, 'selection-required')
  assert.deepEqual(plan.variants, [])
  assert.equal(transferCount('math'), 2)
  assert.equal(transferCount('python'), 138)
  assert.deepEqual(Object.values(transferGroups).flat(), Object.keys(plan.panels))
  const { terminal, deepswe, nl2repo } = plan.panels
  assert.deepEqual(
    terminal.tasks.map((task) => task.id),
    ['coq-block-bound', 'takens-embedding-lean'],
  )
  assert.equal(deepswe.tasks.length, 34)
  assert.equal(nl2repo.tasks.length, 104)
  assert.equal(
    nl2repo.tasks.reduce((n, task) => n + task.tests, 0),
    25640,
  )
  for (const { tasks, digest, source } of Object.values(plan.panels)) {
    assert.match(digest, /^[0-9a-f]{64}$/)
    assert.match(source, /\/tree\/[0-9a-f]{40}\//)
    assert.equal(new Set(tasks.map((task) => task.id)).size, tasks.length)
    for (const task of tasks) {
      assert(!('prompt' in task || 'answer' in task || 'solution' in task))
      assert(task.input > 0)
    }
  }
  assert(deepswe.tasks.every((task) => task.input + 4096 <= plan.context))
  assert(nl2repo.tasks.every((task) => task.input + 4096 > plan.context))
  assert(plan.independent.maxInput + plan.independent.output <= plan.context)
})

test('power status hides stale live tokens without changing any saved answer or the selection gate', () => {
  const panel = {
    status: 'running',
    ids: [39, 44],
    active: 0,
    item: 1,
    generated: 2688,
    arms: [{ name: 'H12-R', rows: [{ status: 'unfinished' }, null] }],
  }
  const saved = { panels: [{}, panel], status: 'running', updated: new Date(5000).toISOString() }
  const charge = { state: 'waiting', updated: 10000, threshold: 70, stopAt: 10 }
  const view = withCharge(saved, charge, 15000)
  assert.equal(view.charge.next, 'H12-R · E44')
  assert.equal(view.panels[1].generated, 0)
  assert.equal(view.panels[1].active, null)
  assert.equal(panel.generated, 2688)
  assert.equal(view.panels[1].arms, panel.arms)
  assert.equal(withCharge(saved, charge, 60000).status, 'interrupted')
  assert.equal(withCharge(saved, { ...charge, updated: 1 }, 15000), saved)
  assert.equal(withCharge(saved, { ...charge, state: 'running' }, 15000), saved)
  const done = { ...saved, stage: 'selection' }
  assert.equal(withCharge(done, charge, 15000), done)
})
