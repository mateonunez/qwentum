import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pairedScores, taskReferences } from './pairedScores.js'
import { runMatrix, runStandings } from './runResults.js'

const ids = ['a', 'b', 'c', 'd', 'e']
const plan = { variants: ['Original', 'H37', 'H29'], lanes: [{ suite: 'test', ids, caps: [200, 100] }] }
const jobs = ids
  .flatMap((id) =>
    [200, 100].flatMap((cap) => plan.variants.map((variant) => ({ id, cap, variant, suite: 'test' }))),
  )
  .map((j, index) => ({ ...j, index }))
function job(id, variant, cap = 200) {
  return jobs.find((j) => j.id === id && j.variant === variant && j.cap === cap)
}
const grade = (id, variant, reward, end = 'submitted', cap = 200) => ({
  ...job(id, variant, cap),
  reward,
  end,
  generated: 90,
  active: 5,
})
function rank(rows, byBudget = false) {
  const matrix = runMatrix({ plan, jobs, selected: job('a', 'H37'), feed: { rows } })
  const standings = runStandings(matrix, byBudget)
  const map = pairedScores(standings, ids)
  return standings.rows.map((r) => ({ ...r, ...map.get(r.group.key) }))
}
test('Comparisons exclude unmatched grades and distinguish corrected, recovered and partial work', () => {
  const rows = ids.flatMap((id, i) => [
    grade(id, 'Original', [0, 0, 0.5, 1, 1][i], ['submitted', 'limit', 'turns', 'submitted', 'submitted'][i]),
    grade(id, 'H37', i < 3 ? 1 : 0, 'limit'),
    grade(id, 'H29', i === 4 ? undefined : 0),
  ])
  const candidate = rank(rows).find((r) => r.group.variant === 'H37')
  assert.equal(candidate.count, 4)
  assert.equal(candidate.graded, 5)
  assert.equal(candidate.gains, 3)
  assert.equal(candidate.losses, 1)
  assert.equal(candidate.corrections, 1)
  assert.equal(candidate.recovered, 1)
  assert.equal(candidate.completed, 1)
  assert.equal(candidate.score, 0.75)
  assert.equal(candidate.delta, 0.375)
  assert.deepEqual(candidate.changes, { gains: ['a', 'b', 'c'], losses: ['d'] })
  assert.deepEqual(candidate.range, [0.5 / 3, 2.5 / 3])
})
test('Paired scores stay absent until every compared row has a grade, sensitivity needs two tasks', () => {
  const rows = [grade('a', 'Original', 0), grade('a', 'H37', 1)]
  assert.ok(rank(rows).every((r) => !('range' in r)))
  rows.push(grade('a', 'H29', 0))
  assert.equal(rank(rows).find((r) => r.group.variant === 'H37').range, null)
  rows.push(grade('b', 'H37', 0), grade('b', 'H29', 0), grade('b', 'Original', 1))
  assert.deepEqual(rank(rows).find((r) => r.group.variant === 'H37').range, [-1, 1])
})
test('Budget comparisons hold the method constant and use the smallest cap, even when scheduled second', () => {
  const rows = [grade('a', 'H37', 0.5), grade('a', 'Original', 0), grade('a', 'H37', 1, 'submitted', 100)]
  const comparison = rank(rows, true).find((r) => !r.baseline)
  assert.equal(comparison.delta, -0.5)
  assert.equal(comparison.losses, 1)
  assert.equal(comparison.range, null)
})
test('Per-question comparisons match each reference before computing cost and score deltas', () => {
  const selected = job('a', 'H37')
  const rows = [
    { ...grade('a', 'H37', 0.5), generated: 80 },
    grade('a', 'Original', 0, 'invalid'),
    grade('b', 'H37', 1, 'submitted', 100),
  ]
  const refs = () => taskReferences(runMatrix({ plan, jobs, selected, feed: { rows } }))
  assert.deepEqual(
    refs().map(({ score, tokens, active }) => [score, tokens, active]),
    [
      [0.5, -10, 0],
      [null, null, null],
    ],
  )
  rows.push({ ...grade('a', 'H37', 1, 'limit', 100), active: null })
  assert.deepEqual(
    refs().map(({ score, tokens, active }) => [score, tokens, active]),
    [
      [0.5, -10, 0],
      [-0.5, -10, null],
    ],
  )
  rows.push(rows[1])
  assert.equal(refs()[0].score, null)
  assert.equal(refs()[0].tokens, null)
  assert.deepEqual(
    taskReferences(runMatrix({ plan, jobs, selected: job('a', 'Original', 100), feed: { rows } })),
    [],
  )
})
test('A third cap shows the adjacent step even when its grade is still pending and the plan is unsorted', () => {
  const high = { ...job('a', 'H37'), cap: 400, index: jobs.length }
  const lane = { ...plan.lanes[0], caps: [400, 100, 200] }
  const rows = [
    { ...high, reward: 0.5, end: 'submitted' },
    grade('a', 'H37', 0, 'limit', 100),
    grade('a', 'Original', 1),
  ]
  const refs = (selected) =>
    taskReferences(runMatrix({ plan: { ...plan, lanes: [lane] }, jobs: [...jobs, high], selected, feed: { rows } }))
      .filter((pair) => !pair.sameBudget)
      .map(({ ref, score, adjacent }) => [ref.job.cap, score, adjacent])
  assert.deepEqual(refs(high), [[100, 0.5, false], [200, null, true]])
  rows.push(grade('a', 'H37', 1))
  assert.deepEqual(refs(high), [[100, 0.5, false], [200, -0.5, true]])
  assert.deepEqual(refs(job('a', 'H37')), [[100, 1, false]])
})
