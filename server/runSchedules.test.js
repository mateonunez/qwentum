import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import test from 'node:test'
import target from '../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { seal } from '../src/home/contracts.js'
import { stageDraft } from '../src/home/stagePlan.js'
import { benchDashboard, groupRelease } from './benchDashboard.js'
import { changeSchedule, dispatch, failSchedule, readSchedule, scheduleView } from './runSchedules.js'
import { records } from './scheduleStore.js'
import { waitForSchedule } from './scheduleWorker.mjs'

const [short, long, official] = await Promise.all(['short','long','official'].map(stage =>
  seal(stageDraft(stage,2,['P119','H39'],stage === 'short' ? [] : ['P119'],'a'.repeat(64)))))
const approval = 'b'.repeat(64)
const start = 1800000000
const deadline = start + 3600
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
const schedule = ({digest}, offset = 0) => ({
  action:'schedule', id:null, digest, zone, start:start+offset, deadline:deadline+offset,
})
const cancel = ({digest,id}) => ({action:'cancel',digest,id})
const reschedule = (slot,offset) => ({...schedule(slot,offset),action:'reschedule',id:slot.id})

// Only the clock and native boundaries are simulated. Exercise real approved
// plan shapes, window storage, dashboard validation and the atomic claim.
async function fixture(t) {
  const root = await realpath(await mkdtemp(join(tmpdir(),'schedule-test-')))
  t.after(() => rm(root,{recursive:true,force:true}))
  await mkdir(join(root,'.bench-cache','ud-study-v1'),{recursive:true,mode:0o700})
  const board = {valid:true, short:{state:'complete'}, groups:[short,long,official].map(plan => ({plan}))}
  const calls = { checks:[], armed:[], starts:[] }
  const services = {
    now:() => start-600,
    board:async () => board,
    legacy:async () => [],
    release:groupRelease,
    async nativeCheck(_,group) {
      calls.checks.push(group)
      return {plan:group.digest,jobs:group.jobs,approval,launched:false}
    },
    async arm(_,id) {
      assert.equal(readSchedule(root,id).state,'arming')
      calls.armed.push(id)
    },
    alive:async () => true,
    async start(_,file,digest,protocol,gpqa,until,group) {
      calls.starts.push({digest,protocol,gpqa,until,group})
      return {exitCode:0}
    },
  }
  const dashboard = benchDashboard(root,services)
  async function post(data,origin = 'http://localhost') {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(data))]), {
      method:'POST',url:'/bench/schedule',headers:{host:'localhost',origin,'content-type':'application/json'},
    })
    const res = {
      setHeader() {},
      writeHead(code) { this.status = code },
      end(body) { this.data = JSON.parse(body) },
    }
    await dashboard(req,res)
    return {status:res.status,...res.data}
  }
  return { root, board, calls, services, post, change:data => changeSchedule(root,data,services),
    view:() => scheduleView(root,board,services), run:id => dispatch(root,id,services) }
}

test('A saved GPQA revision exposes its exact controls and timing without returning approval or session', async t => {
  const {root,board,post,view,calls} = await fixture(t)
  board.groups[0].report = {state:'paused',session:'private-session'}
  assert.deepEqual(await view(),[])
  const {status,schedule:slot} = await post(schedule(short))
  assert.equal(status,200)
  assert.deepEqual(slot,{
    id:slot.id,stage:'short',revision:2,digest:short.digest,variants:short.variants,
    jobs:55,start,deadline,zone,state:'scheduled',legacy:false,
  })
  assert.deepEqual(await view(),[slot])
  assert.equal(readSchedule(root,slot.id).approval,approval)
  assert.equal(readSchedule(root,slot.id).session,'private-session')
  assert.deepEqual(calls.armed,[slot.id])
  assert.deepEqual(calls.starts,[])
  assert.equal((await post(schedule(short,7200))).status,409)
  assert.equal((await post(schedule(long,3540))).status,409)
  const adjacent = await post(schedule(long,3600))
  assert.equal(adjacent.schedule.jobs,100)
  assert.deepEqual(await view(),[slot,adjacent.schedule])
})

