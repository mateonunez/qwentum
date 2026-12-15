import { test } from 'node:test'
import assert from 'node:assert/strict'
import calibration from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import screening from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import archive from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import { jobs, seal, taskDraft } from './contracts.js'
import { eveningPlan } from './eveningPlan.js'

const pilot = await seal(taskDraft())
const record = (plan, rows, state = 'complete', current = null) => ({
  loaded: true,
  feed: { digest: plan.digest, rows, state, current },
})
const grade = (job, wall = 10) => ({ ...job, wall, generated: job.cap, end: 'limit', reward: 0 })
const history = jobs(archive).map((job) => grade(job, { Original: 30, H37: 20, H29: 10 }[job.variant] ?? 100))
const [coq, coding, repo] = jobs(pilot)
const idle = { loaded: true, feed: null }
const input = {
  handoff: 'finished',
  now: Date.parse('2026-12-15T11:00:00+01:00'),
  pilot,
  budget: idle,
  future: idle,
  tasks: record(pilot, [grade(coq, 4200), grade(coding, 7400)], 'paused', repo),
  previous: record(archive, history),
}

test('Price the remaining screening work by matched parents and isolate the two approvals', () => {
  const { steps, later, seconds, fits, autoStart } = eveningPlan(input)
  assert.deepEqual(
    steps.map((s) => [s.id, s.done, s.total, s.reason, s.seconds]),
    [
      ['coq', 0, 1, 'approval', 8400],
      ['short', 0, 77, 'approval', 11 * 120],
      ['long', 0, 140, 'short', 20 * 120],
    ],
  )
  assert.equal(seconds, 8400 + 31 * 120)
  assert.equal(fits, true)
  assert.equal(autoStart, false)
  assert.deepEqual(
    steps.map((s) => s.deadline),
    [30500, 600, 1800],
  )
  assert.deepEqual(
    later.map((s) => [s.id, s.reason, s.seconds]),
    [
      ['deepswe', 'time', 14800],
      ['nl2repo', 'resume', null],
      ['final', 'confirmation', null],
    ],
  )
  assert.equal(later[0].deadline, 13000)
  assert.equal(later[0].required, 10.1)
  assert.equal(later[0].total, null)
})

test('Public, stale, malformed or foreign reports cannot establish an expected finish', () => {
  const preview = eveningPlan()
  assert.equal(preview.fits, null)
  assert.ok(preview.steps.every((s) => s.done === null && s.seconds === null))
  for (const previous of [
    undefined,
    record(archive, history, 'stale'),
    record(screening, history),
    record(archive, history.slice(1)),
    record(archive, [...history, history[0]]),
    record(archive, [{ ...history[0], wall: null }, ...history.slice(1)]),
  ]) {
    const report = eveningPlan({ ...input, previous })
    assert.equal(report.steps[1].seconds, null)
    assert.equal(report.seconds, null)
    assert.equal(report.fits, null)
  }
  for (const future of [
    {},
    { ...idle, error: true },
    record(screening, [], 'stale'),
    record(archive, history),
  ]) {
    const report = eveningPlan({ ...input, future })
    assert.equal(report.steps[1].done, null)
    assert.equal(report.fits, null)
  }
  for (const tasks of [
    record(pilot, [], 'paused'),
    record(pilot, [grade(coq), grade(coq)], 'paused'),
    record(pilot, [{ ...grade(coq), end: 'submitted' }], 'paused'),
  ]) {
    const report = eveningPlan({ ...input, tasks })
    assert.equal(report.steps[0].reason, 'pilot')
    assert.equal(report.fits, null)
  }
})

test('Unfinished attempts retain full estimated cost, graded ones leave the remaining forecast', () => {
  const budget = record(calibration, [grade(jobs(calibration)[0], 9100)])
  const list = jobs(screening)
  const future = record(
    screening,
    list.slice(0, 77).map((j) => grade(j)),
    'running',
    list[77],
  )
  const report = eveningPlan({ ...input, budget, future })
  assert.deepEqual(
    report.steps.map((s) => [s.state, s.done]),
    [
      ['complete', 1],
      ['complete', 77],
      ['active', 0],
    ],
  )
  assert.equal(report.seconds, 20 * 120)
  const paused = eveningPlan({
    ...input,
    budget,
    future: record(screening, [grade(list[0])], 'paused', list[1]),
  })
  assert.equal(paused.steps[1].reason, 'resume')
  assert.equal(paused.steps[2].reason, 'short')
  assert.equal(eveningPlan({ ...input, handoff: 'waiting' }).steps[0].reason, 'pilot')
  assert.equal(eveningPlan({ ...input, future: record(screening, [], 'power') }).steps[1].reason, 'power')
  assert.equal(paused.seconds, 31 * 120 - 30)
  const complete = eveningPlan({
    ...input,
    budget,
    future: record(
      screening,
      list.map((j) => grade(j)),
    ),
  })
  assert.equal(complete.seconds, 0)
  assert.equal(complete.later.at(-1).state, 'held')
  assert.equal(complete.autoStart, false)
})

test('An elapsed Rome night, including a change of clocks, cannot be reused as available time', () => {
  const at = (date) => eveningPlan({ ...input, now: Date.parse(date) })
  assert.equal(at('2026-03-28T19:00:00+01:00').windowSeconds, 11 * 3600)
  assert.equal(at('2026-10-24T20:00:00+02:00').windowSeconds, 13 * 3600)
  const nearMorning = at('2026-12-16T05:30:00+01:00')
  assert.equal(nearMorning.remainingSeconds, 9000)
  assert.equal(nearMorning.fits, false)
})

test('A long night cannot override a task watchdog or the supervisor stopping margin', () => {
  const slow = eveningPlan({ ...input, tasks: record(pilot, [grade(coq, 16000)], 'paused') })
  assert.ok(slow.seconds < slow.windowSeconds)
  assert.equal(slow.steps[0].reason, 'time')
  assert.equal(slow.fits, false)
  const late = eveningPlan({
    ...input,
    now: Date.parse('2026-12-16T05:39:50+01:00'),
    future: record(
      screening,
      jobs(screening).map((j) => grade(j)),
    ),
  })
  assert.equal(late.seconds, 8400)
  assert.equal(late.remainingSeconds, 8410)
  assert.equal(late.fits, false)
})

import routed from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
test('Only linked Short parity adds a separately priced, approval-gated Long scenario', () => {
  const result = j => ({...grade(j),gpqaStatus:'unfinished'})
  const future = record(screening,jobs(screening).slice(0,77).map(result),'paused')
  Object.assign(future.feed,{session:'parent',protocol:'a'.repeat(64)})
  const divergence = record(routed,jobs(routed).map(j=>({...result(j),route:'Original',decisionIndex:3})))
  Object.assign(divergence.feed,{session:'pilot',parentSession:'parent',protocol:'b'.repeat(64)})
  const report = eveningPlan({...input,future,divergence})
  assert.deepEqual(report.steps.map(s=>s.total),[1,88,140,20])
  assert.equal(report.steps[1].done,88)
  assert.equal(report.steps[3].reason,'long')
  assert.equal(report.steps[3].seconds,2000)
  assert.equal(report.autoStart,false)
  future.feed.state='complete'
  future.feed.rows=jobs(screening).map(result)
  assert.equal(eveningPlan({...input,future,divergence,divergenceLong:idle}).steps[3].reason,'approval')
  divergence.feed.parentSession='other'
  assert.equal(eveningPlan({...input,future,divergence}).steps.length,3)
})
