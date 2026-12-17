import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import { EventEmitter } from 'node:events'
import { createHash } from 'node:crypto'
import { emptyDraft, shortPlan } from '../src/home/cohort.js'
import { family } from '../research/screen/clockFamily.js'
import campaign from '../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import budget from '../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import future from '../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import divergence from '../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import divergenceLong from '../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import { groupRelease, publishGroup, roundView } from './benchDashboard.js'
import { benchDashboard, checkedReport, checkedTurns, installProgress, longRepeat } from './benchDashboard.js'
import { defaultPlan, jobs, seal, currentRegistry } from '../src/home/contracts.js'

test('P119 is local only, binds to the matching Short session and exposes the decision without token IDs', async t => {
  const { root, send, calls } = await harness(t)
  const base = join(root, '.bench-cache','ud-study-v1')
  const parent = join(base,'runs',future.digest)
  const dir = join(base,'runs',divergence.digest)
  const save = (folder,path,data) => writeFile(join(folder,path+'.json'), JSON.stringify(data), {mode:0o600})
  const { digest } = divergence
  assert.equal((await send('check', {plan:divergence})).status,400)
  assert.equal((await send(digest)).data.live,null)
  await mkdir(parent,{recursive:true})
  const order = {plan:digest,parent:future.digest,session,protocol,deadline:Math.floor(Date.now()/1000)+3600}
  await save(parent,'plan',future)
  await save(parent,'protocol',{digest:protocol})
  await save(parent,'live',{...live,digest:future.digest,rows:[]})
  await save(base,'short-supplement',order)
  assert.deepEqual((await send(future.digest)).data.live.supplement, {plan:digest, deadline:order.deadline})
  for (const change of [{session:'other'}, {protocol:digest}, {deadline:1}, {plan:future.digest}]) {
    await save(base,'short-supplement',{...order,...change})
    assert.equal((await send(future.digest)).data.live.supplement,undefined)
  }
  await mkdir(join(dir,'0'),{recursive:true})
  const [job] = jobs(divergence)
  const tokens = [42,248069,32,248046]
  const grade = {...row,...job,generated:4,reasoning:1,end:'submitted',reward:1,
    gpqaStatus:'correct',naturalEnd:true,repeatTokens:0}
  const turn = {...trace.turns[0],action:'submit',emitted:4,reasoning:1,tokenIds:tokens,
    sequenceHash:createHash('sha256').update(JSON.stringify(tokens)).digest('hex')}
  await save(dir,'plan',divergence)
  await save(dir,'protocol',{digest:protocol})
  await save(dir,'live',{...live,session:'a'.repeat(32),digest,rows:[grade]})
  await save(dir,'0/reasoning',{...trace,digest,turns:[turn]})
  await save(dir,'0/result',{job,protocol,tag,generated:4,gpqaStatus:'correct',turnsHash:'fixture',
    observation:[1,43,248069,1]})
  assert.equal((await send(digest)).status,400)
  await save(dir,'parent',{plan:future.digest,session,grades:'f'.repeat(64)})
  const {live:result} = (await send(digest)).data
  assert.equal(result.parentSession,session)
  assert.equal(result.parentGrades,'f'.repeat(64))
  assert.deepEqual(result.rows,[{...grade,route:'H16.3',decisionIndex:1,repeatScan:null}])
  assert.equal((await send(digest+'/turns/0')).data.turns[0].tokenIds,undefined)
  assert.equal((await send('pause',{digest,session})).status,400)
  assert.deepEqual(calls,[])
})

test('Long P119 reads the matching parent receipt without allowing execution or borrowing Short grades', async t => {
  const { root, send, calls } = await harness(t)
  const { digest } = divergenceLong
  const dir = join(root,'.bench-cache','ud-study-v1','runs',digest)
  assert.equal((await send('check',{plan:divergenceLong})).status,400)
  assert.equal((await send(digest)).data.live,null)
  await mkdir(dir,{recursive:true})
  const save = (name,data) => writeFile(join(dir,name+'.json'),JSON.stringify(data),{mode:0o600})
  await save('plan',divergenceLong)
  await save('protocol',{digest:protocol})
  await save('live',{...live,digest,rows:[]})
  const ref = {plan:future.digest,session:'a'.repeat(32),grades:'c'.repeat(64),short:'d'.repeat(64)}
  await save('parent',{...ref,plan:divergence.digest})
  assert.equal((await send(digest)).status,400)
  await save('parent',ref)
  const {live:report} = (await send(digest)).data
  assert.equal(report.parentGrades,ref.grades)
  assert.equal(report.parentSession,ref.session)
  assert.deepEqual(report.rows,[])
  assert.equal((await send('pause',{digest,session:ref.session})).status,400)
  assert.equal((await send('pause',{digest,session})).status,200)
  assert.deepEqual(JSON.parse(await readFile(join(dir,'stop.json'),'utf8')),{digest,session})
  assert.deepEqual(calls,[])
})

