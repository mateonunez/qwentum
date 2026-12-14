import test from 'node:test'
import assert from 'node:assert/strict'
import { entries, panels, experiments, registered, searchArms } from './variants.js'
import { variants, seal } from './contracts.js'
import { planDraft, fallback, addPlan, restore } from './benchWorkspace.js'
import { routeFor } from '../routes.js'
import { indexVariants } from '../../scripts/bench-variants.mjs'
import registry from '../../benchmark/bench-registry-v1.json' with { type: 'json' }
import short from '../../benchmark/short-roster.json' with { type: 'json' }
import temporal from '../../benchmark/gpqa-temporal-v2.json' with { type: 'json' }

test('The searchable methods agree with the supported registry and their original row pins', () => {
  assert.deepEqual(Object.keys(entries), [...variants, 'H33.1'])
  assert.equal(variants.filter(registered).length, 10)
  const rows = short.flatMap((b) => b.spec.configs).concat(temporal.configs.filter((c) => c.name === 'H31.4'))
  assert.deepEqual(new Set(rows.map((r) => r.name)), new Set(['H16.3', ...experiments]))
  for (const row of rows) {
    assert.equal(registry.arms[row.name], row.row)
    assert.equal(registry.matrix, row.matrix)
  }
  assert.deepEqual(searchArms('  h31 '), ['H31'])
  assert.deepEqual(searchArms('H25.3-e'), ['H25.3-E'])
  assert.deepEqual(searchArms('margine robusto'), ['H29'])
  assert.deepEqual(searchArms(entries['H31.4'].title.en), ['H31.4'])
  assert.deepEqual(searchArms('h33.1'), ['H33.1'])
  assert.deepEqual(searchArms('P001'), [])
})
test('GPQA evidence includes later supplements and preserves unavailable panels', () => {
  assert.deepEqual({ panels, entries }, indexVariants())
  assert.equal(entries['H31.4'].panels.long.correct, 4)
  assert.equal(entries['H31.4'].panels.long.activeMs, 238559)
  assert.equal(entries['H33.1'].panels.long.correct, 6)
  assert.equal(entries['H29'].panels.long.correct, 5)
  assert.equal(entries['H25.3-L'].panels.long, undefined)
})
test('A link adds a registered hypothesis once, preserving the existing plan and its history', async () => {
  const original = fallback.plans[0]
  for (const id of ['P001', 'H33.1', 'H999', 'Original', 'toString']) {
    assert.equal(registered(id), false)
    assert.deepEqual(planDraft(original, fallback.plans, id).variants, ['Original'])
  }
  for (const id of variants.filter(registered)) {
    assert.equal(routeFor('#home/compare/' + id + '/it'), 'home/compare/' + id + '/it')
  }
  const next = await seal(planDraft(original, fallback.plans, 'H31.4'))
  const repo = addPlan(fallback, next)
  assert.equal(original.version, 2)
  assert.equal(next.version, 3)
  assert.deepEqual(original.variants, ['Original'])
  assert.deepEqual(planDraft(next, repo.plans, 'H31.4').variants, ['Original', 'H31.4'])
  assert.deepEqual(planDraft(next, repo.plans, 'H29').variants, ['Original', 'H31.4', 'H29'])
  assert.deepEqual(await restore(JSON.stringify(repo)), repo)
})
