import { test } from 'node:test'
import assert from 'node:assert/strict'
import plan from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import parent from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { jobs, seal, validate } from './contracts.js'
import { supplementJobs, divergencePairs } from './divergence.js'
import { resultSummary } from './runReport.js'

const controls = jobs(parent).filter(j => j.suite === 'gpqa-short' && j.variant === 'Original')
const grade = (job,gpqaStatus) => ({...job, gpqaStatus, reward:Number(gpqaStatus === 'correct'),
  end:({correct:'submitted',wrong:'submitted',invalid:'invalid',unfinished:'limit'})[gpqaStatus],
  generated:1024,reasoning:1023,active:47,wall:53})
const source = {digest:parent.digest, session:'one', rows:['wrong','invalid','unfinished','correct'].map((s,i) =>
  grade(controls[i],s))}
const feed = {digest:plan.digest,parentSession:'one',protocol:'d'.repeat(64),state:'running',updated:1,
  rows:['correct','correct','correct','invalid','wrong'].map((s,i) => grade(supplementJobs[i],s))}

test('P119 is a sealed Short-only protocol outside the primary roster', async () => {
  assert.deepEqual(await validate(plan),plan)
  assert.equal(jobs(parent).length,217)
  assert.equal(supplementJobs.length,11)
  assert.deepEqual(supplementJobs,controls.map((job,index) => ({...job,index,variant:'P119'})))
  for (const key of ['variants','afterShort','sourceReceipt','closeRows','seed','autoTransfer','coupling','commit']) {
    const {digest,...draft} = plan
    await assert.rejects(seal({...draft,[key]:null}))
  }
})

test('matched costs and transitions require the parent session and unique matching Short jobs', () => {
  const pair = divergencePairs(feed,source)
  assert.deepEqual([pair.candidate.count,pair.original.solved,pair.candidate.solved],[4,1,3])
  assert.deepEqual([pair.fixed,pair.recoveredInvalid,pair.recoveredLimit,pair.lost],[1,1,1,1])
  assert.equal(pair.candidate.active,4*47)
  assert.equal(divergencePairs({...feed,rows:[...feed.rows,feed.rows[0]]},source).candidate.count,3)
  assert.equal(divergencePairs(feed,{...source,session:'other'}),null)
  assert.equal(divergencePairs({...feed,digest:source.digest},source),null)
  assert.equal(divergencePairs({...feed,rows:[]},source),null)
  assert.equal(divergencePairs(null,source),null)
})

test('P119 exports both route identities and leaves unverified routing unknown', async () => {
  const row = {...feed.rows[0],route:'H16.3',decisionIndex:10,observation:[1,2],tokenIds:[1,2]}
  const report = await resultSummary(plan,{...feed,rows:[row,feed.rows[1]]})
  assert.equal(report.proposal,'P119.v1')
  assert.equal(report.autoTransfer,false)
  assert.deepEqual(report.closeRows,plan.closeRows)
  assert.equal(report.contextWindow,6144)
  assert.equal(report.trials[0].grade.route,'H16.3')
  assert.equal(report.trials[1].grade.route,null)
  assert.equal(report.trials[2].grade,null)
  assert.doesNotMatch(JSON.stringify(report),/observation|tokenIds|parentSession/)
})

import longPlan from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import { linkedPanels, linkedPanel } from './divergence.js'
import { runMatrix, runStandings, questionNeighbors } from './runResults.js'
import { taskReferences } from './pairedScores.js'
import { overviewReport } from './benchSections.js'
import { routingReview } from './screenReview.js'

const full = jobs(parent)
const sourceShort = {...source, state:'paused', protocol:'a'.repeat(64), shortGrades:'1'.repeat(64),
  rows:full.slice(0,77).map(j=>grade(j,j.id === 'E27' ? 'correct' : 'wrong'))}
const bound = {...feed, session:'two', state:'complete', parentGrades:sourceShort.shortGrades,
  rows:supplementJobs.map(j=>({...grade(j,j.index < 2 ? 'correct' : 'wrong'), route:'Original', decisionIndex:0}))}