test('Original budget pilot reads its own private grades. The general editor cannot launch it', async t => {
  const { root, send, calls } = await harness(t)
  const { digest } = budget
  assert.equal((await send('check', {plan:budget})).status,400)
  assert.equal((await send(digest)).data.live,null)
  const dir = join(root, '.bench-cache','ud-study-v1','runs',digest)
  const [job] = jobs(budget)
  await mkdir(join(dir,'0'),{recursive:true})
  const grade = {...row,...job, end:'submitted',reward:1}
  for(const [name, data] of [
    ['live',{...live,digest,state:'complete',rows:[grade]}], ['protocol',{digest:protocol}], ['plan',budget],
    ['0/reasoning',{...trace,digest}],
  ]) await writeFile(join(dir,name + '.json'),JSON.stringify(data),{mode:0o600})
  assert.deepEqual((await send(digest)).data.live.rows,[grade])
  assert.equal((await send(digest + '/turns/0')).data.turns[0].private,undefined)
  await writeFile(join(dir,'live.json'),JSON.stringify({...live,digest}))
  assert.equal((await send(digest)).status,400)
  assert.deepEqual(calls,[])
})

import metal from '../benchmark/bench-ud-v1.json' with { type: 'json' }
import baseline from '../benchmark/bench-baseline-plan.json' with { type: 'json' }

const plan = await seal(defaultPlan())
const { digest } = plan
const protocol = 'b'.repeat(64),
  session = 'e'.repeat(32)
const job = jobs(plan)[0]
const tag = 'qw-pilot-' + session.slice(0, 16)
const row = {
  ...job,
  generated: 12,
  reasoning: 10,
  reward: 0,
  end: 'limit',
  tag,
  active: 5,
  wall: 7,
  turns: 1,
}
const live = {
  digest,
  session,
  protocol,
  state: 'running',
  rows: [row],
  current: null,
  holds: [],
  updated: Date.now(),
}
const trace = {
  index: 0,
  tag,
  protocol,
  digest,
  turns: [{ emitted: 12, reasoning: 10, action: 'limit', text: 'fixture', private: 'excluded' }],
}
test('the dashboard drops private fields, rejects cross-plan, inconsistent and duplicate grades', () => {
  const report = checkedReport(plan, { ...live, rows: [{ ...row, secret: 123 }] })
  assert.deepEqual(report.rows, [row])
  for (const entry of [
    { id: 'wrong' },
    { index: 2 },
    { variant: 'H37' },
    { cap: 0 },
    { generated: job.cap + 1 },
    { reasoning: 13 },
    { wall: -1 },
    { reward: NaN },
    { reward: null },
    { end: 'blocked' },
  ])
    assert.throws(() => checkedReport(plan, { ...live, rows: [{ ...row, ...entry }] }))
  for (const field of [
    { digest: protocol },
    { current: job },
    { holds: [job] },
    { state: 'complete' },
    { rows: [row, row] },
  ])
    assert.throws(() => checkedReport(plan, { ...live, ...field }))
})
test('turns require the identical attempt and correct counts and respect capture', async () => {
  const report = checkedReport(plan, live)
  assert.deepEqual(checkedTurns(plan, report, 0, trace).turns, [
    { emitted: 12, reasoning: 10, action: 'limit', text: 'fixture' },
  ])
  for (const field of [
    { tag: 'stale' },
    { protocol: digest },
    { index: 1 },
    { turns: [] },
    { turns: [{ ...trace.turns[0], emitted: 13 }] },
  ])
    assert.throws(() => checkedTurns(plan, report, 0, { ...trace, ...field }))
  const hidden = await seal({ ...defaultPlan(), capture: false })
  const hiddenReport = checkedReport(hidden, { ...live, digest: hidden.digest })
  assert.equal(
    checkedTurns(hidden, hiddenReport, 0, { ...trace, digest: hidden.digest }).turns[0].text,
    undefined,
  )
  const running = checkedReport(plan, {
    ...live,
    rows: [],
    current: { ...job, phase: 'generating', tag, generated: 4, reasoning: 4 },
  })
  assert.equal(checkedTurns(plan, running, 0, trace).turns.length, 1)
})

