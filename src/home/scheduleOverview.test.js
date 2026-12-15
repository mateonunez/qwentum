import test from 'node:test'
import assert from 'node:assert/strict'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { routeFor } from '../routes.js'
import { stageWindows, windowLink } from './scheduleOverview.js'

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
