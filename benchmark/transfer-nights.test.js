import test from 'node:test'
import assert from 'node:assert/strict'
import { checkedPilot, screenProjection } from '../src/home/pilotFeed.js'
import plan from './transfer-nights-v1.json' with { type: 'json' }

const job = { suite: 'deepswe', id: 'numba-stencil-boundary-modes', cap: 4096 }
const feed = { pilot: plan.pilot, updated: 5000, state: 'running', current: job, rows: [], holds: [] }
test('stale nightly status keeps finished scores without a live task', () => {
  const valid = checkedPilot(feed, 10000)
  assert.equal(valid.state, 'running')
  const old = checkedPilot(feed, 60000)
  assert.equal(old.state, 'stale')
  assert.equal(old.current, null)
  assert.equal(checkedPilot({ ...feed, pilot: 'wrong' }), null)
})
test('unverified, repeated and out-of-bank rows cannot enter the pilot', () => {
  const row = { ...job, variant: 'Original', reward: 0 }
  const done = { ...feed, current: null, rows: [row] }
  assert.equal(checkedPilot(done, 10000).rows[0].reward, 0)
  assert.equal(checkedPilot({ ...done, holds: [job] }), null)
  assert.equal(checkedPilot({ ...done, rows: [row, row] }), null)
  for (const patch of [{ reward: null }, { variant: 'H37' }, { id: 'unknown' }, { cap: 512 }])
    assert.equal(checkedPilot({ ...done, rows: [{ ...row, ...patch }] }), null)
})

test('price only the matched coding screen after complete pilot review', () => {
  const report = { budgets: { deepswe: { budget: 8192 } }, rows: [] }
  assert.equal(screenProjection(report, 'deepswe'), null)
  for (const cap of [4096, 8192, 16384])
    for (let i = 0; i < 6; i++) report.rows.push({ suite: 'deepswe', cap, wall: cap === 8192 ? 100 : 10 })
  assert.deepEqual(screenProjection(report, 'deepswe'), { attempts: 18, seconds: 1800, tokens: 147456 })
  assert.equal(screenProjection(report, 'terminal'), null)
  report.budgets.deepswe.budget = null
  assert.equal(screenProjection(report, 'deepswe'), null)
})
