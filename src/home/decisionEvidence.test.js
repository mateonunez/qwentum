import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionBoard, visibleIdeas } from './decisionBoard.js'
import { decisionActivity } from './decisionEvidence.js'
import { selectionBoard } from './cohort.js'
import { admitted, dayZeroPlans, stageDraft } from './stagePlan.js'

const en = (_,text) => text
const it = text => text
const evidence = 'f'.repeat(64)
const win = { ok:6, pairs:11, baseline:4, fixed:1, recovered:1, lost:0, wrong:0, invalid:0, unfinished:0,
  complete:true, scanned:true, qualified:true, transfer:true }
const loss = { ...win, qualified:false, transfer:false, fixed:0, recovered:0, lost:1, wrong:3, ok:3 }
const sample = () => {
  const b = { ...selectionBoard({}), valid:true, variants:['Original','P119'], groups:[] }
  for (const row of b.byId) row.result = row.id === 'P119' ? win : loss
  return b
}
const read = (b, id = 'P119', t = en) => decisionActivity(decisionBoard(t),b,t).find(r => r.id === id).evidence

test('The registered contract, matching result and selection are distinct and revision-specific', () => {
  const board = sample()
  const original = structuredClone(board)
  const proposal = decisionBoard(en).find(p => p.id === 'P119')
  const item = decisionActivity([proposal],board,en)[0]
  assert.deepEqual(admitted(item),['P119'])
  assert.equal(item.state,'screen')
  assert.equal(item.evidence.label,'In Long plan')
  assert.match(item.evidence.rows[0][1],/6\/11 vs 4\/11.*wrong fixed 1.*recovered 1/)
  assert.equal(read(board,'P112',it).label,'Breve sotto soglia')
  assert.equal(read(board,'P112').previous,true)
  assert.deepEqual(board,original)
  for (const change of [{origin:'agent'}, {revision:'P119.v2'}])
    assert.equal(decisionActivity([{...proposal,...change}],board,en)[0].evidence,undefined)
  assert.equal(read({...board, error:true}),undefined)
  assert.equal(read({...board, valid:false}),undefined)
  assert.equal(read({...board, byId:[]}),undefined)
  assert.equal(read({...board,variants:['Original']}).label,'Passed Short')
})

test('Unfinished rounds cannot confer a score. A later receipt can replace only its own paired outcomes', () => {
  const b = sample()
  const group = {plan:stageDraft('long',2,['P119','H39'],['P119'],evidence),report:{state:'running'}}
  b.groups = [group]
  assert.equal(read(b).label,'Long · Running')
  assert.match(read(b,'P112').rows.at(-1)[1],/H39 · Manual/)
  assert.ok(!read(b).rows.some(([k])=>k.includes('Long r2')))
  group.report.state = 'complete'
  b.repeats = [{stage:'long',revision:2,results:{P119:{...win,ok:12,pairs:20,baseline:10},H39:{...loss,pairs:20}}}]
  const measured = read(b)
  assert.equal(measured.label,'Needs confirmation')
  assert.match(measured.rows[1][1],/^12\/20 vs 10\/20/)
  assert.equal(read(b,'P112').label,'Long evaluated')
  b.groups.push({plan:stageDraft('short',2,['P119'],[],evidence)})
  assert.equal(read(b).label,'New Short')
  assert.match(read(b).rows[0][1],/^6\/11/)
  b.groups[1].report = {state:'complete'}
  b.repeats.push({stage:'short',revision:2,results:{P119:loss}})
  assert.equal(read(b).label,'Long evaluated')
  assert.match(read(b).rows[0][1],/^3\/11/)
  assert.equal(read(b).rows[0][0],'P119 · Short r2')
})

test('P106 observations stay separate from the P106.v1 assessment, even with no eligible cases', () => {
  const b = sample()
  b.short = {diagnostic:null}
  assert.equal(read(b,'P106'),undefined)
  b.short.diagnostic = {graded:9,eligible:0}
  assert.deepEqual(read(b,'P106').rows,[['P106.v2','0/9 eligible questions']])
  b.short.diagnostic = {graded:11,eligible:4,base:3,fourth:{correct:2},terminal:{correct:3}}
  assert.match(read(b,'P106').rows[1][1],/Original 3\/4.*P106 2\/4.*Control 3\/4/)
  assert.equal(read(b,'P106').stage,undefined)
})

test('Public development results supersede stale instructions without inventing GPQA grades', () => {
  const results = visibleIdeas(decisionActivity(decisionBoard(en),null,en),'','evidence')
  assert.deepEqual(results.map(r=>r.id),['P118','P117'])
  assert.match(results[0].evidence.rows[0][1],/7\/18.*6\/18/)
  assert.equal(results[1].evidence.label,'Sequence changed')
  for (const row of results) assert.deepEqual(admitted(row),[])
})

test('New agent notes surface for review, then keep the bound decision and never inherit the parent score', () => {
  const field = {en:'Detector',it:'Rilevatore'}
  const note = {id:'sample.v1',parent:'P119.v1',title:field,mechanism:field,digest:evidence}
  const board = sample()
  const inbox = () => decisionActivity(decisionBoard(en,[note]),board,en)
  assert.equal(inbox()[0].id,note.id)
  note.review = {decision:'isolate',reason:{it:'Costo',en:'Overhead'},next:field,digest:'c'.repeat(64)}
  const [review] = visibleIdeas(inbox(),'overhead','agent')
  assert.equal(review.reviewDigest,note.review.digest)
  assert.equal(review.state,'isolate')
  assert.deepEqual(review.parents,['P119.v1'])
  assert.equal(review.evidence,undefined)
  assert.deepEqual(admitted(review),[])
})

test('Day Zero reports Short first even with a full Long roster and old wins', () => {
  const board = {...sample(),groups:dayZeroPlans().map(plan => ({plan}))}
  const e = read(board)
  assert.equal(e.stage,'short')
  assert.ok(e.rows.every(([label]) => !label.includes('r1')))
  assert.ok(!JSON.stringify(e).includes('6/11'))
  assert.match(read(board,'P112',it).label,/Breve/)
})