async function harness(t) {
  const root = await mkdtemp(join(tmpdir(), 'bench-dashboard-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const calls = []
  const handler = benchDashboard(root, {
    async inspect(_, file) {
      calls.push('inspect')
      assert.equal(JSON.parse(await readFile(file)).digest, digest)
      return { ready: true, digest, protocol, holds: [] }
    },
    async start(_, file, d, p) {
      calls.push(['start', d, p])
      return new EventEmitter()
    },
  })
  async function send(url, data, origin = 'http://localhost') {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(data ?? {}))]), {
      url: '/bench/' + url,
      method: data ? 'POST' : 'GET',
      headers: { origin, host: 'localhost', 'content-type': 'application/json' },
    })
    const result = {
      setHeader() {},
      writeHead(s) {
        this.status = s
      },
      end(s) {
        this.data = JSON.parse(s)
      },
    }
    await handler(req, result)
    return result
  }
  return { calls, send, root }
}

test('Future GPQA remains read-only. Report verified close counts and aggregate coverage only', async t => {
  const { root, send, calls } = await harness(t)
  const { digest } = future
  const dir = join(root, '.bench-cache', 'ud-study-v1', 'runs', digest)
  assert.equal((await send('check', { plan: future })).status, 400)
  assert.equal((await send(digest)).data.live, null)
  assert.deepEqual(calls, [])
  const [job] = jobs(future)
  const tokenIds = [...Array(10).fill(42), 248069, 32]
  const sequenceHash = createHash('sha256').update(JSON.stringify(tokenIds)).digest('hex')
  const grade = { ...row, ...job, end: 'submitted', naturalEnd: true, gpqaStatus: 'wrong', repeatTokens: 0 }
  const source = { ...trace, digest, turns: [{ ...trace.turns[0], action: 'submit', tokenIds, sequenceHash }] }
  const result = { tag, job, protocol, gpqaStatus: 'wrong', reward: 0, closes: 1, observation: [1,0,1,2],
    coverage: { terminal: false, history: false, fourth: true } }
  await mkdir(join(dir, '0'), { recursive: true })
  for (const [name, obj] of [
    ['live', { ...live, digest, rows: [grade] }], ['plan', future], ['protocol', { digest: protocol }],
    ['0/reasoning', source], ['0/result', result],
  ]) await writeFile(join(dir, name + '.json'), JSON.stringify(obj), { mode: 0o600 })
  const view = (await send(digest)).data.live
  assert.equal(view.rows[0].closes, 1)
  assert.deepEqual(view.coverage[job.suite], { graded: 1, comparable: 1, terminal: 0, history: 0, fourth: 1 })
  assert.doesNotMatch(JSON.stringify(view), /tokenIds|observation|sequenceHash/)
  await rm(join(dir, '0/result.json'))
  const missing = (await send(digest)).data.live
  assert.equal(missing.coverage, null)
  assert.equal(missing.rows[0].closes, 1)
})
test('only explicit same-origin approval of a preflighted digest can dispatch a job, once', async (t) => {
  const { send, calls } = await harness(t)
  assert.equal((await send('check', { plan }, 'http://foreign')).status, 400)
  assert.equal((await send('check', { plan: { ...plan, revision: 8 } })).status, 400)
  assert.equal((await send('check', { plan, padding: '0'.repeat(50000) })).status, 400)
  assert.equal((await send('start', { approve: digest })).status, 400)
  assert.deepEqual(calls, [])
  const { ticket } = (await send('check', { plan })).data
  assert.ok(ticket)
  assert.equal((await send('start', { approve: protocol, ticket })).status, 400)
  assert.deepEqual(calls, ['inspect'])
  assert.equal((await send('start', { approve: digest, ticket })).status, 200)
  assert.equal((await send('start', { approve: digest, ticket })).status, 400)
  assert.deepEqual(calls, ['inspect', ['start', digest, protocol]])
})
test('empty reports remain empty and stop requests bind to the current session', async (t) => {
  const { send, root, calls } = await harness(t)
  assert.equal((await send(digest)).data.live, null)
  const dir = join(root, '.bench-cache', 'bench-v2', digest)
  await mkdir(join(dir, '0'), { recursive: true })
  for (const [name, obj] of [
    ['live', live],
    ['plan', plan],
    ['protocol', { digest: protocol }],
    ['0/reasoning', trace],
  ])
    await writeFile(join(dir, name + '.json'), JSON.stringify(obj))
  assert.equal((await send(digest)).data.live.rows.length, 1)
  assert.equal((await send(digest + '/turns/0')).data.turns[0].text, 'fixture')
  assert.equal((await send('pause', { digest, session: 'stale' })).status, 400)
  assert.equal((await send('pause', { digest, session })).status, 200)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'stop.json'))), { digest, session })
  assert.deepEqual(calls, [])
})

