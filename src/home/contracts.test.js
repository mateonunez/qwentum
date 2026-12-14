import test from 'node:test'
import assert from 'node:assert/strict'
import {
  caps,
  contractError,
  defaultPlan,
  heldTask,
  jobs,
  seal,
  validate,
  currentRegistry,
  legacyVariants,
  variants,
} from './contracts.js'
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import tonight from '../../benchmark/bench-tonight-v2.json' with { type: 'json' }

test('The offline plan matches the portable default and retains its own immutable copy', async () => {
  const draft = defaultPlan()
  const pending = seal(draft)
  draft.lanes[0].caps[0] = 32768
  assert.deepEqual(await pending, tonight)
  assert.deepEqual(await validate(tonight), tonight)
  assert.deepEqual(await seal(Object.fromEntries(Object.entries(defaultPlan()).reverse())), tonight)
  assert.equal(tonight.digest, '80bb574c27f086682ebe9d366bd6f76875f141d9e8092199aaa8a74912a75558')
  assert.deepEqual(
    jobs(tonight).map((job) => job.cap),
    [65536, 65536, 131072],
  )
  await assert.rejects(validate(defaultPlan()), /digest mismatch/)
  await assert.rejects(seal({ ...tonight, revision: 2 }), /digest mismatch/)
})

test('Comparison has the same digest and rotation as Python for mixed caps', async () => {
  const draft = { ...defaultPlan(), mode: 'comparison', variants: ['Original', 'H16.3', 'H37'], revision: 2 }
  draft.lanes[1].caps = [32768, 262144]
  const plan = await seal(draft)
  assert.equal(plan.digest, '164d5755bde50002783da5010949f6594a85988f2bd4b000e67f36e701c777ac')
  const rows = jobs(plan)
  assert.deepEqual(rows, jobs(draft))
  assert.deepEqual(
    rows.map((row) => row.variant),
    [
      'Original',
      'H16.3',
      'H37',
      'H16.3',
      'H37',
      'Original',
      'H37',
      'Original',
      'H16.3',
      'H37',
      'Original',
      'H16.3',
    ],
  )
  assert.deepEqual(rows[9], {
    index: 9,
    suite: 'deepswe',
    id: 'fastapi-implicit-head-options',
    cap: 262144,
    variant: 'H37',
  })
})

test('Every eligible task appears once per arm and cap. Lean is explicitly held.', async () => {
  const lanes = Object.entries(pilot.suites).map(([suite, bank]) => ({
    suite,
    ids: bank.ids.filter((id) => !heldTask(suite, id)),
    caps,
  }))
  const rows = jobs(await seal({ ...defaultPlan(), mode: 'comparison', variants: legacyVariants, lanes }))
  assert.equal(rows.length, 13 * 4 * 3)
  assert.equal(
    new Set(rows.map(({ suite, id, variant, cap }) => [suite, id, variant, cap].join('/'))).size,
    rows.length,
  )
  assert.equal(heldTask('terminal', 'takens-embedding-lean'), 'capacity')
  assert(!rows.some(({ id }) => id === 'takens-embedding-lean'))
})

test('Draft and import reject unknown IDs, unsafe fields, unreviewed arms and invalid limits', async () => {
  const plan = defaultPlan()
  const first = plan.lanes[0]
  for (const fields of [
    { autoStart: true },
    { registry: 'x' },
    { version: 1 },
    { id: '../bad' },
    { id: 'Ends\n' },
    { revision: 0 },
    { revision: true },
    { revision: 1.5 },
    { capture: 1 },
    { context: 16384 },
    { turnCap: 1 },
    { variants: [] },
    { variants: ['H37'] },
    { mode: 'comparison' },
    { mode: 'comparison', variants: ['Original', 'H37', 'H37'] },
    { mode: 'comparison', variants: ['Original', 'P38'] },
    { lanes: [] },
    { lanes: [first, first] },
    ...[
      { suite: 'toString' },
      { ids: ['retrying'] },
      { ids: [] },
      { ids: ['takens-embedding-lean'] },
      { ids: [...first.ids, ...first.ids] },
      { caps: [] },
      { caps: [8192] },
      { caps: [65536, 65536] },
      { ids: ['extra'] },
      { variants: ['H37'] },
    ].map((values) => ({ lanes: [{ ...first, ...values }] })),
  ]) {
    await assert.rejects(seal({ ...plan, ...fields }))
    await assert.rejects(validate({ ...tonight, ...fields }))
  }
  const problem = Error('Plan digest mismatch')
  assert.equal(
    contractError(problem, (it, en) => en),
    problem.message,
  )
  assert.match(
    contractError(problem, (it) => it),
    /impronta/,
  )
})

test('Registry v3 matches Python on the same roster, digest and task rotations', async () => {
  const draft = {
    ...defaultPlan(),
    ...currentRegistry,
    revision: 2,
    mode: 'comparison',
    variants: ['Original', 'H29', 'H31.4', 'H16.1'],
  }
  const plan = await seal(draft)
  assert.equal(plan.digest, '34d959102a733c4f13ed362accabf063c41d83bfe5bb1683218ae822fbd9326e')
  assert.deepEqual(
    jobs(plan).map((j) => j.variant),
    [
      'Original',
      'H29',
      'H31.4',
      'H16.1',
      'H29',
      'H31.4',
      'H16.1',
      'Original',
      'H31.4',
      'H16.1',
      'Original',
      'H29',
    ],
  )
  assert.equal(jobs(await seal({ ...draft, variants })).length, 33)
  for (const changes of [
    { version: 2, registry: tonight.registry },
    { version: 4 },
    { registry: tonight.registry },
    { variants: ['Original', 'H33.1'] },
    { variants: ['Original', 'H29', 'H29'] },
    { variants: ['Original', 'P001'] },
    { variants: ['Original', '../../unknown'] },
  ])
    await assert.rejects(seal({ ...draft, ...changes }))
})
