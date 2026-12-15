// Private one-shot GPQA windows. A time reservation on the 128K official
// profile never carries an approval and cannot reach the execution adapter.
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { armSchedule, schedulerAlive } from './scheduleWorker.mjs'
import { legacyWindows } from './legacySchedule.js'
import { records, transaction, scheduleRoot } from './scheduleStore.js'
import target from '../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { jobs } from '../src/home/contracts.js'

const now = () => Math.floor(Date.now()/1000)
const key = /^[a-f0-9]{64}$/
const active = s => ['scheduled','starting','reserved','inactive','running'].includes(s.state)
const running = report => ['running','preparing','checking','power'].includes(report?.state)
const check = (condition, code='changed') => {
  if (!condition) throw Object.assign(Error('Schedule unavailable'), { reason:code })
}

function publicWindow({ id, stage, revision, digest, variants, jobs, zone, start, deadline, state, legacy=false }) {
  return { id, stage, revision, digest, variants, jobs, zone, start, deadline, state, legacy }
}

function validateBinding(row,plan) {
  const stage = plan.stage ?? 'long'
  check(row.stage === stage && row.revision === plan.revision &&
    JSON.stringify(row.variants) === JSON.stringify(plan.variants) &&
    row.jobs === (row.digest === target.digest ? target.lanes.length : jobs(plan).length))
  check(typeof row.id === 'string' && /^[a-f0-9]{32}$/.test(row.id) &&
    Number.isSafeInteger(row.start) && Number.isSafeInteger(row.deadline) &&
    row.start < row.deadline && row.deadline <= row.start + 86400 && typeof row.zone === 'string')
  new Intl.DateTimeFormat('en',{timeZone:row.zone}).format(row.start*1000)
}

function lookup(board,digest) {
  const saved = board.groups.find(g => g.plan.digest === digest)
  if (saved) return saved
  const plan = board.frozen ?? board.readyLong
  if (plan?.digest === digest) return { plan, report:board.long }
  if (digest === target.digest) return {plan:{ ...target, stage:'official', planningOnly:true, variants:['Original'] }}
  return {}
}

export function readSchedule(root,id) {
  return records(root).find(r => r.id === id)
}

function move(root,id,state,from) {
  transaction(root,(rows,put) => {
    const row = rows.find(r => r.id === id)
    if (row && from.includes(row.state)) put({...row,state})
  })
}

export function failSchedule(root,id,state) {
  check(['failed','missed'].includes(state))
  move(root,id,'aborted',['arming'])
  move(root,id,state,['scheduled','starting'])
}

// The UI displays only the latest window per plan. A launchd receipt proves
// scheduling, not execution. Once a run reports, its live state takes priority.
export async function scheduleView(root, board, services={}) {
  const time = (services.now ?? now)()
  const legacy = await (services.legacy ?? legacyWindows)(root,board,time)
  const seen = new Set(), latest = []
  for (const row of [...records(root),...legacy]) {
    if (['arming','aborted'].includes(row.state) || seen.has(row.digest)) continue
    seen.add(row.digest)
    if (['cancelled','finished'].includes(row.state)) continue
    const {plan,report} = lookup(board,row.digest)
    if (!plan || report?.state === 'complete') continue
    validateBinding(row,plan)
    const item = publicWindow(row)
    if (row.state === 'reserved' && time >= row.deadline) item.state = 'expired'
    if (running(report) && row.state === 'starting') {
      latest.push({...item,state:'running'})
      continue
    }
    if (report && row.session !== report.session) continue
    if (!row.legacy && ['scheduled','starting'].includes(row.state)) {
      if (row.state === 'scheduled' && time >= row.start + 60) item.state = 'missed'
      else if (!await (services.alive ?? schedulerAlive)(root,row.id)) {
        item.state = row.state === 'starting' ? 'failed' : 'inactive'
      }
    }
    latest.push(item)
  }
  return latest.sort((a,b) => a.start-b.start)
}

function validate(request, time, minDelay=60) {
  const { action,id,digest,start,deadline,zone } = request
  const fields = action === 'cancel' ? 'action,digest,id' : 'action,deadline,digest,id,start,zone'
  check(Object.keys(request).sort().join() === fields && typeof digest === 'string' && key.test(digest))
  check(['schedule','reschedule','cancel'].includes(action) && (action === 'schedule' ? id === null :
    typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)))
  if (action !== 'cancel') {
    check(zone === Intl.DateTimeFormat().resolvedOptions().timeZone &&
      Number.isSafeInteger(start) && Number.isSafeInteger(deadline) && !(start%60) && !(deadline%60) &&
      start >= time + minDelay && start <= time+30*86400 && deadline > start && deadline <= start+86400,'time')
  }
}