test('The schedule route rejects untrusted input before checking a model or writing any slot', async t => {
  const {root,calls,post} = await fixture(t)
  const data = schedule(short)
  assert.equal((await post(data,'http://other')).status,400)
  for (const change of [
    {command:'echo'},{approval},{stage:'official'},{id:'a'.repeat(32)},{action:'dispatch'},
    {digest:'c'.repeat(64)},{zone:'invalid'},{start:start-600},{start:start+1},{deadline:start},
    {deadline:start+86460},{start:start+31*86400,deadline:deadline+31*86400},
  ]) assert.equal((await post({...data,...change})).status,400)
  assert.deepEqual(calls,{checks:[],armed:[],starts:[]})
  assert.deepEqual(records(root),[])
})

test('Failed replacements preserve the first window. A successful edit invalidates stale requests', async t => {
  const {root,change,view,services,calls,run} = await fixture(t)
  const {schedule:first} = await change(schedule(long))
  const replace = reschedule(first,7200)
  const {nativeCheck,arm} = services
  services.nativeCheck = async () => ({plan:long.digest,approval,jobs:99,launched:false})
  await assert.rejects(change(replace),{reason:'preflight'})
  services.nativeCheck = nativeCheck
  services.arm = async () => { throw Error('Cannot register') }
  await assert.rejects(change(replace),/Cannot register/)
  assert.deepEqual(await view(),[first])
  services.arm = arm
  const {schedule:next} = await change(replace)
  assert.notEqual(first.id,next.id)
  assert.equal(readSchedule(root,first.id).state,'cancelled')
  await assert.rejects(change(replace),{reason:'changed'})
  await assert.rejects(change(cancel(first)),{reason:'changed'})
  await assert.rejects(change({...cancel(next),digest:short.digest}),{reason:'changed'})
  assert.deepEqual(await view(),[next])
  await change(cancel(next))
  await run(first.id)
  await run(next.id)
  assert.deepEqual(await view(),[])
  assert.deepEqual(calls.starts,[])
})

test('Scheduling fails closed if review or the edit window changes during preflight', async t => {
  const {board,services,change,calls,view} = await fixture(t)
  board.short.state = 'paused'
  await assert.rejects(change(schedule(long)))
  assert.equal(calls.checks.length,0)
  board.short.state = 'complete'
  const {schedule:first} = await change(schedule(long))
  const {arm,nativeCheck} = services
  services.arm = async (...args) => {
    await arm(...args)
    board.valid = false
  }
  await assert.rejects(change(reschedule(first,7200)))
  board.valid = true
  services.arm = arm
  let time = services.now()
  services.now = () => time
  services.nativeCheck = async (...args) => {
    time = first.start-30
    return nativeCheck(...args)
  }
  await assert.rejects(change(reschedule(first,7200)),{reason:'locked'})
  assert.deepEqual(await view(),[first])
  assert.deepEqual(calls.starts,[])
})

test('A cancelled retry does not resurrect an earlier failure on the same revision', async t => {
  const {services,change,view,run} = await fixture(t)
  const {schedule:first} = await change(schedule(short))
  services.now = () => first.start
  services.start = async () => ({exitCode:1})
  await run(first.id)
  assert.equal((await view())[0].state,'failed')
  const {schedule:retry} = await change(schedule(short,7200))
  assert.deepEqual(await view(),[retry])
  await change(cancel(retry))
  assert.deepEqual(await view(),[])
})

test('Concurrent edits cannot arm two conflicting windows after preflight', async t => {
  const {root,change,view,calls} = await fixture(t)
  const requests = await Promise.allSettled([change(schedule(short)),change(schedule(long))])
  const accepted = requests.find(r => r.status === 'fulfilled')
  const denied = requests.find(r => r.status === 'rejected')
  assert.equal(denied.reason.reason,'conflict')
  assert.deepEqual(await view(),[accepted.value.schedule])
  assert.deepEqual(records(root).filter(r => r.state === 'scheduled').map(r => r.id),[accepted.value.schedule.id])
  assert.deepEqual(calls.starts,[])
})

