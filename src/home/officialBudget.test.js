import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jobs, seal, taskDraft, validate } from './contracts.js'
import { budgetReadings, projectBudget, turnSummary } from './officialBudget.js'
import { resultSummary } from './runReport.js'
import budget from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }

const parent = await seal(taskDraft())
const [a,b,c] = jobs(parent)
const trial = (job, wall) => ({...job, wall, generated:job.cap, active:3700, turns:10,
  reasoning:job.cap-4, end:'limit', reward:0})
const report = {digest:parent.digest, rows:[trial(a,4200), trial(b,7400)], state:'paused', current:c}

test('A separate single-task budget trial doubles only cumulative output, with no transfer', async () => {
  assert.deepEqual(await validate(budget), budget)
  assert.equal(budget.source, parent.digest)
  assert.deepEqual(jobs(budget), [{...a,cap:131072}])
  for (const k of ['context','turnCap','variants','capture','closeRows','policy','registry'])
    assert.deepEqual(budget[k], parent[k])
  for (const patch of [{turnCap:16384}, {source:'0'.repeat(64)}, {variants:['Original','H37']},
    {lanes:parent.lanes}, {digest:parent.digest}])
    await assert.rejects(validate({...budget,...patch}))
  const info = await resultSummary(budget,{digest:budget.digest,protocol:'a'.repeat(64),state:'complete',
    rows:[trial(jobs(budget)[0],8500)],updated:1600000000000})
  assert.equal(info.pilotPlanDigest,parent.digest)
  assert.equal(info.gpuLayers,31)
  assert.equal(info.autoTransfer,false)
  assert.deepEqual(info.coverage,{graded:1,planned:1,complete:true})
})

test('Budget estimates use end-to-end rate and each task deadline, never the active model rate', () => {
  const [terminal, deepswe, pending] = budgetReadings(parent, report)
  assert.equal(terminal.rate,65536/4200)
  assert.equal(deepswe.rate,65536/7400)
  assert.equal(projectBudget(terminal,65536).score,0)
  assert.deepEqual(projectBudget(terminal,131072),{state:'estimate',seconds:8400,required:4.3})
  assert.deepEqual(projectBudget(deepswe,131072),{state:'over',seconds:14800,required:10.1})
  assert.equal(projectBudget(deepswe,262144).required,20.2)
  assert.equal(pending.rate,null)
  assert.equal(projectBudget(pending,131072).seconds,null)
  assert.deepEqual(budgetReadings(parent, report, 'deepswe'),[deepswe])
})

test('No forecast from a shorter submission, a duplicate, a paused trial or a different release', () => {
  const row=report.rows[0]
  for(const feed of [null,{...report,state:'stale'}, {...report,digest:budget.digest},
    {...report,rows:[row,row]},{...report,rows:[{...row,generated:123}]},
    {...report,rows:[{...row,end:'submitted'}]},{...report,rows:[{...row,wall:0}]}]){
    const [reading]=budgetReadings(parent,feed)
    assert.equal(projectBudget(reading,131072).state,'unknown')
  }
})

test('Replace a forecast only with a matched observation. Do not extrapolate a successful submission', () => {
  const [original, other] = budgetReadings(parent,report)
  const [next] = budgetReadings(budget,{digest:budget.digest,
    rows:[{...trial(jobs(budget)[0],6500),generated:85000,end:'submitted',reward:1}]})
  assert.equal(projectBudget(original,131072,next).score,1)
  assert.equal(projectBudget(original,131072,next).generated,85000)
  assert.equal(projectBudget(original,65536,next).seconds,4200)
  assert.equal(projectBudget(original,262144,next).state,'unknown')
  assert.equal(projectBudget(other,131072,next).state,'over')
})

test('The last partial allowance is distinct from exhausting the full turn limit', () => {
  const turns = [{action:'limit',emitted:8192,omitted:0},{action:'run',emitted:200,omitted:1},
    {action:'limit',emitted:7992,omitted:2}]
  assert.deepEqual(turnSummary(turns,8192),{turns:3,capped:1,actions:1,omitted:2})
  assert.equal(turnSummary([],8192),null)
  assert.equal(turnSummary([{action:'submit'}],8192).omitted,null)
})
