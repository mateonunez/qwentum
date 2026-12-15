import test from 'node:test'
import assert from 'node:assert/strict'
import { archivedWorkspace, routeFor } from '../routes.js'
import { choices, currentPanel, emptyDraft, longDraft, selectionBoard, shortPlan } from './cohort.js'
import { jobs, seal, validate } from './contracts.js'
import { decisionBoard } from './decisionBoard.js'
import { resultSummary } from './runReport.js'
import { additions, admitted, addLink, currentEvidence, currentGroup, eligible, members,
  newPicks, overviewBoard, requiredParent, rosterBreakdown, rosterGroups, stageDraft, stagePaths, stageRoster, stageRows } from './stagePlan.js'

const evidence = 'a'.repeat(64)
const picked = ['P119','H16.1','H39']
const draft = stage => stageDraft(stage,2,picked,stage === 'short' ? [] : ['P119'],evidence)

test('Only reviewed catalogue revisions seed a roster. Links contain IDs, never instructions', () => {
  const ideas = decisionBoard((_,en) => en)
  const proposal = id => ideas.find(item => item.id === id)
  assert.deepEqual(admitted(proposal('P119')), ['P119'])
  assert.deepEqual(admitted(proposal('P112')), ['H39.1','H39'])
  for (const other of [proposal('P106'),{...proposal('P119'),revision:'P119.v2'},
    {...proposal('P112'),origin:'agent'}, {...proposal('P119'),state:'reject'}]) assert.deepEqual(admitted(other),[])
  for (const id of ['P028','P086']) assert.equal(proposal(id).state,'reject')
  assert.match(proposal('P085').next,/replay/i)
  for (const path of ['P119,P119','H37-M','H29,unknown','P106','H29,,H39','Original']) assert.deepEqual(additions(path),[])
  for (const [stage,slug] of Object.entries(stagePaths)) {
    const link = addLink(stage,picked,'it')
    assert.equal(routeFor(link),'home/' + slug + '/add/P119,H16.1,H39/it')
    for (const part of ['r1','r9999','plan','questions','ranking','analysis','r1/analysis','r2/questions','r2/plan','r3/ranking']) {
      const url = 'home/' + slug + '/' + part
      assert.equal(routeFor('#' + url + '/en'), url + '/en')
      assert.equal(archivedWorkspace(url),false)
    }
  }
  for (const slug of ['ud-future-short','ud-all','ud-study','ud-tasks-128','decisions/gpqa'])
    assert.equal(archivedWorkspace('home/' + slug),true)
})

test('Python and Home agree on GPQA rotation, control dependencies and the receipt identity',async () => {
  const hashes = { short:'678dae7c3a848624c115ca3237578a2483dca80745f47a616b9c26db6ea70383',
    long:'a2e84f778438b71847e2d62bd30ec1ca2193d5a1fd28879d7938bdbbbe673c3c' }
  for (const [stage,hash] of Object.entries(hashes)) {
    const plan = await validate(await seal(draft(stage)))
    assert.equal(plan.digest,hash)
    assert.equal(plan.autoStart || plan.autoTransfer,false)
    assert.deepEqual(plan.variants,['Original','P119','H16.1','H37','H39','H37-M'])
    assert.ok(requiredParent('H37',plan.variants))
    assert.ok(!requiredParent('H29',plan.variants))
    assert.equal(jobs(plan).length,stage === 'short' ? 66 : 120)
    assert.ok(jobs(plan).every(job => job.cap === (stage === 'short' ? 1024 : 4096)))
    for (const update of [{autoStart:true},{autoTransfer:true},{variants:picked},{closeRows:{}},{turnCap:1},
      {stage:'official'},{evidence:'free'},{source:evidence},{revision:1}]) {
      await assert.rejects(seal({...draft(stage),...update}))
    }
  }
  for (const invalid of [['P106'], ['foo'], ['H1','H1'], ['H39','H1'], ['H37-M'], ['Original']])
    assert.throws(() => stageRoster('short',invalid))
  assert.throws(() => stageDraft('short',2,picked,['P119'],evidence))
  assert.throws(() => stageDraft('long',2,picked,['H1'],evidence))
  assert.deepEqual(members(['Original',...choices,'H29-M']),choices)
  const official = await seal(draft('official'))
  assert.deepEqual(official.variants,['Original',...picked])
  assert.equal(official.planningOnly,true)
  assert.ok(jobs(official).every(j => j.cap === 131072))
  assert.equal(jobs(official).length,12)
  await assert.rejects(seal({...draft('official'),planningOnly:false}))
})

