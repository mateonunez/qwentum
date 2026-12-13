import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ultimaStandings } from '../src/confirmationStats.js'
import { families } from '../src/unifiedGroups.js'
import { shortFamilies, researchFamilies } from '../src/shortFamilies.js'
import { routeFor } from '../src/routes.js'
import { hypothesisHelp, metricHelp } from '../src/ultimaHelp.js'
import {
  combineShort,
  compatibleShort,
  executionOrder,
  couplingId,
  extendedShort,
  extraControls,
  extensionId,
  interactionAtStart,
  pausedBeforeLong,
  queuedShort,
  queueVersions,
  signedInteraction,
} from '../src/shortExtension.js'

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)))
const base = read('unified-plan.json')
const spec = read('short-extension-v1.json')
const lane = base.lanes[0]
const row = { status: 'correct', emitted: 100, reasoning: 95, ms: 1100 }
const arm = (name, n) => ({ name, rows: lane.ids.map((_, i) => (i < n ? row : null)) })
const parent = {
  plan: spec.parent,
  profile: spec.profile,
  weights: spec.weights,
  panels: [{ ...lane, arms: base.arms.map((name, i) => arm(name, i < 27 ? 11 : 0)) }],
}
const extra = {
  parent: spec.parent,
  profile: spec.profile,
  weights: spec.weights,
  extension: extensionId,
  status: 'running',
  panels: [
    {
      ...lane,
      name: 'short-extension-v1',
      active: 0,
      status: 'running',
      item: 3,
      generated: 384,
      arms: spec.configs.map(({ name }, i) => arm(name, i === 0 ? 3 : 0)),
    },
  ],
}

test('the frozen Short extension includes the same prompts, targets, budget and criteria', () => {
  for (const key of ['prompts', 'targets', 'ids', 'budget']) assert.deepEqual(spec[key], lane[key])
  assert.deepEqual(spec.criteria, base.criteria)
  assert.equal(spec.generations, 88)
  assert.equal(read('short-geometry-v1.json').spectral, base.spectral)
  assert.equal(new Set([...base.arms, ...spec.configs.map((a) => a.name)]).size, 39)
  assert.ok(compatibleShort(parent, extra, spec))
  for (const key of ['parent', 'weights', 'extension'])
    assert.ok(!compatibleShort(parent, { ...extra, [key]: 'other' }, spec))
  for (const field of [{ ids: [...lane.ids].reverse() }, { budget: 4096 }, { arms: [] }])
    assert.ok(!compatibleShort(parent, { ...extra, panels: [{ ...extra.panels[0], ...field }] }, spec))
  assert.ok(!compatibleShort(parent, { ...extra, profile: { ...spec.profile, duty: 1 } }, spec))
})

test('H23 interaction requires all four measurements at the same prompt', () => {
  const rows = (name, value) => ({ name, rows: [{ stopLogit: value }, null] })
  const panel = { ids: [27, 28], arms: [rows('H7.3', 3), rows('H8', 2), rows('Original', 1)] }
  assert.equal(interactionAtStart(panel), null)
  panel.arms.push(rows('H23', 3.75))
  assert.deepEqual(interactionAtStart(panel), { count: 1, meanAbsolute: 0.25 })
})

test('extended Short preserves the 31 base rows and previews a partial arm independently', () => {
  const prior = structuredClone(parent)
  const joined = extendedShort(parent.panels[0], extra)
  assert.equal(joined.arms[joined.active].name, 'H7.3')
  assert.equal(joined.ids[joined.item], lane.ids[3])
  assert.equal(joined.generated, 384)
  const standings = (p) =>
    ultimaStandings(
      [lane],
      [p],
      p.arms.map((a) => a.name),
    )
  const original = standings(parent.panels[0])
  const extended = standings(joined)
  assert.equal(extended.count, 11)
  assert.deepEqual(extended.rows.slice(0, 31), original.rows)
  assert.equal(extended.preview.name, 'H7.3')
  assert.equal(extended.preview.done, 3)
  assert.equal(extended.rows[31], null)
  const copy = structuredClone(extra)
  copy.panels[0].arms[0] = arm('H7.3', 11)
  assert.ok(standings(extendedShort(parent.panels[0], copy)).rows[31].rank)
  assert.deepEqual(parent, prior)
})