test('dashboard binds each registered row to its own trial in an extended comparison', async () => {
  const p = await seal({
    ...defaultPlan(),
    ...currentRegistry,
    mode: 'comparison',
    revision: 2,
    variants: ['Original', 'H29', 'H31.4', 'H25.3-E'],
  })
  const rows = jobs(p).map((trial) => ({ ...row, ...trial }))
  const report = { ...live, digest: p.digest, state: 'complete', rows }
  assert.deepEqual(checkedReport(p, report).rows, rows)
  for (const variant of ['H29', 'H33.1', 'Original']) {
    assert.throws(() =>
      checkedReport(p, { ...report, rows: rows.map((r) => (r.index === 2 ? { ...r, variant } : r)) }),
    )
  }
})

test('turn timings are optional, measured from generation start, and separate from trace capture', async () => {
  const hidden = await seal({ ...defaultPlan(), capture: false })
  const report = checkedReport(hidden, { ...live, digest: hidden.digest })
  const read = (timing) =>
    checkedTurns(hidden, report, 0, {
      ...trace,
      digest: hidden.digest,
      turns: [{ ...trace.turns[0], ...timing }],
    }).turns[0]
  assert.deepEqual(read({ first: 0.19, seconds: 2.5 }), {
    emitted: 12,
    reasoning: 10,
    action: 'limit',
    first: 0.19,
    seconds: 2.5,
  })
  assert.equal(Object.hasOwn(read({}), 'first'), false)
  for (const timing of [
    { first: 0.3 },
    { seconds: -1 },
    { first: 4, seconds: 1 },
    { first: NaN, seconds: 10 },
  ])
    assert.throws(() => read(timing))
})