function reconcile(windows, request, time, official) {
  const {id,digest,deadline,start} = request
  const prior = id && windows.find(r => r.id === id && r.digest === digest)
  if (id) {
    check(prior && ['scheduled','reserved','inactive','missed'].includes(prior.state))
    check(prior.state === 'reserved' || prior.start > time + 30 || time >= prior.start+60,'locked')
  }
  if (request.action !== 'cancel') {
    check(!windows.some(r => r.id !== id && active(r) && (r.digest === digest ||
      !official && r.stage !== 'official' && !(r.state === 'scheduled' && r.start+60 <= time) &&
      start < r.deadline && deadline > r.start)), 'conflict')
  }
  return prior
}

function retire(prior,put) {
  if (!prior) return
  if (prior.legacy) prior.cancelLegacy()
  else put({...prior,state:'cancelled'})
}

export async function changeSchedule(root, request, services) {
  const clock = services.now ?? now
  validate(request,clock())
  const {digest,action,zone,start,deadline} = request
  const board = await services.board(root)
  const legacy = await (services.legacy ?? legacyWindows)(root,board,clock())
  if (action === 'cancel') {
    transaction(root,(rows,put) => retire(reconcile([...legacy,...rows],request,clock()),put))
    return {cancelled:true}
  }
  const {plan} = lookup(board,digest)
  check(board.valid && plan)
  const stage = plan.stage ?? 'long'
  const official = stage === 'official'
  const count = digest === target.digest ? target.lanes.length : jobs(plan).length
  check(['short','long','official'].includes(stage) && !!plan.planningOnly === official && count > 0)
  // A killed dispatcher cannot complete its own status update. Only close
  // stale claims on a new operator action and never while a run is live.
  if (!official) for (const row of records(root)) {
    if (row.state === 'starting' && !running(lookup(board,row.digest).report) &&
      !await (services.alive ?? schedulerAlive)(root,row.id)) move(root,row.id,'failed',['starting'])
  }
  reconcile([...legacy,...records(root)],request,clock(),official)
  const id = randomBytes(16).toString('hex')
  const record = {id,stage,revision:plan.revision,digest,variants:plan.variants,jobs:count,zone,start,deadline,
    state:official ? 'reserved' : 'scheduled'}
  if (!official) {
    const group = services.release(board,digest,{future:true})
    const result = await services.nativeCheck(root,group).catch(() => null)
    check(result?.launched === false && result.jobs === count && result.plan === digest &&
      typeof result.approval === 'string' && key.test(result.approval),'preflight')
    record.approval = result.approval
    record.session = group.session
    transaction(root,(_,put) => put({...record,state:'arming'}))
    try {
      mkdirSync(join(scheduleRoot(root),id),{mode:0o700})
      await (services.arm ?? armSchedule)(root,id)
      const current = services.release(await services.board(root),digest,{future:true})
      check(JSON.stringify(group) === JSON.stringify(current))
    } catch (error) {
      move(root,id,'aborted',['arming'])
      throw error
    }
  }
  try {
    transaction(root,(rows,put) => {
      validate(request,clock(),1)
      if (!official) check(rows.some(r => r.id === id && r.state === 'arming'))
      const prior = reconcile([...legacy,...rows],request,clock(),official)
      retire(prior,put)
      put(record)
    })
  } catch (error) {
    if (!official) move(root,id,'aborted',['arming'])
    throw error
  }
  return {schedule:publicWindow(record)}
}

// Only the local launchd worker enters here. No HTTP endpoint can claim a job.
// The native adapter re-derives the approval, checks resume identity, resource
// limits and the exclusive inference lock before opening the model.
export async function dispatch(root,id,services) {
  const clock = services?.now ?? now
  const row = transaction(root,(rows,put) => {
    const record = rows.find(r => r.id === id)
    if (record?.state !== 'scheduled') return
    const time = clock()
    check(['short','long'].includes(record.stage) && key.test(record.approval) &&
      time >= record.start && time < Math.min(record.start+60,record.deadline),'time')
    put({...record,state:'starting'})
    return record
  })
  if (!row) return
  try {
    services ??= (await import('./benchDashboard.js')).groupServices
    const board = await services.board(root)
    const group = services.release(board,row.digest)
    validateBinding(row,lookup(board,row.digest).plan)
    check(group.stage === row.stage && group.revision === row.revision && group.session === row.session &&
      group.jobs === row.jobs && group.digest === row.digest && clock() < Math.min(row.start+60,row.deadline))
    const log = join(scheduleRoot(root),id,'run')
    const child = await services.start(root,log,row.digest,row.approval,false,row.deadline,group)
    const code = child.signalCode ? null : child.exitCode ?? await new Promise(resolve => {
      child.once('exit',resolve)
      child.ref?.()
    })
    move(root,id,code === 0 ? 'finished' : 'failed',['starting'])
  } catch (error) {
    failSchedule(root,id,'failed')
    throw error
  }
}
