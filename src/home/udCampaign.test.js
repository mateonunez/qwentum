import test from 'node:test'
import assert from 'node:assert/strict'
import first from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import full from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import { routeFor } from '../routes.js'
import { jobs, validate, seal, taskDraft } from './contracts.js'
import { runMatrix } from './runResults.js'
import { pairedProgress } from './udDecisions.js'

test('selection preserves receipts and adds four rotating arms on exactly the same questions', async () => {
  const list = jobs(await validate(full))
  assert.deepEqual(list.slice(0, 124), jobs(await validate(first)))
  assert.equal(full.previous, first.digest)
  assert.equal(list.length, 248)
  assert.equal(new Set(list.map(j => [j.variant, j.id].join('/'))).size, 248)
  assert.deepEqual([124, 128, 132, 136, 168].map(i => list[i].variant), ['H16.3', 'H37', 'H16.2', 'H29', 'H37'])
  assert.deepEqual([124, 168].map(i => [list[i].id, list[i].cap]), [['E27', 1024], ['E32', 4096]])
  const changed = structuredClone(full)
  changed.closeRows.H37 = changed.closeRows.H1
  await assert.rejects(seal(changed))
})

test('only the linked first stage supplies grades while new variants remain pending', () => {
  const list = jobs(full)
  const rows = jobs(first).map(j => ({ ...j, end: 'submitted', gpqaStatus: 'correct', reward: 1 }))
  const matrix = digest => runMatrix({ plan: full, jobs: list, feed: { digest, rows } })
  const { groups, cells } = matrix(first.digest)
  assert.equal(groups.length, 8)
  assert.equal(cells.filter(c => c.graded).length, 44)
  assert.equal(cells.filter(c => c.state === 'pending').length, 44)
  assert.equal(matrix(full.source).cells.filter(c => c.graded).length, 0)
  const linked = pairedProgress({ digest: first.digest, rows }, full.digest)
  assert.equal(linked.length, 14)
  assert.deepEqual(linked.filter(g => g.arm === 'H16.3').map(g => g.matched), [0, 0])
  assert.deepEqual(linked.filter(g => g.arm === 'H1').map(g => g.matched), [11, 20])
  assert.deepEqual(pairedProgress({ digest: full.digest, rows }, first.digest), [])
  const gates = pairedProgress({ digest: full.digest, rows })
  assert.equal(gates.length, 14)
  assert.ok(gates.every(g => g.decision === 'pending'))
  assert.deepEqual(gates.filter(g => g.arm === 'H37').map(g => g.matched), [0, 0])
})

test('task preview matches the Python seal and cannot admit unrelated arms or change budgets', async () => {
  const preview = await seal(taskDraft())
  assert.equal(preview.digest, 'fb89da682e98c06a44f82d1f524a382195ab11ebd35ffa3b779574b8fa9a471e')
  assert.deepEqual(jobs(preview).map(j => j.cap), [65536, 65536, 131072])
  assert.equal(jobs(await seal(taskDraft(['Original', 'H16.3']))).length, 6)
  for (const roster of [['Original', 'H10'], ['H1'], ['Original', 'H37', 'H37']])
    assert.throws(() => taskDraft(roster))
  const changed = structuredClone(taskDraft())
  changed.lanes[1].caps = [16384]
  await assert.rejects(seal(changed))
})

test('stage and archive links preserve the chosen language and panel', () => {
  for (const s of ['ud-study-long', 'ud-all', 'ud-all-short', 'ud-all-long', 'ud-tasks', 'ud-tasks-terminal',
    'ud-tasks-deepswe', 'ud-tasks-nl2repo', 'plans'])
    for (const l of ['en', 'it'])
      assert.equal(routeFor('#home/' + s + '/' + l), 'home/' + s + '/' + l)
})
