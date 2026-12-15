import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePanel, emptyDraft, longDraft, priorWork, roster, selectionBoard, shortDecision, shortPlan, validDraft, validNomination } from './cohort.js'
import { jobs, seal, validate } from './contracts.js'
import previous from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import { routeFor, isBenchHome } from '../routes.js'

const panel = (id, index = 0) => {
  const { suite, ids, caps: [cap] } = previous.lanes[index]
  return ids.flatMap((q,i) => ['Original', id].map((variant,j) => ({
    suite, variant, cap, id: q, gpqaStatus: i < 4 + j ? 'correct' : i === 4 ? 'wrong' : 'unfinished',
    generated: 100 - 22 * j, reasoning: 95 - 22 * j, active: 10 - 2 * j, wall: 15 - 2 * j, repeatTokens: 0, repeatScan: null,
  })))
}

test('The sealed Short is one rotated group. Long never inherits an approval or a grade', async () => {
  for (const stage of ['ud-round-short','ud-round-long','official','decisions/research']) {
    assert.ok(isBenchHome('home/' + stage))
    assert.equal(routeFor('#home/' + stage + '/it'),'home/' + stage + '/it')
  }
  const short = jobs(await validate(shortPlan))
  assert.equal(short.length,33)
  assert.deepEqual(short.slice(0,4).map(j => j.variant),['Original','H16.1','H16.5','H16.1'])
  const draft = { ...emptyDraft, include: ['H16.2','H39'], exclude: ['H2'] }
  const doc = longDraft(['P119','H1','H2'],draft,'a'.repeat(64))
  assert.deepEqual(doc.variants,['Original','P119','H1','H16.2','H37','H39','H37-M'])
  const list = jobs(await validate(await seal(doc)))
  assert.equal(list.length,140)
  assert.ok(list.every(j => !short.some(s => s.id === j.id) && j.cap === 4096 && j.suite === 'gpqa-long'))
  for (const changes of [{variants:['Original']},{autoTransfer:true},{autoStart:true},{revision:3}])
    await assert.rejects(seal({...doc,...changes}))
  assert.throws(() => longDraft([],emptyDraft,'a'.repeat(64)))
})

test('Selection accepts registered exceptions in order and carries the correct control family', () => {
  for (const change of [{include:['P106']},{include:['custom']},{include:['H37-M']},{exclude:['Original']},
    {include:['H16.3','H1']},{include:['H3','H3']},{include:['H1'],exclude:['H1']},{round:'other'},{start:true}]) {
    const draft = {...emptyDraft,...change}
    assert.equal(validDraft(draft),false)
    assert.throws(() => roster([],draft))
  }
  assert.deepEqual(roster([], { ...emptyDraft, include:['H39.1'],exclude:['H29'] }), ['Original','H29','H39.1','H29-M'])
})

test('Short outcomes stay paired. A single loss, new error, open receipt or loop blocks advancement', () => {
  const id = 'H16.1', rows = panel(id)
  const result = comparePanel(rows,id)
  assert.equal(result.qualified,true)
  assert.equal(shortDecision(result),'passed')
  assert.deepEqual(result.changes, [{id:shortPlan.lanes[0].ids[4],before:'wrong',after:'correct'}])
  assert.equal(shortDecision({ ...result, qualified:false, scanned:false }),'held')
  assert.equal(shortDecision({ ...result, qualified:false, lost:1 }),'failed')
  assert.equal(shortDecision({ ...result, awaitingGroup:true }),'pending')
  assert.equal(shortDecision(null),'pending')
  assert.equal(result.fixed,1)
  assert.equal(result.recovered,0)
  assert.equal(result.transfer,true)
  assert.equal(comparePanel(rows.slice(1),id).qualified,false)
  assert.equal(comparePanel([...rows,rows[0]],id),null)
  for (const [index,change] of [[1,{gpqaStatus:'wrong'}],[13,{gpqaStatus:'wrong'}],
    [13,{gpqaStatus:'invalid'}],[0,{repeatScan:undefined}],[7,{repeatTokens:256}]]) {
    const source = structuredClone(rows)
    Object.assign(source[index],change)
    assert.equal(comparePanel(source,id).qualified,false)
  }
  rows[0].active = null
  assert.equal(comparePanel(rows,id).costs[2],null)
  assert.equal(comparePanel(rows,id).transfer,false)
})

test('A complete new Short is required to add a winner and the current Long to consider review', () => {
  const selection = [...panel('H1'), ...panel('H1',1)]
  const short = { state:'running', rows:panel('H16.1') }
  const first = selectionBoard({selection,short})
  assert.deepEqual(first.winners,['H1'])
  assert.deepEqual(first.review,[])
  assert.deepEqual(priorWork(first,['Original','H1','P119']), { seconds:560, unknown:['P119'] })
  assert.deepEqual(priorWork(first,['P119']), { seconds:null, unknown:['P119'] })
  assert.equal(first.byId.find(r => r.id === 'H1').measured,null)
  short.state = 'complete'
  const next = selectionBoard({selection,short})
  assert.deepEqual(next.winners,['H1','H16.1'])
  const frozen = longDraft(next.winners,emptyDraft,'a'.repeat(64))
  const long = {state:'running',rows:panel('H1',1)}
  assert.deepEqual(selectionBoard({selection,short,frozen,long}).review,[])
  long.state = 'complete'
  assert.deepEqual(selectionBoard({selection,short,frozen,long}).review,['H1'])
  const packet = panel('P119')
  const futureRows = packet.filter(r => r.variant === 'Original')
  assert.deepEqual(selectionBoard({futureRows}).winners,[])
  assert.deepEqual(selectionBoard({futureRows,linked:packet.filter(r => r.variant === 'P119')}).winners,['P119'])
})

test('Task nominations can only target eligible IDs and their exact paired evidence', () => {
  const evidence = 'd'.repeat(64), review = ['H1','H3']
  const choice = { evidence, candidates:['H3'] }
  assert.ok(validNomination(choice,evidence,review))
  assert.ok(validNomination({...choice,candidates:[]},evidence,review))
  for (const change of [{evidence:'e'.repeat(64)},{candidates:['H1','H1']},{candidates:['H2']},
    {candidates:['H3','H1']},{candidates:['P106']},{start:true}])
    assert.equal(validNomination({...choice,...change},evidence,review),false)
})