test('A different round can be scheduled during a run but dispatch still requires an idle worker', async t => {
  const {root,board,services,calls,change,run} = await fixture(t)
  board.groups[0].report = {state:'running',session:'active'}
  await assert.rejects(change(schedule(short)))
  const {schedule:slot} = await change(schedule(long))
  assert.deepEqual(calls.armed,[slot.id])
  services.now = () => slot.start
  await assert.rejects(run(slot.id))
  assert.equal(readSchedule(root,slot.id).state,'failed')
  assert.deepEqual(calls.starts,[])
})

test('The dispatch minute admits exactly one claim with the approved deadline and pinned group', async t => {
  const {root,board,change,services,run,calls,view} = await fixture(t)
  const {schedule:slot} = await change(schedule(long))
  services.now = () => start-30
  await assert.rejects(change(cancel(slot)),{reason:'locked'})
  await assert.rejects(change(reschedule(slot,7200)),{reason:'locked'})
  await assert.rejects(run(slot.id),{reason:'time'})
  assert.equal(readSchedule(root,slot.id).state,'scheduled')
  services.now = () => start
  const worker = new EventEmitter()
  const spawn = services.start
  const group = groupRelease(board,long.digest)
  services.start = async (...args) => {
    await spawn(...args)
    return worker
  }
  const dispatched = Promise.all([run(slot.id),run(slot.id)])
  await new Promise(resolve => setImmediate(resolve))
  assert.equal((await view())[0].state,'starting')
  board.groups[1].report = {state:'running',session:'live'}
  assert.deepEqual(await view(),[{...slot,state:'running'}])
  worker.emit('exit',0)
  await dispatched
  await run(slot.id)
  assert.equal(readSchedule(root,slot.id).state,'finished')
  assert.deepEqual(calls.starts,[{digest:long.digest,protocol:approval,gpqa:false,until:deadline,group}])
})

test('A missed dispatch minute and a changed resume session cannot launch a worker', async t => {
  const {root,board,change,services,run,calls,view} = await fixture(t)
  const {schedule:slot} = await change(schedule(short))
  services.alive = async () => false
  assert.equal((await view())[0].state,'inactive')
  services.now = () => start+60
  await waitForSchedule(root,slot.id,{readSchedule,dispatch:(_,id) => run(id),failSchedule},
    {now:() => services.now()*1000})
  assert.equal(readSchedule(root,slot.id).state,'missed')
  services.alive = async () => true
  board.groups[0].report = {state:'paused',session:'original'}
  const {schedule:next} = await change(reschedule(slot,7200))
  services.now = () => next.start
  board.groups[0].report.session = 'changed'
  await assert.rejects(run(next.id))
  assert.equal(readSchedule(root,next.id).state,'failed')
  assert.deepEqual(calls.starts,[])
})

test('The Original 128K pilot and saved official revisions can reserve time but never dispatch', async t => {
  const {root,change,calls,run,services,view} = await fixture(t)
  const {schedule:pilot} = await change(schedule(target))
  assert.deepEqual(pilot.variants,['Original'])
  assert.equal(pilot.jobs,3)
  const {schedule:group} = await change(schedule(official))
  assert.equal(group.jobs,9)
  const {schedule:moved} = await change(reschedule(group,3600))
  for (const slot of [pilot,moved]) {
    assert.equal(slot.state,'reserved')
    assert.equal(readSchedule(root,slot.id).approval,undefined)
    services.now = () => slot.start
    await run(slot.id)
    await change(cancel(slot))
  }
  assert.deepEqual(await view(),[])
  assert.deepEqual(calls,{checks:[],armed:[],starts:[]})
})

test('Expired reservations stay reviewable, without occupying compute or arming a timer', async t => {
  const {change,services,view,calls} = await fixture(t)
  const {schedule:pilot} = await change(schedule(target))
  services.now = () => pilot.deadline
  assert.equal((await view())[0].state,'expired')
  const {schedule:again} = await change(reschedule(pilot,7200))
  assert.equal(again.state,'reserved')
  assert.deepEqual(await view(),[again])
  assert.deepEqual(calls,{checks:[],armed:[],starts:[]})
})