test('A group export identifies the actual routing rows and omits the private trace',async () => {
  const plan = await seal(draft('short'))
  const rows = jobs(plan).slice(0,2).map(job => ({...job,generated:12,reasoning:9,route:'H16.3',
    decisionIndex:3, gpqaStatus:'correct', text:'private', reward:1, end:'submitted'}))
  const file = await resultSummary(plan,{digest:plan.digest,protocol:'b'.repeat(64),state:'running',rows,updated:12345})
  assert.equal(file.closeRows['H16.3'],stageRows['H16.3'])
  assert.equal(file.trials[1].grade.route,'H16.3')
  assert.equal(file.trials[1].grade.decisionIndex,3)
  assert.equal(file.trials[2].grade,null)
  assert.equal(file.stageRevision,2)
  assert.ok(!JSON.stringify(file).includes('private'))
})

test('The latest complete paired result is ingested once. No other arm inherits a grade', () => {
  const board = selectionBoard({})
  const win = {complete:true,qualified:true,transfer:true}
  const record = (stage,revision,result) => ({stage,revision,results:{H1:result}})
  const merged = currentEvidence({...board,repeats:[
    record('short',3,win),record('short',2,{...win,qualified:false}),record('short',4,{complete:false}),
    record('long',2,win)]})
  assert.deepEqual(eligible('short',merged),[])
  assert.deepEqual(eligible('long',merged),['H1'])
  assert.deepEqual(eligible('official',merged),['H1'])
  assert.equal(merged.byId.find(r => r.id === 'H1').shortRevision,3)
  assert.equal(board.byId.find(r => r.id === 'H1').result,null)
  const lost = currentEvidence({...merged,repeats:[record('long',3,{...win,transfer:false})]})
  assert.deepEqual(lost.review,[])
  const source = {...board,valid:true,short:{state:'complete'},groups:[
    {plan:draft('short'),report:{state:'running'}},{plan:{...draft('short'),revision:3}},{plan:draft('long')}]}
  assert.equal(currentGroup(source,'short').plan.revision,2)
  assert.equal(overviewBoard(source).totalShort,66)
  assert.equal(currentPanel(overviewBoard(source)),'short')
  assert.equal(currentPanel(overviewBoard({...source,long:{state:'running'}})),'long')
  assert.equal(currentPanel(overviewBoard({...source,groups:[]})),'long')
  assert.equal(overviewBoard({...source,groups:[]}).totalShort,shortPlan.variants.length*11)
})

test('The review uses the frozen decision and counts each required control exactly once', () => {
  const en = (_,text) => text
  const panel = longDraft(['P119','H37'],{...emptyDraft,include:['H16.1','H39'], exclude:['H37']},evidence)
  const legacy = rosterBreakdown(panel)
  assert.deepEqual(legacy.picked,picked)
  assert.deepEqual(legacy,rosterBreakdown(draft('long')))
  assert.deepEqual(rosterGroups(legacy,en),[
    ['Reference',['Original']], ['Qualified',['P119']], ['Manual picks',['H16.1','H39']],
    ['Controls',['H37','H37-M']],
  ])
  const board = {...selectionBoard({}), readyLong:panel, winners:['H16.1']}
  assert.deepEqual(overviewBoard(board).breakdown,legacy)
  for (const plan of [panel,shortPlan,draft('short'),draft('long'),draft('official')]) {
    const summary = rosterBreakdown(plan)
    const listed = rosterGroups(summary,en).flatMap(([,ids]) => ids)
    assert.deepEqual(listed.sort(),[...plan.variants].sort())
    assert.equal(summary.trials,jobs(plan).length)
  }
  assert.deepEqual(rosterBreakdown(shortPlan).manual,[])
  assert.deepEqual(rosterBreakdown(draft('official')).controls,[])
})

test('Forwarding adds only absent candidates and never nominates implicit controls', () => {
  const next = draft('long')
  assert.deepEqual(newPicks(['P119','H37'],next.variants),[])
  assert.deepEqual(newPicks(['H29','P119','H16.2'],next.variants),['H16.2','H29'])
  const promoted = newPicks(rosterBreakdown(next).picked,['P119'])
  assert.deepEqual(promoted,['H16.1','H39'])
  assert.equal(addLink('official',promoted,'en'),'#home/official/add/H16.1,H39/en')
  assert.equal(addLink('long',newPicks(picked,next.variants),'it'),null)
})
