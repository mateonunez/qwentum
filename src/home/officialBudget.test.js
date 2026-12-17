import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jobs, seal, taskDraft, validate } from './contracts.js'
import { budgetReadings, projectBudget, turnSummary, calibrationReview, clockFinding } from './officialBudget.js'
import calibration from './officialCalibration.json' with { type: 'json' }
import snapshot from '../../docs/results/2026-12-17.json' with { type: 'json' }
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import transfer from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import nights from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import { resultSummary } from './runReport.js'
import budget from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }

const parent = await seal(taskDraft())
const [a,b,c] = jobs(parent)
const trial = (job, wall) => ({...job, wall, generated:job.cap, active:3700, turns:10,
  reasoning:job.cap-4, end:'limit', reward:0})
const report = {digest:parent.digest, rows:[trial(a,4200), trial(b,7400)], state:'paused', current:c}

test('The dated Original pilot cannot replace a matched 128K control or fill a missing grade', () => {
  const rows = calibrationReview()
  assert.equal(calibration.source, target.digest)
  assert.equal(snapshot.pilot.profile, target.id)
  assert.deepEqual(rows.map(r => [r.id, snapshot.pilot.tasks[r.suite].grade]), [
    ['coq-block-bound', 0], ['fastapi-implicit-head-options', null], ['retrying', null],
  ])
  assert.ok(rows.every(r => r.next === 'pair' && r.seconds === null))
  assert.deepEqual(rows,calibrationReview([]))
})

test('Only distinct screen and replication IDs outside the entire historical pilot await review', () => {
  assert.equal(nights.pilot, transfer.pilot)
  assert.equal(nights.autoStart, false)
  assert.equal(nights.status, 'review-only')
  assert.deepEqual(calibrationReview().map(r => [r.suite, r.screen, r.replication, r.withheld]), [
    ['terminal',0,0,0], ['deepswe',6,22,28], ['nl2repo',6,92,98],
  ])
  for (const {suite,ids} of target.lanes) {
    const previous = pilot.suites[suite].ids
    assert.ok(transfer.reserve[suite].every(id => previous.includes(id)))
    assert.ok(ids.every(id => previous.includes(id)))
    const pending = nights.schedule.filter(block => block.suite === suite &&
      ['screen','replication'].includes(block.stage)).flatMap(block => block.tasks)
    assert.equal(new Set(pending).size, pending.length)
    assert.ok(pending.every(id => !previous.includes(id) && !transfer.held.includes(id)))
  }
})

test('Only matched graded Original profiles can open a per-task progress review for 256K', () => {
  const [control, longer] = calibration.profiles.map(p => ({
    ...snapshot.pilot, profile:p.id, digest:p.digest, inputLimit:calibration.inputLimit, turnCap:p.turnCap,
    tasks:{ terminal:{...snapshot.pilot.tasks.terminal, wallSeconds:14000} },
  }))
  const [coq, other] = calibrationReview([control, longer])
  assert.equal(coq.next,'progress')
  assert.equal(coq.seconds,28000)
  assert.equal(other.next,'pair')
  assert.equal(calibrationReview([control,control,longer])[0].next,'pair')
  for (const patch of [{digest:control.digest},{inputLimit:122880},{turnCap:8192},{variants:['H16.3']},
    {context:262144},{metalLayers:37}])
    assert.equal(calibrationReview([control,{...longer,...patch}])[0].next,'pair')
  const review = patch => calibrationReview([control, {...longer,
    tasks:{ terminal:{...longer.tasks.terminal,...patch} }}])[0].next
  for (const patch of [{id:'other'},{outputCap:262144},{grade:null},{end:'paused'},
    {grade:.5},{grade:1,generated:0},{grade:1,end:'failed'}])
    assert.equal(review(patch),'pair')
  for (const end of ['timeout','prefill','invalid','turns'])
    assert.equal(review({grade:1,end}),'stop')
  assert.equal(calibrationReview([{...control,tasks:{terminal:{...control.tasks.terminal,grade:1}}}])[0].next,'pair')
  assert.equal(review({grade:1}),'keep')
  assert.equal(review({end:'timeout'}),'stop')
  assert.equal(review({generated:90000}),'stop')
  assert.equal(review({wallSeconds:15250}),'time')
  assert.equal(review({wallSeconds:null}),'time')
  const coding = [control,longer].map(record => {
    const task = {...record.tasks.terminal, grade:.5, wallSeconds:5000}
    return {...record,tasks:{deepswe:{...task,id:'fastapi-implicit-head-options'}, nl2repo:{...task,id:'retrying'}}}
  })
  assert.deepEqual(calibrationReview(coding).map(r => r.next), ['pair','pair','progress'])
})

test('A complete clock claim remains multiple-choice only and controls do not inherit findings', () => {
  const id = 'H29', seal = 'c'.repeat(64)
  const item = {id, source:id, reason:'gpqaOnly', openEnded:false}
  const report = {seal, id:'redux-clock-v2', results:[item]}
  const clock = {state:'complete', seal, total:4000, completed:4000, picked:[id], report}
  assert.equal(clockFinding(clock,id),'gpqaOnly')
  assert.equal(clockFinding(clock,'H16.3'),null)
  for(const patch of [{state:'prepared'},{completed:3999},{picked:[]},{seal:'d'.repeat(64)},
    {total:null,completed:null},{report:null},{report:{...report,results:[item,item]}},
    {report:{...report,results:[{...item,source:'H16.3'}]}},
    {report:{...report,results:[{...item,openEnded:true,reason:'passed'}]}}])
    assert.equal(clockFinding({...clock,...patch},id),null)
})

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
