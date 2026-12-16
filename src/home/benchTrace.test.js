import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readTrace, nextFlag, previousTrace } from './benchTrace.js'

test('only preview the immediately preceding completed GPQA trial while waiting for live text', () => {
  const plan = { version: 12, capture: true }
  const current = { index: 2, suite: 'gpqa-short', phase: 'starting' }
  const last = { index: 1, suite: current.suite, turns: 1 }
  const live = { state: 'running', current, rows: [last] }
  assert.equal(previousTrace(plan, live, current), last)
  assert.equal(previousTrace(plan, live, last), null)
  assert.equal(previousTrace(plan, { ...live, rows: [] }, current), null)
  assert.equal(previousTrace(plan, { ...live, state: 'paused' }, current), null)
  assert.equal(previousTrace({ ...plan, capture: false }, live, current), null)
  current.phase = 'generating'
  current.generated = 0
  assert.equal(previousTrace(plan, live, current), last)
  current.generated = 128
  assert.equal(previousTrace(plan, live, current), null)
})

const plan = { digest: 'plan', capture: true }
const row = { index: 3, tag: 'attempt', generated: 40, reasoning: 35, cap: 40, turns: 4 }
const feed = { digest: plan.digest, protocol: 'protocol', state: 'complete' }
const data = {
  index: row.index,
  tag: row.tag,
  digest: plan.digest,
  protocol: feed.protocol,
  turns: [
    { action: 'limit', emitted: 15, reasoning: 15, text: 'first' },
    { action: 'run', emitted: 10, reasoning: 6, text: 'second' },
    { action: 'invalid', emitted: 6, reasoning: 5, text: 'third', omitted: 1, clipped: true },
    { action: 'limit', emitted: 9, reasoning: 9, text: 'fourth' },
  ],
}
const read = (overrides = {}) => readTrace({ plan, row, feed, trace: { data }, ...overrides })

test('trace review steps through each flagged turn once and distinguishes per-turn and trial limits', () => {
  const { items, flags, state } = read()
  assert.equal(state, 'ready')
  assert.deepEqual(flags, [0, 2, 3])
  assert.equal(items[0].atBudget, false)
  assert.equal(items[3].atBudget, true)
  assert.equal(nextFlag(flags, 1), 2)
  assert.equal(nextFlag(flags, 3), 0)
  assert.equal(nextFlag([], 0), undefined)
  const turns = data.turns.map((turn) => ({ ...turn, action: 'run' }))
  assert.deepEqual(read({ trace: { data: { ...data, turns } } }).flags, [2])
})

test('no text without capture or from other plans, attempts, trials and protocols', () => {
  assert.ok(read({ plan: { ...plan, capture: false } }).items.every((turn) => turn.text === undefined))
  assert.equal(read().items[0].text, 'first')
  for (const patch of [{ tag: 'previous' }, { index: 0 }, { protocol: 'different' }, { digest: 'other' }]) {
    const trace = { data: { ...data, ...patch } }
    assert.equal(read({ trace }).state, 'unavailable')
    assert.deepEqual(read({ trace, feed: { ...feed, state: 'running', current: row } }).items, [])
  }
})

test('live snapshots can be out of step, final rows require exact totals', () => {
  for (const patch of [{ turns: 5 }, { generated: 38 }, { reasoning: 32 }]) {
    const current = { ...row, ...patch }
    const live = { ...feed, current, state: 'running' }
    const syncing = read({ row: current, feed: live })
    assert.equal(syncing.state, 'syncing')
    assert.equal(syncing.items.length, 4)
    for (const blocked of [feed, { ...live, state: 'stale' }, { ...live, current: { index: 4 } }]) {
      assert.deepEqual(read({ row: current, feed: blocked }).items, [])
    }
    assert.equal(read({ row: { ...current, phase: 'verifying' }, feed: live }).state, 'unavailable')
  }
  assert.equal(read({ trace: { error: true } }).state, 'unavailable')
  assert.equal(read({ trace: null }).state, 'loading')
  assert.equal(read({ row: { turns: 0 } }).state, 'waiting')
})

test('switching cells while a request is in flight never shows the previous trial', () => {
  const selected = { ...row, index: 4, tag: 'selected' }
  const live = { ...feed, current: selected, state: 'running' }
  const show = (trace) => read({ row: selected, feed: live, trace })
  assert.deepEqual(show(null), { state: 'loading', items: [], flags: [] })
  assert.deepEqual(show({ data }), { state: 'syncing', items: [], flags: [] })
  assert.deepEqual(show({ error: true }), { state: 'unavailable', items: [], flags: [] })
  const fresh = { ...data, index: selected.index, tag: selected.tag }
  assert.equal(show({ data: fresh }).state, 'ready')
  assert.equal(read({ row: selected, trace: { data } }).state, 'unavailable')
})