const v2 = read('short-extension-v2.json')
const second = {
  parent: v2.parent,
  weights: v2.weights,
  profile: v2.profile,
  prior: extensionId,
  status: 'queued',
  extension: couplingId,
  panels: [
    {
      ...lane,
      name: 'short-extension-v2',
      active: null,
      status: 'queued',
      arms: v2.configs.map(({ name }) => arm(name, 0)),
    },
  ],
}

test('H24 joins only Short and counts H23 once, preserving the active variant across handback', () => {
  for (const key of ['prompts', 'targets', 'ids', 'budget', 'criteria', 'checkpoint', 'profile'])
    assert.deepEqual(v2[key], spec[key])
  assert.ok(compatibleShort(parent, second, v2))
  assert.ok(!compatibleShort(parent, { ...second, prior: 'wrong' }, v2))
  assert.ok(!compatibleShort(parent, { ...second, extension: extensionId }, v2))
  const before = structuredClone(extra)
  const joined = extendedShort(parent.panels[0], combineShort(extra, second))
  assert.equal(joined.arms[joined.active].name, 'H7.3')
  assert.equal(joined.arms.length, 42)
  assert.equal(joined.arms.filter((a) => a.name === 'H23').length, 1)
  assert.equal(joined.ids.length * joined.arms.length, 462)
  assert.equal(base.generations + spec.generations + v2.generations, 1578)
  const later = structuredClone(second)
  later.status = 'running'
  Object.assign(later.panels[0], { status: 'running', active: 1, item: 2, generated: 768 })
  const live = extendedShort(parent.panels[0], combineShort({ ...extra, status: 'complete' }, later))
  assert.equal(live.arms[live.active].name, 'H24-B')
  assert.equal(live.ids[live.item], 30)
  assert.equal(live.generated, 768)
  assert.deepEqual(extra, before)
  assert.equal(combineShort(null, second), null)
})

test('only an operator stop after complete audited Short and before Long appears paused', () => {
  const stop = { status: 'interrupted', error: 'KeyboardInterrupt' }
  const main = {
    ...stop,
    panels: [{ status: 'complete' }, { name: 'long', status: 'queued', arms: [arm('Original', 0)] }],
  }
  const extension = { ...stop, accepted: ['v6'], audits: { v6: {} }, panels: [{ arms: [arm('H31.1', 11)] }] }
  assert.equal(pausedBeforeLong(main, extension), true)
  assert.equal(pausedBeforeLong(main, { ...extension, audits: {} }), false)
  assert.equal(pausedBeforeLong(main, { ...extension, error: 'MemoryError' }), false)
  main.panels[1].arms[0].rows[0] = row
  assert.equal(pausedBeforeLong(main, extension), false)
})

test('H24 reports signed, complete quartets only and keeps genuine zeroes', () => {
  const panel = {
    ids: [27, 28, 30, 36],
    arms: [
      ['H23', 1, 4, -2, 0],
      ['H24-A', 1, 0, 0, 0],
      ['H24-B', 1, 0, 2, 0],
      ['H24-C', null, 0, 4, 0],
    ].map(([name, ...z]) => ({ name, rows: z.map((stopLogit) => ({ stopLogit })) })),
  }
  const result = signedInteraction(panel)
  assert.deepEqual(result.points, [
    { id: 28, value: 1 },
    { id: 30, value: -2 },
    { id: 36, value: 0 },
  ])
  assert.equal(result.mean, -1 / 3)
  assert.equal(signedInteraction(panel, v2.sensitivity.excluded).mean, 0.5)
  assert.deepEqual(signedInteraction(extra.panels[0]), { mean: null, points: [] })
})

