import test from 'node:test'
import assert from 'node:assert/strict'
import { afterConflicts, checkWindow, initialWindow, isLocked, isPlanned, localMinute } from './scheduleForm.js'

// The browser and the Mac share the host clock. Run the same cases on any CI host.
process.env.TZ = 'Europe/Rome'
const now = Date.parse('2026-12-15T17:10:00+01:00') / 1000
const fields = { start:'2026-12-15T18:30', deadline:'2026-12-16T08:00' }
const slot = { id:'one', state:'scheduled', start:now + 4800, deadline:now + 53400 }
const reservation = { ...slot, state:'reserved' }

test('The review preserves local times across midnight and sends UTC instants with the host zone', () => {
  assert.deepEqual(initialWindow(slot,now),fields)
  assert.deepEqual(initialWindow(null,now),{...fields,start:'2026-12-15T17:15'})
  assert.deepEqual(checkWindow(fields,null,[],false,now),{
    start:slot.start, deadline:slot.deadline, zone:'Europe/Rome',
  })
  assert.equal(checkWindow(fields,slot,[slot],false,now).issue,'same')
  assert.equal(checkWindow({...fields,start:'2026-12-15T18:31'},slot,[slot],false,now).start,slot.start + 60)
})

test('The next free slot skips other automated windows, keeps duration and leaves the input unchanged', () => {
  const second = { ...slot,id:'two',start:slot.deadline + 900,deadline:slot.deadline + 3600 }
  const slots = [{...reservation,id:'reserved',deadline:second.deadline+7200},second,{...slot,state:'running'}]
  const preferred = afterConflicts(fields,null,slots,now)
  const next = checkWindow(preferred,null,slots,false,now)
  assert.equal(next.start,second.deadline+60)
  assert.equal(next.deadline-next.start,slot.deadline-slot.start)
  assert.deepEqual(initialWindow(slot,now),fields)
  assert.equal(afterConflicts(fields,null,[reservation],now),null)
  assert.equal(afterConflicts(fields,null,[{...slot,deadline:now + 30*86400}],now),null)
})

test('Ambiguous, missing, invalid and past local times cannot authorize an automatic launch', () => {
  for (const start of ['2026-03-29T02:30','2026-10-25T02:30','2026-02-29T15:00','']) {
    assert.equal(checkWindow({...fields,start},null,[],false,now).issue,'clock')
  }
  for (const offset of [-60, 0, 30 * 86400 + 60]) {
    assert.equal(checkWindow({...fields,start:localMinute(now + offset)},null,[],false,now).issue,'start')
  }
  for (const delta of [-60, 0, 86460]) {
    assert.equal(checkWindow({...fields,deadline:localMinute(slot.start + delta)},null,[],false,now).issue,'deadline')
  }
  for (const offset of [60, 30 * 86400]) {
    const start = localMinute(now + offset)
    const deadline = localMinute(now + offset + 86400)
    assert.equal(checkWindow({start,deadline},null,[],false,now).deadline,now + offset + 86400)
  }
})

test('Only active automated windows conflict. Touching edges and planning reservations remain valid', () => {
  for (const state of ['scheduled','starting']) {
    const current = {...slot,state}
    assert.deepEqual(checkWindow(fields,null,[current],false,now),{issue:'conflict',overlap:current})
  }
  const adjacent = {...fields,start:localMinute(slot.deadline),deadline:localMinute(slot.deadline + 60)}
  assert.equal(checkWindow(adjacent,null,[slot],false,now).start,slot.deadline)
  assert.equal(checkWindow(fields,null,[slot],true,now).start,slot.start)
  assert.equal(checkWindow(fields,null,[reservation],false,now).start,slot.start)
  assert.equal(checkWindow(fields,null,[{...slot,state:'cancelled'}],false,now).start,slot.start)
})

test('Last 30 seconds freeze timed starts and never prevent editing a reservation', () => {
  assert.equal(isLocked(slot,slot.start-31),false)
  assert.equal(isLocked(slot,slot.start-30),true)
  assert.equal(isLocked(reservation,slot.deadline),false)
  assert.ok(isPlanned(slot) && isPlanned(reservation))
  const inactive = { ...slot,state:'inactive' }
  assert.equal(isLocked(inactive,slot.start + 59),true)
  assert.equal(isLocked(inactive,slot.start + 60),false)
  assert.ok(isPlanned(inactive) && isPlanned({...slot,state:'missed'}))
  for (const state of ['starting','cancelled','failed','finished'])
    assert.equal(isPlanned({state}),false)
})
