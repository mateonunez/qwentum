import test from 'node:test'
import assert from 'node:assert/strict'
import { digest } from '../src/home/campaign.js'
import { readTrace } from '../src/home/benchTrace.js'
import { runMatrix, runStandings } from '../src/home/runResults.js'
import { scheduleSummary } from '../src/home/runReport.js'
import { checkedTurns } from './benchDashboard.js'
import { pilotReader } from './pilotReport.js'

async function fixture() {
  const arms = ['Original','Deadline']
  const groups = [{id:'hidden-one',seed:54321}, {id:'hidden-two',seed:65432}]
  const panels = {}, expected = []
  for (const [lane, cap] of [['short',1024],['long',4096]]) {
    panels[lane] = {clocks:{Deadline:cap-32}}
    for (const group of groups) {
      for (const variant of group === groups[0] ? arms : arms.toReversed()) {
        expected.push({index:expected.length, suite:'redux-'+lane, ...group, phase:'pilot', cap, variant,
          clock:panels[lane].clocks[variant] ?? -1})
      }
    }
  }
  const packet = {groups, trials:expected.length, jobs:await digest(expected)}
  const pilotSeal = await digest(packet)
  const live = {completed:3, chain:'', updated:Date.now()}
  const files = {}
  for (let index=0; index<=live.completed; index++) {
    const tag = 'qw-clock-' + String(index).padStart(16,'0')
    const turn = {text:'partial',emitted:128,reasoning:128,action:'generating'}
    const trace = {tag,index,digest:pilotSeal,protocol:pilotSeal,turns:[turn]}
    files[index] = {'reasoning.json':trace}
    if (index === live.completed) {
      live.current = {index,tag}
      break
    }
    Object.assign(turn,{text:'finished', action:'invalid', emitted:2, reasoning:1, tokenIds:[1,2],
      sequenceHash:await digest([1,2])})
    const row = {tag,protocol:pilotSeal,job:expected[index],gpqaStatus:'invalid',end:'invalid',reward:0,
      turns:1, reasoning:1, generated:2, inputs:20, repeatTokens:0, active:1, wall:2, toolSeconds:0,
      verifySeconds:0.1, turnsHash:await digest(trace.turns)}
    row.seal = await digest(row)
    files[index]['result.json'] = row
    live.chain = await digest([live.chain,row.seal])
  }
  const source = {parent:{design:{arms},panels},packet,pilotSeal,live,state:'running',
    read:async (i,file) => JSON.stringify(files[i][file])}
  const read = pilotReader(checkedTurns, (_, consume) => consume(source))
  return {read,files,pilotSeal,live,packet}
}

test('Redux pilot follows the active block and ranks only matched questions within budget', async () => {
  const {read,pilotSeal} = await fixture()
  const data = await read()
  const {feed,jobs} = data
  assert.deepEqual(jobs.map(j=>j.variant), ['Original','Deadline','Deadline','Original',
    'Original','Deadline','Deadline','Original'])
  assert.equal(feed.current.generated,128)
  assert.equal(feed.trace.turns[0].text,'partial')
  const trace = (row,dataPacket) => readTrace({...data,row,trace:{data:dataPacket}}).state
  assert.equal(trace(feed.current,feed.trace),'ready')
  assert.doesNotMatch(JSON.stringify(data),/hidden-|seed|tokenIds|finished/)
  const past = await read(null,pilotSeal,0)
  assert.equal(past.turns[0].text,'finished')
  assert.equal(past.turns[0].tokenIds,undefined)
  assert.equal(trace(feed.rows[0],past),'ready')
  assert.equal(trace(feed.current,past),'syncing')
  assert.deepEqual(readTrace({...data,row:feed.current,trace:{data:past}}).items,[])
  const short = runStandings(runMatrix(data),false)
  assert.equal(short.shared,1)
  assert.deepEqual(short.rows.map(r=>r.invalid),[1,1])
  assert.equal(runStandings(runMatrix({...data,selected:jobs[4]}),false).shared,0)
})

test('Live blocks advance without changing saved answers or graded performance', async () => {
  const {read,files,pilotSeal} = await fixture()
  const saved = await read(null,pilotSeal,0)
  const first = await read()
  Object.assign(files[3]['reasoning.json'].turns[0],{emitted:256,reasoning:256,text:'next block'})
  const {feed,jobs} = await read()
  assert.equal(first.feed.current.generated,128)
  assert.equal(feed.current.generated,256)
  assert.equal(feed.trace.turns[0].text,'next block')
  assert.deepEqual(await read(null,pilotSeal,0),saved)
  const short = scheduleSummary(jobs.slice(0,4),feed)
  assert.equal(short.done,3)
  assert.equal(short.work,6)
  assert.equal(short.model,3)
  assert.equal(short.wall,6)
  assert.equal(scheduleSummary(jobs.slice(4),feed).rate,null)
})

test('Redux pilot rejects another protocol, ungraded history and mismatched receipts', async () => {
  const {read,files,pilotSeal,live,packet} = await fixture()
  await read()
  await assert.rejects(read(null,'b'.repeat(64),0))
  await assert.rejects(read(null,pilotSeal,3))
  files[0]['reasoning.json'].turns[0].text = 'changed'
  await assert.rejects(read(null,pilotSeal,0))
  files[3]['reasoning.json'].tag = files[0]['reasoning.json'].tag
  await assert.rejects(read())
  live.current = null
  files[1]['result.json'].generated++
  await assert.rejects(read())
  files[1]['result.json'].generated--
  const chain = live.chain
  live.chain = ''
  await assert.rejects(read())
  live.chain = chain
  packet.groups.reverse()
  await assert.rejects(read())
})

test('Pilot v2 keeps the new thresholds and rotation separate from v1', async () => {
  const {default:spec} = await import('../benchmark/redux-pilot-v2.json', {with:{type:'json'}})
  const {pilotLayout} = await import('./pilotReport.js')
  const groups = Array.from({length:32},(_,i)=>({id:'private'+i,seed:123+i}))
  const panels = Object.fromEntries(Object.entries(spec.clocks).map(([k,clocks])=>[k,{clocks}]))
  const expected = []
  for (const [lane,cap] of [['short',1024],['long',4096]]) {
    for (const group of groups) {
      const first = expected.length/6
      for (let n=0;n<6;n++) {
        const variant=spec.arms[(first+n)%6]
        expected.push({...group,index:expected.length,suite:'redux-'+lane,phase:'pilot',cap,variant,
          clock:spec.clocks[lane][variant] ?? -1})
      }
    }
  }
  const packet = {spec,groups,trials:384,jobs:await digest(expected)}
  const parent = {design:{arms:spec.arms},panels}
  const {plan,jobs} = pilotLayout(parent,packet,'v2')
  assert.equal(plan.pilotRevision,2)
  assert.deepEqual(plan.clocks,[336,352])
  assert.equal(jobs.length,384)
  assert.equal(jobs.at(-1).id,'Q32')
  assert.equal(jobs.some(j=>j.variant==='H3'),false)
  assert.throws(()=>pilotLayout({...parent,panels:{...panels,long:{clocks:{Deadline:4064,FixedClock:896}}}},packet,'v2'))
})