test('Short queue exposes future batches without scoring missing rows or moving the active version', () => {
  const roster = read('short-roster.json')
  const first = roster[0]
  const state = {
    ...first.spec.source,
    status: 'running',
    accepted: [first.id],
    panels: [
      {
        ...lane,
        name: 'short-queue',
        status: 'running',
        active: 1,
        item: 2,
        generated: 128,
        arms: first.spec.configs.map(({ name }, i) => arm(name, i === 0 ? 11 : i === 1 ? 2 : 0)),
      },
    ],
  }
  const before = structuredClone(state)
  const q = queuedShort(parent, state)
  const prior = combineShort({ ...extra, status: 'complete' }, { ...second, status: 'complete' })
  const panel = extendedShort(parent.panels[0], combineShort(prior, q))
  assert.equal(panel.arms[panel.active].name, 'H16.1')
  assert.equal(panel.ids[panel.item], 30)
  assert.equal(panel.arms.length, 42 + queueVersions.length)
  assert.deepEqual(
    panel.arms.find((a) => a.name === 'H25.3-L').rows,
    lane.ids.map(() => null),
  )
  assert.deepEqual(before, state)
  for (const changes of [
    { accepted: ['unknown'] },
    { weights: 'other' },
    { prompts: 'other' },
    { status: 'complete' },
  ]) {
    assert.equal(queuedShort(parent, { ...state, ...changes }), null)
  }
  assert.equal(queuedShort(parent, state, roster.slice().reverse()), null)
  state.panels[0].arms.reverse()
  assert.equal(queuedShort(parent, state), null)
})

test('paired views require the exact earlier Q8 control and all matching results', () => {
  const hash = queueVersions.find((c) => c.name === 'H16.3').row
  const batch = { version: 5, audit: { comparisons: { 'H16.3': hash } } }
  const panel = { ids: lane.ids, arms: [arm('H16.3', 11)] }
  assert.deepEqual(extraControls(batch, panel), ['H16.3'])
  assert.deepEqual(extraControls({ ...batch, version: 3 }, panel), [])
  assert.deepEqual(extraControls(batch, { ...panel, arms: [arm('H16.3', 10)] }), [])
  batch.audit.comparisons['H16.3'] = 'mismatched'
  assert.deepEqual(extraControls(batch, panel), [])
})

test('run order inserts v1 and v2 after H9, then v3 and later batches after H12-R', () => {
  const names = [...base.arms, ...[...spec.configs, ...v2.configs, ...queueVersions].map((c) => c.name)]
  const ordered = executionOrder(lane.order, names).map((i) => names[i])
  assert.deepEqual(ordered.slice(26), [
    'H9',
    ...spec.configs.map((c) => c.name),
    ...v2.configs.map((c) => c.name),
    'H11',
    'H12',
    'H12-S',
    'H12-R',
    ...queueVersions.map((c) => c.name),
  ])
  for (const other of base.lanes.slice(1))
    assert.deepEqual(executionOrder(other.order, base.arms), other.order)
})

test('every ranked variant has a unique gallery entry and every sidebar family can be linked', () => {
  for (const [i, lang] of ['it', 'en'].entries()) {
    const t = (...s) => s[i]
    const groups = [...families(t), ...shortFamilies(t)]
    const expected = [...base.arms, ...[...spec.configs, ...v2.configs, ...queueVersions].map((c) => c.name)]
    assert.deepEqual(groups.flatMap((g) => g.items.map(([name]) => name)).sort(), expected.sort())
    for (const g of [...groups, ...researchFamilies(t)]) {
      const target = 'ultima/hypotheses/' + g.id + '/' + lang
      assert.equal(routeFor('#' + target), target)
      assert.ok(g.items.every(([n, text]) => !!text && (g.scope !== 'research' || !expected.includes(n))))
      if (g.scope === 'short')
        for (const [n] of g.items) {
          const path = 'ultima/hypotheses/' + n + '/' + lang
          assert.equal(routeFor('#' + path), path)
        }
    }
  }
})

test('all registered versions and live measures have explanations in both languages', () => {
  const versions = [...base.arms, ...[...spec.configs, ...v2.configs, ...queueVersions].map((c) => c.name)]
  const metrics = [
    'version',
    'correct',
    'accuracy',
    'graded',
    'efficiency',
    'gains',
    'losses',
    'ms',
    'tokens',
    'reasoning',
    'delta',
    'pairs',
    'pause',
    'elapsed',
    'invalid',
    'wrong',
    'unfinished',
    'pending',
    'rate',
    'duty',
    'gpu',
    'pressure',
    'ram',
    'swap',
    'preview',
    'interaction',
    'newInvalid',
  ]
  for (const lang of [0, 1]) {
    const t = (...s) => s[lang]
    const methods = hypothesisHelp(t)
    for (const key of versions) assert.ok(methods[key]?.length > 12, key)
    const help = metricHelp(t)
    for (const key of metrics) assert.ok(help[key]?.length > 12, key)
    assert.match(help.efficiency, /50%.*25%.*25%/)
    assert.match(methods['H5.3-A'], /0–16/)
  }
})