test('Model staging exposes byte counts only and a receipt cannot waive a missing shard', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ud-test-'))
  try {
    await writeFile(join(dir, metal.shards[1].file + '.part'), 'partial')
    await writeFile(join(dir, 'receipt.json'), 'private')
    assert.deepEqual(await installProgress(dir), {
      bytes: 7, total: metal.shards.reduce((n, p) => n + p.bytes, 0), staged: false,
    })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('Only a submitted answer can score on the Original check', () => {
  const graded = { ...row, ...jobs(baseline)[0], repeatTokens: 10 }
  const report = (change) => checkedReport(baseline, {
    ...live, digest: baseline.digest, rows: [{ ...graded, ...change }],
  })
  assert.equal(report({}).rows[0].repeatTokens, 10)
  assert.equal(report({ end: 'submitted', reward: 1 }).rows[0].reward, 1)
  for (const fields of [{ repeatTokens: 11 }, { reward: 1 }, { reward: 0.5 }, { end: 'turns' }])
    assert.throws(() => report(fields))
})

test('Repetition audit handles long periods without using answer tokens', () => {
  const block = Array.from({ length: 501 }, (_, i) => i)
  const ids = [999, ...block, ...block, ...block, 0, 1, 2000]
  assert.equal(longRepeat(ids, 1503), null)
  assert.deepEqual(longRepeat(ids, ids.length), { start: 1, length: 1505, period: 501 })
  assert.equal(longRepeat(Array(127).fill(1), 127), null)
  assert.deepEqual(longRepeat(Array(130).fill(1), 128), { start: 0, length: 128, period: 1 })
})

test('Round selection is private, revision-bound and editable until Long freezes. Saving never starts a job', async t => {
  const { root, send, calls } = await harness(t)
  const base = join(root,'.bench-cache','ud-study-v1')
  const view = (await send('round')).data
  assert.equal(view.valid,false)
  assert.equal(view.short,null)
  assert.equal(view.long,null)
  assert.equal(view.nomination,null)
  assert.equal((await send('round-review',{previous:null,next:{evidence:'e'.repeat(64),candidates:['H1']}})).status,400)
  assert.deepEqual(view.winners,[])
  const next = { ...emptyDraft, include:['H16.2'] }
  const action = { previous: emptyDraft, next }
  const parent = join(base,'runs',campaign.digest)
  await mkdir(parent,{recursive:true})
  await writeFile(join(parent,'plan.json'),JSON.stringify(campaign))
  assert.equal((await send('round',action,'http://other')).status,400)
  for (const change of [{start:true},{next:{...next, include:['P111']}},{next:{...next,include:['H3','H3']}}])
    assert.equal((await send('round',{...action,...change})).status,400)
  assert.deepEqual((await send('round',action)).data.draft,next)
  assert.equal((await send('round',action)).status,400)
  await writeFile(join(base,'round-long-v1.json'),'{}',{mode:0o600})
  assert.equal((await send('round',{previous:next,next:emptyDraft})).status,400)
  assert.equal((await send('check',{plan:shortPlan})).status,400)
  assert.deepEqual(calls,[])
})

test('P106 diagnostic reveals only matched totals and cannot substitute for a generated grade', async t => {
  const {root,send} = await harness(t)
  const {digest} = shortPlan
  const path = join(root,'.bench-cache','ud-study-v1','runs',digest)
  const [job] = jobs(shortPlan)
  const grade = {...row,...job, gpqaStatus:'wrong',naturalEnd:true,end:'submitted',repeatTokens:0}
  const probe = {correct:true,inputs:20,seconds:0.1,slots:'private'}
  const result = {job,tag,protocol,gpqaStatus:'wrong',diagnosticWall:5,
    diagnostic:{eligible:true,baseCorrect:false,fourth:probe,terminal:{...probe,correct:false}}}
  const save = (file,data) => writeFile(join(path,file+'.json'),JSON.stringify(data),{mode:0o600})
  await mkdir(join(path,'0'),{recursive:true})
  await save('plan',shortPlan)
  await save('protocol',{digest:protocol})
  await save('live',{...live,digest,rows:[grade]})
  await save('0/result',result)
  const {data} = await send('round')
  assert.equal(data.short.done,1)
  assert.equal(data.baseline.ok,0)
  assert.equal(data.short.diagnostic.fourth.fixed,1)
  assert.equal(data.short.diagnostic.terminal.correct,0)
  assert.ok(!JSON.stringify(data).includes('private'))
  await save('0/result',{...result,tag:'other'})
  assert.equal((await send('round')).data.short.diagnostic,null)
})

test('Overview distinguishes an absent study from an unreadable one without blocking GPQA', async t => {
  const { root, send, calls } = await harness(t)
  assert.equal((await send('overview')).data.clock,null)
  await mkdir(join(root,'.bench-cache',family.id,'r1'),{recursive:true,mode:0o700})
  const { status, data } = await send('overview')
  assert.equal(status,200)
  assert.deepEqual(data.clock,{state:'unavailable'})
  assert.deepEqual(data.groups,[])
  assert.deepEqual(calls,[])
})

test('Saved stage revisions are local, exclusive and independent of a release', async t => {
  const { root, send, calls } = await harness(t)
  const board = (await send('overview')).data
  assert.deepEqual(board.groups,[])
  assert.equal(board.previous,null)
  assert.equal(board.valid,false)
  const input = {stage:'short',picked:['P119','H39'],evidence:board.revisionKey}
  assert.equal((await send('groups',input)).status,400)
  const fixture = {...board,valid:true,winners:['P119']}
  await assert.rejects(publishGroup(root,{...input,evidence:'0'.repeat(64)},fixture))
  await assert.rejects(publishGroup(root,{...input,picked:['P106']},fixture))
  const short = await publishGroup(root,input,fixture)
  await assert.rejects(publishGroup(root,input,fixture))
  assert.equal(short.revision,2)
  assert.deepEqual(short.variants,['Original','P119','H37','H39','H37-M'])
  assert.deepEqual(short.qualified,[])
  const next = await roundView(root)
  assert.equal(next.groups[0].plan.digest,short.digest)
  assert.ok(!next.groups[0].report)
  assert.notEqual(next.revisionKey,board.revisionKey)
  assert.equal((await send('groups/check',{digest:short.digest,deadline:2000000000})).status,400)
  assert.equal((await send('check',{plan:short})).status,400)
  await assert.rejects(publishGroup(root,input,{...next,valid:true}))
  const long = await publishGroup(root,{...input,stage:'long',evidence:next.revisionKey},
    {...next,valid:true,winners:['P119']})
  assert.deepEqual(long.qualified,['P119'])
  const last = await roundView(root)
  const official = await publishGroup(root,{...input,stage:'official',evidence:last.revisionKey},{...last,valid:true})
  const base = {...await roundView(root),valid:true}
  assert.throws(() => groupRelease(base,official.digest))
  assert.throws(() => groupRelease(base,long.digest))
  assert.equal(groupRelease(base,short.digest).jobs,55)
  assert.equal(groupRelease({...base,short:{state:'complete'}},long.digest).jobs,100)
  assert.throws(() => groupRelease({...base,long:{state:'running'}},short.digest))
  const slot = base.groups.find(item => item.plan.digest === short.digest)
  slot.report = {state:'complete'}
  assert.throws(() => groupRelease(base,short.digest))
  slot.report = {state:'paused',session:'session'}
  assert.equal(groupRelease(base,short.digest).session,'session')
  assert.deepEqual(calls,[])
})

test('Day Zero rejects stale Long authorization and preserves placement on edits', async t => {
  const { dayZeroPlans, currentEvidence } = await import('../src/home/stagePlan.js')
  const root = await mkdtemp(join(tmpdir(),'qw-day-zero-'))
  t.after(() => rm(root,{recursive:true,force:true}))
  const dir = join(root,'.bench-cache','ud-study-v1','groups-v1')
  await mkdir(dir,{recursive:true,mode:0o700})
  const [short,long] = dayZeroPlans()
  await writeFile(join(dir,'long-2.json'),JSON.stringify(long),{mode:0o600})
  await assert.rejects(roundView(root))
  await writeFile(join(dir,'short-2.json'),JSON.stringify(short),{mode:0o600})
  const board = {...await roundView(root),valid:true,short:{state:'complete'}}
  assert.equal(groupRelease(board,short.digest).jobs,165)
  assert.throws(() => groupRelease(board,long.digest,{future:true}))
  board.groups.find(g => g.plan.digest === short.digest).report = {digest:short.digest,state:'complete',done:165}
  assert.equal(groupRelease(board,long.digest).jobs,300)
  const next = await publishGroup(root,{stage:'short',picked:['P119'],evidence:board.revisionKey},board)
  assert.equal(next.execution.gpuLayers,37)
  assert.deepEqual(next.variants,['Original','P119','H16.3'])
  const revised = currentEvidence({...await roundView(root),valid:true})
  const edited = await publishGroup(root,{stage:'long',picked:['P119'],evidence:revised.revisionKey},revised)
  assert.deepEqual(edited.requiresShort,{revision:3,digest:next.digest})
  assert.deepEqual(edited.qualified,[])
})

test('confirmation accepts no launch parameters, cross-origin changes or unprepared rosters', async t => {
  const {send, calls} = await harness(t)
  const request = {expected:'1'.repeat(64), picked:['H29']}
  for (const payload of [request, {...request, approve:true}, {...request, picked:['P119']}, {...request, picked:[]}]){
    assert.equal((await send('confirmation', payload)).status, 400)
  }
  assert.equal((await send('confirmation', request, 'https://other.invalid')).status, 400)
  assert.deepEqual(calls, [])
})
