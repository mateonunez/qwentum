import test from 'node:test'
import assert from 'node:assert/strict'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { routeFor } from '../routes.js'
import { overviewFlow, stageWindows, windowLink } from './scheduleOverview.js'
import { dayZeroPlans, overviewBoard } from './stagePlan.js'
import { selectionBoard } from './cohort.js'

const first = { stage:'long', revision:1, digest:'first', start:500, state:'scheduled' }
const reservation = { stage:'official', revision:1, digest:target.digest, start:400, state:'reserved' }
const source = { readyLong:{ digest:first.digest, revision:1 }, schedules:[first,reservation] }

test('Overview links to the exact GPQA window or official reservation', () => {
  const long = stageWindows(source,'long')
  assert.equal(long.slot,first)
  assert.deepEqual(long.others,[])
  assert.equal(routeFor(windowLink(long.slot,(it) => it)),'home/ud-round-long/r1/plan/it')
  const official = stageWindows(source,'official')
  assert.equal(official.slot,reservation)
  assert.equal(routeFor(windowLink(official.slot,(_,en) => en)),'home/official/r1/plan/en')
})

test('A later draft or live run never inherits a different round’s schedule', () => {
  const second = { ...first,revision:2,digest:'second',start:300 }
  const board = { ...source,groups:[{ plan:second }],schedules:[...source.schedules,second] }
  const result = stageWindows(board,'long')
  assert.equal(result.slot,second)
  assert.deepEqual(result.others,[first])
  const live = stageWindows({ ...board,long:{state:'running'} },'long')
  assert.equal(live.slot,null)
  assert.equal(live.revision,1)
  assert.deepEqual(live.others,[second])
  assert.deepEqual(board.schedules,[first,reservation,second])
})

test('Completed, cancelled and unavailable windows do not advertise upcoming work', () => {
  assert.ok(!stageWindows({ ...source,long:{state:'complete'} },'long').slot)
  assert.ok(!stageWindows({ ...source,scheduleError:true },'long').slot)
  assert.ok(!stageWindows({ ...source,schedules:[{...first,state:'cancelled'}] },'long').slot)
  assert.deepEqual(stageWindows({},'short').others,[])
})

function completedScreen() {
  const groups = dayZeroPlans().map((plan,i) => ({
    plan, report:{digest:plan.digest, state:'complete', done:i === 0 ? 165 : 300},
  }))
  return { ...selectionBoard({}), valid:true, groups,
    clock:{ panelRevision:2, state:'prepared', completed:0, total:7000,
      pilot:{ state:'paused', completed:0, total:168, groups:12 } } }
}

test('Completed GPQA belongs to history while the pilot and confirmation progress independently', () => {
  const source = completedScreen()
  const flow = () => overviewFlow(source, overviewBoard(source))
  assert.equal(flow().history,true)
  assert.equal(flow().stage,'pilot')
  Object.assign(source.clock.pilot,{state:'running',completed:4})
  assert.equal(flow().stage,'pilot')
  assert.equal(source.clock.completed,0)
  Object.assign(source.clock.pilot,{state:'complete',completed:168})
  assert.equal(flow().stage,'confirmation')
  Object.assign(source.clock,{state:'complete',completed:7000})
  assert.equal(flow().stage,'official')
})

test('A pending, partial or scheduled screen stays visible and a preview has no pilot', () => {
  for (const change of [{state:'running'},{state:'paused'},{held:true},{done:164}]) {
    const source = completedScreen()
    Object.assign(source.groups[0].report,change)
    assert.equal(overviewFlow(source,overviewBoard(source)).history,false)
  }
  const source = completedScreen()
  source.schedules = [first]
  assert.equal(overviewFlow(source,overviewBoard(source)).history,false)
  delete source.clock
  delete source.groups[0].report
  assert.equal(overviewFlow(source,overviewBoard(source)).stage,'short')
})
