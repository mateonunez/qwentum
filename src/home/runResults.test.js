import { test } from 'node:test'
import assert from 'node:assert/strict'
import { questionNeighbors, runCells, runMatrix, runStandings } from './runResults.js'

const plan = {
  variants: ['Original', 'H16.3'],
  lanes: [
    { suite: 'terminal', ids: ['A', 'B'], caps: [32768, 65536] },
    { suite: 'deepswe', ids: ['A'], caps: [32768] },
  ],
}
// Model the rotated execution order using synthetic questions and grades.
const jobs = plan.lanes
  .flatMap((l) =>
    l.caps.flatMap((cap) =>
      l.ids.flatMap((id) =>
        [...plan.variants].reverse().map((variant) => ({ suite: l.suite, id, cap, variant })),
      ),
    ),
  )
  .map((j, index) => ({ ...j, index }))
function row(i, reward, end = 'submitted', cost = 1) {
  return {
    ...jobs[i],
    end,
    reward,
    reasoning: 30 * cost,
    generated: 50 * cost,
    active: 5 * cost,
    wall: 10 * cost,
  }
}
const table = (rows, byBudget = false, selected = jobs[1]) =>
  runStandings(runMatrix({ plan, jobs, selected, feed: { rows } }), byBudget)

test('reader arrows follow adjacent questions in the selected version, budget and suite', () => {
  const adjacent = (selected) => questionNeighbors(runMatrix({ plan, jobs, selected }))
  assert.deepEqual(adjacent(jobs[0]), { previous: undefined, next: jobs[2] })
  assert.deepEqual(adjacent(jobs[3]), { previous: jobs[1], next: undefined })
  assert.deepEqual(adjacent(jobs[6]), { previous: jobs[4], next: undefined })
  assert.deepEqual(adjacent(jobs[8]), { previous: undefined, next: undefined })
})

test('combined reader keeps a pinned grade and its own trace identity as the live trial advances', () => {
  const selected = jobs[1]
  const stored = { ...row(1, 0), tag: 'saved' }
  for (const index of [2, 3]) {
    const current = { ...jobs[index], tag: 'live' }
    const feed = { state: 'running', current, rows: [stored] }
    const matrix = runMatrix({ plan, jobs, feed, selected })
    assert.equal(matrix.current.row, stored)
    assert.equal(matrix.current.state, 'failed')
    assert.equal(matrix.cells.find(c => c.state === 'running').row, current)
  }
})

test('unstarted plans keep every scheduled version, never infer a score or a position', () => {
  const matrix = runMatrix({ plan, jobs, feed: null })
  assert.equal(matrix.current.state, 'pending')
  assert.deepEqual(
    matrix.groups.map((g) => g.variant),
    ['Original', 'Original', 'H16.3', 'H16.3'],
  )
  const { rows, shared } = runStandings(matrix, false)
  assert.equal(shared, 0)
  assert.equal(rows.length, 2)
  assert.ok(rows.every((r) => r.score === null && r.generated === null && !r.rank && r.graded === 0))
})

test('one-budget baseline pilots keep one unranked record per suite even with identical IDs and caps', () => {
  const pilot = { variants: ['Original'], lanes: plan.lanes.map((l) => ({ ...l, caps: [32768] })) }
  const feed = { rows: [row(1, 1), row(9, 0.5)] }
  const matrix = runMatrix({ plan: pilot, jobs: [jobs[1], jobs[3], jobs[9]], feed })
  const { rows, shared } = runStandings(matrix, false)
  assert.equal(shared, 0)
  assert.deepEqual(
    rows.map((r) => [r.score, r.group.byId.size, r.rank]),
    [
      [1, 2, undefined],
      [0.5, 1, undefined],
    ],
  )
})

