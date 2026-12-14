import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {withFocus, pairedShort} from '../src/gpqaFocus.js'
import {withLong} from '../src/longExtension.js'
import {withFinal} from '../src/finalGpqa.js'
import {withDecoders} from '../src/h33Lane.js'
import {combineShort,queuedShort,extendedShort} from '../src/shortExtension.js'
import {ultimaStandings} from '../src/confirmationStats.js'
import {temporalView} from '../src/temporalGpqa.js'
import plan from './unified-plan.json' with {type:'json'}
import spec from './gpqa-focus-v1.json' with {type:'json'}

const pub = name=>JSON.parse(readFileSync(new URL('../public/dimension-'+name+'.json',import.meta.url)))
function fixture(){
  const data=withLong(pub('unified'),pub('long-extension-v1'))
  const extra=combineShort(combineShort(pub('short-extension-v1'),pub('short-extension-v2')),queuedShort(data,pub('short-queue')))
  const joined=withFinal(withDecoders(data,extra,pub('h33-v1')),pub('gpqa-final-v1'))
  const short=extendedShort(joined.data.panels[0],joined.extra)
  const report=pub(spec.id)
  Object.assign(report,{status:'queued',stage:'score'})
  const panel=report.panels[0]
  Object.assign(panel,{active:null,status:'queued',item:null})
  for (const a of panel.arms) a.rows.fill(null)
  return [joined.data,report,short]
}

test('reduced Long preserves Short, ranks only completed versions and keeps partial answers separate',()=>{
  const [base,report,short]=fixture()
  const data=withFocus(base,report)
  const long=data.panels[1]
  assert.equal(base.panels[1].arms.length,59)
  assert.equal(short.arms.length,59)
  assert.deepEqual(long.arms.map(a=>a.name),spec.roster)
  assert.equal(long.arms.flatMap(a=>a.rows).filter(Boolean).length,440)
  assert.equal(data.focus.deferred.length,24)
  assert.equal(data.focus.deferred.flatMap(a=>a.rows).filter(Boolean).length,2)
  assert.deepEqual(data.focus.order.slice(22),spec.arms)
  const common=pairedShort(short,long)
  assert.deepEqual(common.arms.map(a=>a.name),spec.roster)
  const standings=ultimaStandings(plan.lanes.slice(0,2),[common,long],spec.roster)
  assert.equal(standings.count,11)
  // Sealed supplements cannot be attached to a simulated, unfinished Long lane.
  const supplements = (parent) => temporalView(pub('gpqa-temporal-v1'),parent,short,false,
    pub('gpqa-temporal-v2'),false,pub('gpqa-temporal-v3'),false)
  assert.equal(supplements(data),null)
  const sealed = withFocus(base,pub(spec.id))
  assert.equal(sealed.stage,'selection')
  const temporal = supplements(sealed)
  assert.deepEqual(temporal.batches.map((batch) => batch.done), [62,93,93])
})
test('new active index follows the version name and decoder checks stay grouped',()=>{
  const [base,report]=fixture()
  report.status='running'
  const panel=report.panels[0]
  Object.assign(panel,{active:0,status:'running',item:2,generated:12})
  const long=withFocus(base,report).panels[1]
  assert.equal(long.arms[long.active].name,'H16.3')
  panel.active=spec.arms.indexOf('H33.1')
  panel.phase='replay'
  assert.equal(withFocus(base,report).panels[1].decoder.status,'running')
  assert.equal(withFocus(base,report).panels[1].final.arms.length,2)
})
test('reject mismatched history, false completion and wrong plan',()=>{
  const [base,report]=fixture()
  assert.equal(withFocus(base,{...report,status:'complete'}),null)
  assert.equal(withFocus(base,{...report,plan:'drift'}),null)
  base.panels[1].arms[0].rows[1]=null
  assert.equal(withFocus(base,report),null)
})