test('Unified ranking preserves eight complete Short rows, original indices and reader navigation', () => {
  const snapshot = JSON.stringify([parent,sourceShort,plan,bound])
  const supplements = linkedPanels(sourceShort,bound,bound)
  assert.equal(supplements.length,1)
  const props = {plan:parent, jobs:full, feed:sourceShort, supplements}
  const matrix = runMatrix({...props, selected:supplementJobs[0]})
  const {rows,shared} = runStandings(matrix,false)
  assert.equal(matrix.cells.length,88)
  assert.equal(shared,11)
  assert.equal(rows.length,8)
  assert.deepEqual([rows[0].group.variant,rows[0].gains,rows[0].losses],['P119',1,0])
  assert.equal(matrix.current.row,bound.rows[0])
  assert.equal(taskReferences(matrix)[0].ref.row,sourceShort.rows[0])
  assert.deepEqual(questionNeighbors(matrix).next,supplementJobs[1])
  assert.equal(runMatrix({...props,selected:full[0]}).current.row,sourceShort.rows[0])
  assert.equal(runMatrix({...props,selected:full[77]}).groups.length,7)
  const seen = overviewReport(parent,{feed:sourceShort,loaded:true},true,supplements)
  assert.deepEqual([seen.done,seen.total,seen.panels[0].done,seen.panels[1].total],[88,228,88,140])
  assert.equal(routingReview(supplements[0]).fixed,1)
  assert.equal(routingReview(supplements[0]).repeated,null)
  assert.equal(JSON.stringify([parent,sourceShort,plan,bound]),snapshot)
})

test('Unmatched, ambiguous, stale and incomplete records never enter the ranking', () => {
  const [first, ...others] = bound.rows
  const swap = change => ({rows:[{...first,...change},...others]})
  for (const change of [{state:'running'}, {state:'stale'}, {current:first}, {holds:[first]},
    {rows:others}, {rows:[...others,others[0]]}, {parentSession:null}, {parentGrades:'9'.repeat(64)},
    {session:sourceShort.session}, {digest:parent.digest}, {protocol:null},
    swap({route:undefined}),swap({route:'H29'}),swap({decisionIndex:first.generated}),swap({reward:0}),
    swap({id:'other'}),swap({cap:4096}),swap({suite:'gpqa-long'}),swap({gpqaStatus:'wrong'})]) {
    assert.equal(linkedPanel(sourceShort,{...bound,...change}),null)
  }
  for(const change of [{state:'stale'},{digest:plan.digest},{shortGrades:null},{rows:sourceShort.rows.slice(1)},
    {rows:sourceShort.rows.concat(sourceShort.rows[0])},{holds:[sourceShort.rows[0]]}])
    assert.equal(linkedPanel({...sourceShort,...change},bound),null)
  assert.ok(linkedPanel({...sourceShort,session:'rotated'},bound))
  assert.equal(linkedPanel({...sourceShort,session:'rotated', shortGrades:undefined},
    {...bound,parentGrades:undefined}),null)
})

test('Long uses a different sealed digest, full Long native rows and its own trace indices', async () => {
  assert.deepEqual(await validate(longPlan),longPlan)
  assert.equal(jobs(longPlan).length,20)
  assert.equal(longPlan.requiresShort,plan.digest)
  assert.equal(longPlan.autoStart,false)
  for(const key of ['turnCap','afterLong','requiresShort','commit','autoStart','autoTransfer']) {
    const {digest,...draft} = longPlan
    await assert.rejects(seal({...draft,[key]:null}))
  }
  const both = {...sourceShort,session:'long-parent',state:'complete',longGrades:'3'.repeat(64),
    rows:[...sourceShort.rows,...full.slice(77).map(j=>grade(j,'wrong'))]}
  const more = {...bound,digest:longPlan.digest,parentSession:both.session,parentGrades:both.longGrades,session:'more',
    rows:jobs(longPlan).map(j=>({...grade(j,'correct'),route:'H16.3',decisionIndex:36}))}
  const supplements = linkedPanels(both,bound,more)
  assert.equal(supplements.length,2)
  assert.equal(linkedPanel(sourceShort,more),null)
  const long = runMatrix({plan:parent,feed:both,jobs:full,supplements,selected:jobs(longPlan)[0]})
  assert.equal(long.cells.length,160)
  assert.equal(long.current.row,more.rows[0])
  assert.equal(long.supplement.plan.digest,longPlan.digest)
  assert.equal(runStandings(long,false).shared,20)
  const report = await resultSummary(longPlan,more)
  assert.equal(report.afterLong,parent.digest)
  assert.equal(report.trials[0].grade.route,'H16.3')
  assert.equal(overviewReport(parent,{feed:both,loaded:true},true,supplements).done,248)
})
