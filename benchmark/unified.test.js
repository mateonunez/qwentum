import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { families } from '../src/unifiedGroups.js'
import { aggregatePanels } from '../src/confirmationStats.js'

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)))
const plan = read('unified-plan.json')

test('each hypothesis and control is visible in both languages and scheduled exactly once per panel', () => {
  const { arms, lanes, generations } = plan
  assert.equal(arms.length, 31)
  assert.equal(new Set(arms).size, arms.length)
  for (const lang of [0, 1]) {
    const groups = families((...values) => values[lang])
    assert.deepEqual(
      groups.slice(1).map((g) => g.id),
      Array.from({ length: 12 }, (_, i) => 'H' + (i + 1)),
    )
    assert.deepEqual(groups.flatMap((g) => g.items.map((a) => a[0])).sort(), [...arms].sort())
  }
  for (const lane of lanes) assert.deepEqual(lane.order.map((i) => arms[i]).sort(), [...arms].sort())
  assert.deepEqual(
    lanes.map((l) => l.ids.length * arms.length),
    [341, 620, 248, 248],
  )
  assert.equal(generations, 1457)
})

test('no fitting IDs in either GPQA budget and no repeated GPQA prompt across budgets', () => {
  const [short, long, math, python] = plan.lanes
  const ids = [...short.ids, ...long.ids]
  assert.equal(new Set(ids).size, 31)
  assert.ok(ids.every((id) => id > 26 && id !== 29 && !plan.excludedExtended.includes(id)))
  assert.deepEqual(
    plan.lanes.map((l) => l.budget),
    [1024, 4096, 1024, 1024],
  )
  const pilot = read('ultima-cycles-plan.json')
  assert.deepEqual(plan.gate, pilot.rule)
  assert.deepEqual(
    [math.prompts, python.prompts],
    pilot.panels.map((p) => p.prompts),
  )
  assert.deepEqual(
    [math.targets, python.targets],
    pilot.panels.map((p) => p.targets),
  )
})

test('all 31 measured rows compare over 47 matched cases with separate task IDs', () => {
  const reports = plan.lanes.map((l) => ({
    ids: l.ids,
    arms: plan.arms.map((name) => ({
      rows: l.ids.map(() => ({
        status: 'correct',
        emitted: name === 'H10' ? 90 : 100,
        reasoning: 80,
        ms: 800,
      })),
    })),
  }))
  const result = aggregatePanels(plan.lanes, reports, plan.arms)
  assert.equal(result.count, 47)
  assert.equal(result.rows.length, 31)
  assert.equal(plan.arms[result.order[0]], 'H10')
})

test('idle intervals appear in elapsed time but cannot move a rank', () => {
  const reports = [
    {
      ids: [27],
      arms: [0, 1].map((i) => ({
        rows: [
          {
            status: 'correct',
            ms: 100,
            wallMs: 200 + 50 * i,
            pauseMs: 100 + 50 * i,
            emitted: 50,
            reasoning: 47,
          },
        ],
      })),
    },
  ]
  const { rows } = aggregatePanels([plan.lanes[0]], reports, ['Original', 'H1'])
  assert.deepEqual(
    rows.map((s) => s.rank),
    [1, 1],
  )
  assert.equal(rows[1].wallMs, 250)
  assert.equal(rows[1].pauseMs, 150)
  assert.equal(rows[1].current.timeSavings, 0)
})

import { routeFor } from '../src/routes.js'
import { currentSample, duration } from '../src/unifiedView.js'

test('Ultima is home and the original lab and archive keep their own routes', () => {
  for (const suffix of ['/it', '/en']) {
    for (const path of [
      '',
      '#benchmark',
      '#benchmark/results',
      '#benchmark/experiments',
      '#benchmark/ultima/live',
      '#ultima',
    ]) {
      assert.equal(routeFor(path + suffix), 'ultima/live' + suffix)
    }
    assert.equal(routeFor('#benchmark/ultima' + suffix), 'ultima/theory' + suffix)
    for (const id of [
      'pilot',
      'h5-history',
      'h52',
      'confirmation',
      'selective',
      'spectral',
      'dimensions',
      'trajectories',
      'efficiency',
      'high',
      'margins',
      'gpqa',
      'local',
    ]) {
      assert.equal(routeFor('#benchmark/' + id + suffix), 'archivio/' + id + suffix)
      assert.equal(routeFor('#archivio/' + id + suffix), 'archivio/' + id + suffix)
    }
    for (const lane of plan.lanes) {
      const target = 'ultima/tests/' + lane.name + suffix
      assert.equal(routeFor('#' + target), target)
      assert.equal(routeFor('#benchmark/' + target), target)
    }
  }
  assert.equal(routeFor('#lab'), 'lab/en')
  assert.equal(routeFor('#archivio'), 'archivio/en')
  assert.equal(routeFor(''), 'ultima/live/en')
  assert.equal(routeFor('#ultima/live'), 'ultima/live/en')
  assert.equal(routeFor('#ultima/tests'), 'ultima/tests/en')
  assert.equal(routeFor('#benchmark'), 'ultima/live/en')
})

test('the browser uses all frozen prompts in order and never bundles GPQA text or keys', () => {
  const catalog = read('unified-catalog.json')
  const report = read('../public/dimension-unified.json')
  assert.equal(catalog.plan, report.plan)
  for (const [i, lane] of plan.lanes.entries()) {
    const items = catalog.lanes[lane.name]
    assert.deepEqual(
      items.map((item) => item.id),
      lane.ids,
    )
    for (const entry of items) {
      assert.deepEqual(Object.keys(entry).sort(), ['id', 'inputTokens', i < 2 ? 'subject' : 'prompt'])
      assert.ok(entry.inputTokens > 0 && entry.inputTokens + lane.budget <= 6144)
      if (i < 2) assert.ok(entry.subject.length > 0)
      else assert.ok(entry.prompt.endsWith('Reply with the letter only.'))
    }
  }
})

test('stale machine readings and unavailable timers never appear as live zeros', () => {
  const sample = { sampledAt: 1, devicePct: 0 }
  assert.equal(currentSample(sample, 15000, 5), sample)
  assert.equal(currentSample(sample, 15001, 5), null)
  assert.equal(currentSample(null, 1000, 5), null)
  assert.equal(currentSample({}, 1000, 5), null)
  assert.equal(duration(undefined), '—')
  assert.equal(duration(0), '00:00')
  assert.equal(duration(3671.9), '1:01:11')
})

test('all scheduled versions remain visible when a provisional ranking forms', () => {
  const reports = plan.lanes.map((lane) => ({
    ids: lane.ids,
    arms: plan.arms.map(() => ({ rows: lane.ids.map(() => null) })),
  }))
  const tally = () => aggregatePanels(plan.lanes, reports, plan.arms)
  const pending = tally()
  assert.deepEqual(
    pending.order,
    plan.arms.map((_, i) => i),
  )
  assert.ok(pending.graded.every((n) => n === 0))
  assert.ok(pending.rows.every((row) => row === null))
  const row = { status: 'correct', ms: 30, emitted: 12, reasoning: 9 }
  reports[0].arms[0].rows[0] = row
  assert.equal(tally().rows[0].rank, undefined)
  reports[0].arms[1].rows[0] = { ...row, ms: 25 }
  const partial = tally()
  assert.equal(partial.order.length, 31)
  assert.equal(partial.order[0], 1)
  assert.equal(partial.count, 1)
  assert.equal(partial.rows.filter((row) => row === null).length, 29)
})
