import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { routeFor } from '../src/routes.js'
import { extendedShort, executionOrder, combineShort, queuedShort } from '../src/shortExtension.js'
import { withLong } from '../src/longExtension.js'
import { withDecoders, h33Id, decoders } from '../src/h33Lane.js'
import { finalId, withFinal, finalNames, pendingFamilies } from '../src/finalGpqa.js'
import { hypothesisHelp } from '../src/ultimaHelp.js'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)))
const saved = (n) => read('../public/dimension-' + n + '.json')
function fixture() {
  const parent = saved('unified')
  // Build a deterministic fixture even when the real Long job advances.
  for (const p of parent.panels.slice(1)) {
    Object.assign(p, { status: 'queued', active: null, item: null })
    for (const a of p.arms) a.rows.fill(null)
  }
  const long = saved('long-extension-v1')
  for (const a of long.panels[0].arms) a.rows.fill(null)
  const data = withLong(parent, long)
  const extra = combineShort(
    combineShort(saved('short-extension-v1'), saved('short-extension-v2')),
    queuedShort(data, saved('short-queue')),
  )
  const [pilot, last] = [saved('h33-v1'), saved('gpqa-final-v1')]
  for (const s of [pilot, last]) {
    s.status = 'queued'
    for (const p of s.panels) {
      Object.assign(p, { status: 'queued', active: null, item: null })
      for (const a of p.arms) a.rows.fill(null)
    }
  }
  pilot.status = pilot.panels[0].status = 'running'
  pilot.panels[0].active = 0
  return { data, extra, pilot, last }
}
test('Both GPQA panels expose every matched policy after the existing 50', () => {
  const { data, extra, pilot, last } = fixture()
  const paired = withFinal(withDecoders(data, extra, pilot), last)
  const short = extendedShort(data.panels[0], paired.extra)
  const names = short.arms.map((a) => a.name)
  assert.deepEqual(
    names,
    paired.data.panels[1].arms.map((a) => a.name),
  )
  assert.equal(names.length, 59)
  assert.equal(short.active, 50)
  assert.deepEqual(
    executionOrder(read('./unified-plan.json').lanes[0].order, names)
      .slice(-9)
      .map((i) => names[i]),
    [...decoders, ...finalNames],
  )
  assert.equal(data.panels[1].arms.length, 50)
  for (const t of [(it, en) => it, (it, en) => en]) {
    const hints = hypothesisHelp(t)
    for (const n of [...decoders, ...finalNames]) {
      assert.ok(hints[n])
      assert.equal(routeFor('#ultima/hypotheses/' + n + '/it'), 'ultima/hypotheses/' + n + '/it')
    }
    for (const { id } of pendingFamilies(t)) assert.equal(names.includes(id), false)
  }
})
test('Changed input, incomplete block or early supplement is never imported', () => {
  const { data, extra, pilot, last } = fixture()
  const view = withDecoders(data, extra, pilot)
  for (const mutate of [
    (s) => (s.plan = ''),
    (s) => s.panels[0].ids.reverse(),
    (s) => (s.profile.duty = 1),
    (s) => (s.panels[0].arms[0].rows[0] = {}),
  ]) {
    const changed = structuredClone(pilot)
    mutate(changed)
    assert.equal(withDecoders(data, extra, changed), null)
  }
  last.panels[0].status = 'running'
  assert.equal(withFinal(view, last), null)
})
test('Active handoff is offset by all previously scored versions', () => {
  const { data, extra, pilot, last } = fixture()
  pilot.status = 'waiting'
  const p = pilot.panels[0]
  p.status = 'complete'
  const anchor = extra.panels[0].arms.find((x) => x.name === 'H16.3')
  for (const a of p.arms) a.rows = anchor.rows.map((r) => ({ ...r, baseChoice: r.choice }))
  last.status = last.panels[0].status = 'running'
  last.panels[0].active = 2
  const view = withFinal(withDecoders(data, extra, pilot), last)
  const short = extendedShort(data.panels[0], view.extra)
  assert.equal(short.arms[short.active].name, 'H36')
  assert.equal(view.data.panels[1].status, 'queued')
  assert.equal(pilot.plan, h33Id)
  assert.equal(last.plan, finalId)
})
test('Candidate coverage is tied to sealed Short decisions, independently of the verification grade', () => {
  const panel = saved('h33-v1').panels[0]
  const proof = read('./h33-pairs-short.json')
  assert.equal(panel.anchor, proof.anchor)
  assert.deepEqual(panel.ids, proof.ids)
  assert.equal(panel.status, 'complete')
  assert.equal(proof.plan, h33Id)
  assert.equal(proof.counts.eligible + proof.counts.ineligible, panel.n)
  assert.equal(proof.counts.switched, panel.arms[0].rows.filter((r) => r.baseChoice !== r.choice).length)
})