test('score and end type are independent, with absent verification distinct from a graded zero', () => {
  const ends = [
    'limit',
    'prefill',
    'turns',
    'timeout',
    'invalid',
    'submitted',
    'limit',
    'turns',
    'submitted',
    'submitted',
  ]
  const rows = ends.map((end, i) => row(i, [0, 0, 0, 0, 0, 0, 1, 0.25, null, 0][i], end))
  rows.push(rows[9])
  const cells = runCells(jobs, { rows })
  assert.deepEqual(
    cells.map((c) => c.state),
    [
      'limit',
      'prefill',
      'turns',
      'timeout',
      'invalid',
      'failed',
      'solved',
      'partial',
      'unverified',
      'unverified',
    ],
  )
  assert.deepEqual(cells.filter((c) => c.graded).length, 8)
  const {
    rows: [a, b],
  } = table(rows.slice(0, 4))
  assert.equal(a.cutoffs, 2)
  assert.equal(b.cutoffs, 2)
  assert.equal(a.failed + b.failed, 0)
  assert.equal(a.invalid + b.invalid, 0)
  assert.equal(a.prefill + b.prefill, 1)
  assert.equal(a.turns + b.turns, 1)
})

test('hold, running and historical receipts all match the exact job, not just its task or index', () => {
  const progress = {
    rows: [
      { ...row(0, 1), variant: 'Original' },
      { ...row(1, 0), cap: 65536 },
      { ...row(2, 1), suite: 'deepswe' },
    ],
    state: 'running',
    current: jobs[0],
    holds: [jobs[1]],
  }
  assert.deepEqual(
    runCells(jobs.slice(0, 4), progress).map((c) => c.state),
    ['running', 'held', 'pending', 'pending'],
  )
  assert.equal(runCells(jobs, { ...progress, state: 'stale' })[0].state, 'held')
  assert.equal(runCells(jobs, { ...progress, rows: [row(0, 1)] })[0].state, 'solved')
})

test('ranking excludes unmatched IDs and different budgets, while graded counts show all completed tasks', () => {
  const grades = [row(0, 0.5), row(1, 0), row(3, 1), row(4, 1), row(5, 1), row(9, 1)]
  const { rows, shared } = table(grades)
  assert.equal(shared, 1)
  assert.deepEqual(
    rows.map((r) => [r.group.variant, r.score, r.graded, r.generated, r.rank]),
    [
      ['H16.3', 0.5, 1, 50, 1],
      ['Original', 0, 2, 50, 2],
    ],
  )
  const budgets = table(grades, true)
  assert.deepEqual(
    budgets.rows.map((r) => [r.group.cap, r.score, r.gains]),
    [
      [65536, 1, 1],
      [32768, 0, 0],
    ],
  )
  assert.equal(table([row(0, 1), row(3, 1)]).shared, 0)
  assert.equal(table([row(0, 1), row(1, 0), row(2, 1), row(3, 1, null)]).shared, 1)
})

test('quality comes before cost, timing breaks ties only with complete paired measurements', () => {
  const grades = [row(0, 1, 'submitted', 2), row(1, 0.5)]
  assert.equal(table(grades).rows[0].group.variant, 'H16.3')
  grades[1].reward = 1
  assert.equal(table(grades).rows[0].group.variant, 'Original')
  assert.equal(table(grades).rows[1].efficiency, -1)
  grades[1].active = null
  assert.deepEqual(
    table(grades).rows.map((r) => [r.group.variant, r.rank, r.efficiency]),
    [
      ['Original', 1, null],
      ['H16.3', 1, null],
    ],
  )
  assert.equal(table(grades).rows[0].active, null)
  const swap = table([row(0, 1), row(1, 0), row(2, 0), row(3, 1)]).rows[1]
  assert.deepEqual([swap.losses, swap.gains], [1, 1])
})

test('a different plan digest cannot populate reused job indices', () => {
  const matrix = runMatrix({
    plan: { ...plan, digest: 'new' },
    jobs,
    feed: { digest: 'old', state: 'running', rows: [row(0, 1)], current: jobs[1] },
  })
  assert.ok(matrix.cells.every((c) => c.state === 'pending'))
})
