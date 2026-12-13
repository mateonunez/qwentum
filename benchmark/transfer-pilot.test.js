import test from 'node:test'
import assert from 'node:assert/strict'
import { routeFor } from '../src/routes.js'
import { pilotCaps, pilotCount, pilotSize, pilotTasks } from '../src/transfer.js'
import plan from './transfer-pilot-v1.json' with { type: 'json' }
import catalog from './transfer-v1.json' with { type: 'json' }
import frozen from './unified-weights.json' with { type: 'json' }

test('budget pilot is manual, unranked and bound to the exact GPQA Original control', () => {
  assert.equal(plan.status, 'plan-only')
  assert.equal(plan.autoStart, false)
  assert.deepEqual(plan.variants, [frozen.configs[0]])
  assert.equal(plan.variants[0].name, 'Original')
  assert.equal(plan.tokenizer, catalog.tokenizer)
  assert.deepEqual(plan.comparison.variants, [])
  assert.deepEqual(plan.comparison.requires, ['gpqa-short', 'gpqa-long', 'ranking-review'])
  assert.deepEqual(catalog.variants, [])
  assert.deepEqual(pilotCaps, [4096, 8192, 16384])
  assert.equal(pilotCount('math'), 2)
  assert.equal(pilotCount('python'), 12)
  assert.equal(pilotSize * pilotCaps.length, 42)
  assert.equal(
    pilotCaps.reduce((n, cap) => n + pilotSize * cap, 0),
    401408,
  )
})

test('fixed selection spans input lengths, uses every proof and keeps the remaining projects unseen', () => {
  for (const [group, count] of Object.entries({ terminal: 2, deepswe: 6, nl2repo: 6 })) {
    const all = catalog.panels[group].tasks.toSorted((a, b) => a.input - b.input || (a.id < b.id ? -1 : 1))
    const sample = pilotTasks[group]
    assert.equal(new Set(sample).size, count)
    assert.equal(sample.length, count)
    for (const [j, task] of sample.entries()) {
      assert.equal(task, all[Math.floor(((j + 0.5) * all.length) / count)])
    }
    assert.equal(
      all.filter((task) => !sample.includes(task)).length,
      { terminal: 0, deepswe: 28, nl2repo: 98 }[group],
    )
    assert.equal(plan.suites[group].sourceDigest, catalog.panels[group].digest)
  }
  assert.equal(plan.suites.smallmath, undefined)
})

test('pilot, language and suite deep links keep the panel independent from GPQA and history', () => {
  assert.equal(routeFor('#ultima/pilot'), 'ultima/pilot/en')
  for (const lang of ['en', 'it']) {
    for (const group of Object.keys(pilotTasks)) {
      const path = 'ultima/pilot/' + group + '/' + lang
      assert.equal(routeFor('#' + path), path)
    }
  }
  assert.equal(routeFor('#ultima/pilot/foo/it'), 'ultima/live/it')
  assert.equal(routeFor('#archivio/pilot/it'), 'archivio/pilot/it')
})
