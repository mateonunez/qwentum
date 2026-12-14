import test from 'node:test'
import assert from 'node:assert/strict'
import { attempt, compareBudgets, focusSlot, matches, nextSlot, slots, summarize } from './budgetResults.js'
import { checkedPilot } from './pilotFeed.js'
import plan from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }

const [coq, lean, first, second] = slots
const graded = (slot, reward = 0, end = 'limit') => ({
  ...slot,
  variant: 'Original',
  end,
  reward,
  reasoning: 70,
  generated: 100,
  active: 10,
  wall: 20,
})
const feed = {
  pilot: plan.pilot,
  state: 'running',
  updated: 1000,
  holds: [{ ...lean, reason: 'capacity' }],
  rows: [graded(coq)],
  current: { ...first, phase: 'verifying', generated: 4096 },
}

test('the 42 slots preserve the budget-major plan and distinguish live, held and ungraded work', () => {
  assert.equal(slots.length, 42)
  assert.deepEqual(
    slots.filter((s) => s.id === coq.id).map((s) => s.cap),
    [4096, 8192, 16384],
  )
  assert.equal(attempt(feed, coq).row.reward, 0)
  assert.equal(attempt(feed, lean).state, 'held')
  assert.equal(attempt(feed, first).state, 'running')
  assert.equal(attempt(feed, first).row.reward, undefined)
  assert.equal(attempt(feed, second).state, 'pending')
  assert.ok(matches(first, focusSlot(feed)))
  assert.ok(matches(coq, focusSlot(feed, 'terminal')))
  assert.ok(matches(second, nextSlot(feed)))
  assert.equal(nextSlot(null), null)
  assert.ok(matches(coq, focusSlot(null)))
})

test('interruption removes the current slot but preserves verified work and next eligible task', () => {
  for (const state of ['pressure', 'storage', 'power', 'review', 'watchdog', 'running']) {
    const stopped = checkedPilot({ ...feed, state }, 47000)
    assert.equal(stopped.current, null)
    assert.ok(matches(coq, focusSlot(stopped)))
    assert.ok(matches(first, nextSlot(stopped)))
  }
  assert.equal(checkedPilot({ ...feed, holds: [null] }), null)
  assert.equal(checkedPilot({ ...feed, holds: [{ ...lean, suite: 'constructor' }] }), null)
})

test('a scored cutoff can be solved, and missing observations stay missing', () => {
  const results = summarize([graded(coq, 1), graded(first, 0.5, 'timeout'), graded(second, 0, 'invalid')])
  assert.deepEqual(results, {
    count: 3,
    solved: 1,
    score: 0.5,
    failed: 0,
    limit: 1,
    timeout: 1,
    invalid: 1,
    cutoffs: 2,
    reasoning: 210,
    generated: 300,
    active: 30,
    wall: 60,
  })
  assert.equal(summarize([]).score, null)
  assert.equal(summarize([{ end: 'submitted' }]).score, null)
  assert.equal(summarize([graded(coq, 0, 'submitted'), graded(first, 0, 'limit')]).failed, 1)
  assert.equal(summarize([]).solved, null)
  assert.equal(summarize([{ reward: 0 }]).generated, null)
  assert.equal(summarize([{ reward: 0 }]).cutoffs, null)
})

test('half of planned trials at cutoff excludes a budget even with outstanding work', () => {
  const { stages, shared, complete } = compareBudgets(feed, 'terminal')
  assert.equal(complete, false)
  assert.equal(shared, 0)
  assert.equal(stages[0].excluded, true)
  assert.equal(stages[1].excluded, false)
  assert.equal(stages[0].paired.score, null)
  assert.equal(stages[1].score, null)
})

test('ranking uses the intersection of exact IDs, with a recommendation only from a complete review', () => {
  const budgets = { terminal: { budget: 8192 } }
  const rows = [
    graded(coq, 1, 'submitted'),
    graded({ ...coq, cap: 8192 }, 1, 'submitted'),
    graded({ ...lean, cap: 16384 }, 1, 'submitted'),
  ]
  assert.equal(compareBudgets({ rows, budgets }, 'terminal').shared, 0)
  rows.push(graded({ ...coq, cap: 16384 }, 0, 'submitted'))
  const partial = compareBudgets({ rows, budgets }, 'terminal')
  assert.equal(partial.shared, 1)
  assert.equal(partial.stages[2].paired.score, 0)
  assert.equal(
    partial.stages.some((s) => s.proposed),
    false,
  )
  rows.push(graded(lean, 0, 'submitted'), graded({ ...lean, cap: 8192 }, 1, 'submitted'))
  const winner = compareBudgets({ rows, budgets }, 'terminal').stages[0]
  assert.equal(winner.cap, 8192)
  assert.equal(winner.proposed, true)
  assert.equal(compareBudgets({ rows, budgets, state: 'stale' }, 'terminal').stages[0].proposed, false)
})
