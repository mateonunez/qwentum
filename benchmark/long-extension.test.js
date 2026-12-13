import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { withLong, longOrder, longId, promotionId } from '../src/longExtension.js'
import { ultimaStandings } from '../src/confirmationStats.js'
import { withCharge } from '../src/unifiedView.js'
import { createHash } from 'node:crypto'
import { researchFamilies } from '../src/shortFamilies.js'
import { routeFor } from '../src/routes.js'

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)))
const base = read('./unified-plan.json')
const spec = read('./long-extension-v1.json')
function source() {
  const panel = (names) => ({
    name: 'long',
    status: 'queued',
    budget: 4096,
    n: 20,
    ids: [...spec.ids],
    active: null,
    arms: names.map((name) => ({ name, rows: Array(20).fill(null) })),
  })
  const common = { profile: { ...spec.profile }, weights: spec.weights }
  return [
    { ...common, plan: spec.parent, panels: [{}, panel(base.arms), {}, {}] },
    {
      ...common,
      parent: spec.parent,
      extension: longId,
      shortRows: spec.shortRows,
      panels: [panel(spec.configs.map((c) => c.name))],
    },
  ]
}
test('Long view joins 620 + 380, with stable arm IDs, order and live offsets', () => {
  const [core, extra] = source()
  const view = withLong(core, extra)
  assert.equal(view.panels[1].arms.length * view.panels[1].ids.length, 1000)
  assert.equal(core.panels[1].arms.length, 31)
  assert.deepEqual(
    longOrder().map((i) => view.panels[1].arms[i].name),
    [...base.arms].reverse().concat(spec.configs.map((c) => c.name)),
  )
  Object.assign(extra.panels[0], { active: 18, item: 3, generated: 12, status: 'running' })
  extra.panels[0].arms[18].rows[0] = { status: 'wrong' }
  assert.equal(withLong(core, extra), null)
  core.panels[1].status = 'complete'
  const running = withLong(core, extra).panels[1]
  assert.equal(running.arms[running.active].name, 'H31.1')
  assert.equal(running.item, 3)
  assert.equal(running.generated, 12)
  assert.equal(running.status, 'running')
  assert.equal(running.arms[49].rows[0].status, 'wrong')
})
test('recorded Long priority advances Original only and preserves the extension', () => {
  const normal = longOrder()
  const change = {
    boundary: { plan: spec.parent, weights: spec.weights },
    order: [30, 29, 28, 0, ...normal.slice(3, 30)],
  }
  assert.deepEqual(longOrder(change), [...change.order, ...normal.slice(31)])
  assert.deepEqual(longOrder({ ...change, boundary: {} }), normal)
  assert.deepEqual(longOrder({ ...change, order: change.order.toReversed() }), normal)
})
test('promotion preserves the exact Short top three across all graded participants', () => {
  const request = read('./long-promotion-v1.json')
  const canonical = Object.fromEntries(Object.entries(request).sort())
  // The checkpoint hash uses the same sorted keys and separators as the Python runner.
  canonical.shortPolicies = Object.fromEntries(Object.entries(canonical.shortPolicies).sort())
  const bytes = JSON.stringify(canonical).replaceAll('":', '": ').replaceAll(',', ', ')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), promotionId)
  const series = [
    'unified',
    'short-extension-v1',
    'short-extension-v2',
    'short-queue',
    'h33-v1',
    'gpqa-final-v1',
  ]
  const arms = series.flatMap((id) => read('../public/dimension-' + id + '.json').panels[0].arms)
  const names = arms.map((a) => a.name)
  const lane = base.lanes[0]
  const ranks = ultimaStandings([lane], [{ arms, ids: lane.ids }], names)
  assert.equal(names.length, 59)
  assert.equal(ranks.count, 11)
  assert.deepEqual(
    ranks.order.slice(0, 3).map((i) => names[i]),
    request.names,
  )
})

test('only approved early slots can advance ahead of H11 and remain visible after handback', () => {
  const [core, extra] = source()
  const request = read('./long-promotion-v1.json')
  const first = [30, 29, 28, 0, ...base.lanes[1].order.slice(3, -1)]
  core.longOrderChange = {
    boundary: { plan: spec.parent, weights: spec.weights, completed: request.boundary },
    order: first,
  }
  const order = longOrder(core.longOrderChange)
  assert.deepEqual(order.slice(0, 8), [30, 29, 28, 0, 43, 48, 49, 27])
  assert.deepEqual(
    order.toSorted((a, b) => a - b),
    Array.from({ length: 50 }, (_, i) => i),
  )
  const p = core.panels[1]
  p.status = 'running'
  p.arms[0].rows.fill({ status: 'unfinished' })
  p.active = 27
  const power = withCharge(withLong(core, extra), { state: 'waiting', updated: 10 }, 15)
  assert.equal(power.charge.next, 'H16.1 · E32')
  core.longPromotion = request
  core.stage = 'long-priority'
  Object.assign(extra, { stage: 'priority', status: 'running' })
  Object.assign(extra.panels[0], { active: 12, item: 1, status: 'running' })
  extra.panels[0].arms[12].rows[0] = { status: 'correct' }
  assert.equal(withLong(core, extra), null)
  extra.promotion = { request: promotionId }
  const joined = withLong(core, extra).panels[1]
  assert.equal(joined.active, 43)
  assert.equal(joined.arms[joined.active].name, 'H16.1')
  assert.equal(joined.item, 1)
  assert.equal(p.arms.length, 31)
  extra.panels[0].active = 2
  assert.equal(withLong(core, extra), null)
  extra.panels[0].active = null
  p.active = 27
  core.stage = 'score'
  extra.status = 'waiting'
  assert.equal(withLong(core, extra).panels[1].active, 27)
  extra.panels[0].arms[1].rows[0] = { status: 'wrong' }
  assert.equal(withLong(core, extra), null)
})

test('Changed weight, panel, identity or resource settings reject a join', () => {
  for (const change of [
    (x) => (x.weights = 'x'),
    (x) => (x.shortRows = 'x'),
    (x) => (x.panels[0].budget = 1024),
    (x) => x.panels[0].ids.reverse(),
    (x) => x.panels[0].arms.reverse(),
    (x) => (x.profile.duty = 1),
  ]) {
    const [core, extra] = source()
    change(extra)
    assert.equal(withLong(core, extra), null)
  }
})
test('H33 has six research entries outside the two GPQA rosters', () => {
  for (const [i, lang] of ['it', 'en'].entries()) {
    const group = researchFamilies((...s) => s[i]).find((g) => g.id === 'H33')
    assert.equal(group.items.length, 6)
    for (const [name, note] of group.items) {
      assert.ok(note)
      assert.ok(!base.arms.includes(name) && !spec.configs.some((c) => c.name === name))
      const path = 'ultima/hypotheses/' + name + '/' + lang
      assert.equal(routeFor('#' + path), path)
    }
  }
})
