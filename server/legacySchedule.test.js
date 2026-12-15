import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { appendFile, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { emptyDraft, longDraft } from '../src/home/cohort.js'
import { seal } from '../src/home/contracts.js'
import { groupRelease } from './benchDashboard.js'
import { legacyWindows } from './legacySchedule.js'
import { changeSchedule, scheduleView } from './runSchedules.js'

const plan = await seal(longDraft(['P119','H1','H2'],emptyDraft,'a'.repeat(64)))
const approval = 'b'.repeat(64), entry = 'c'.repeat(64)
const start = 1800000000, cutoff = start+3600
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone

async function fixture(t) {
  const root = await realpath(await mkdtemp(join(tmpdir(),'long-window-')))
  t.after(() => rm(root,{recursive:true,force:true}))
  const dir = join(root,'.bench-cache','ud-study-v1','local.qwentum.gpqa-long-20270115-0800')
  await mkdir(dir,{recursive:true,mode:0o700})
  const board = {valid:true,groups:[],short:{state:'complete'},readyLong:plan}
  const cancel = join(dir,'cancel'), script = join(dir,'window.sh')
  // Only marker text and a synthetic receipt. No interpreter or operator jobs.
  const text = [
    'fixture','start=' + start,'[ -e ' + cancel + ' ]',entry,plan.digest,
    '--panel long --revision 1 --approve ' + approval + ' --deadline ' + cutoff,'',
  ].join('\n')
  await writeFile(script,text,{mode:0o600})
  await writeFile(join(dir,'preflight.json'),JSON.stringify({
    start,cutoff,approval,entry,launched:false,jobs:80,plan:plan.digest,
  }),{mode:0o600})
  const services = {
    now:() => start-300,board:async () => board,release:groupRelease,
    legacy:(root,board,now) => legacyWindows(root,board,now,async () => true),
    alive:async () => true,arm:async () => {},
    nativeCheck:async () => ({launched:false,approval,plan:plan.digest,jobs:80}),
  }
  const view = () => scheduleView(root,board,services)
  const [slot] = await view()
  return {board,services,view,slot,dir,script,cancel,change:request => changeSchedule(root,
    {digest:plan.digest,id:slot.id,...request},services)}
}

test('A private Long window is manageable without reading commands or approvals into Home', async t => {
  const {slot,view,cancel,change,services} = await fixture(t)
  assert.equal(slot.state,'scheduled')
  assert.equal(slot.legacy,true)
  assert.equal(slot.deadline,cutoff)
  assert.deepEqual(slot.variants,plan.variants)
  assert.ok(!JSON.stringify(slot).includes(approval))
  assert.equal(existsSync(cancel),false)
  const replace = {action:'reschedule',start:start+600,deadline:cutoff,zone}
  services.arm = async () => { throw Error('registration failed') }
  await assert.rejects(change(replace))
  assert.equal(existsSync(cancel),false)
  assert.deepEqual(await view(),[slot])
  services.arm = async () => {}
  const {schedule:next} = await change(replace)
  assert.equal(existsSync(cancel),true)
  assert.equal(next.legacy,false)
  assert.deepEqual(await view(),[next])
  await assert.rejects(change({action:'cancel'}))
})

test('Closing the edit window, stale requests and actual dispatch protect the operator job', async t => {
  const {board,dir,script,services,view,cancel,change} = await fixture(t)
  await appendFile(script,'changed\n')
  await assert.rejects(change({action:'cancel'}))
  const [slot] = await view()
  services.now = () => start-30
  await assert.rejects(change({action:'cancel',id:slot.id}),{reason:'locked'})
  await mkdir(join(dir,'dispatched'))
  assert.equal((await view())[0].state,'starting')
  board.long = {state:'running'}
  assert.equal((await view())[0].state,'running')
  await assert.rejects(change({action:'cancel',id:slot.id}))
  assert.equal(existsSync(cancel),false)
  board.long.state = 'complete'
  assert.deepEqual(await view(),[])
})
