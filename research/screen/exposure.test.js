import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { checkExposure, GPQA_EXPOSURE as counts } from './exposure.mjs'

const read = (file) => JSON.parse(readFileSync(new URL(`../../${file}.json`, import.meta.url)))

test('historical first-token probes include ambiguous Main 157 and the six development groups', () => {
  const { status, setup, runs } = read('public/margins')
  assert.equal(status, 'complete')
  for (const split of ['diamond', 'main']) {
    assert.equal(setup.banks[split].n, counts[split])
    assert.ok(runs.some((run) => run.split === split && run.n === counts[split] && run.finished))
  }
  assert.deepEqual(setup.banks.main.ambiguous, [157])
  const { items } = read('public/trajectories')
  assert.equal(items.length, counts.development)
  assert.ok(items.every(({ split, id }) => id >= 1 && id <= setup.banks[split].n))
})

test('the 96 eligible Extended questions were all exposed before UD screening', () => {
  // Eligibility of the 98 unique source rows is documented in benchmark/EFFICIENCY.md.
  assert.deepEqual([counts.extended, counts.excluded, counts.usable, counts.fresh], [98, 2, 96, 0])
  const pilot = read('public/efficiency')
  const confirmation = read('public/confirmation')
  const plan = read('benchmark/confirmation-plan')
  assert.equal(pilot.plans['0-12'].source, plan.dataset)
  assert.equal(pilot.status, 'complete')
  assert.equal(confirmation.status, 'complete')
  assert.equal(counts.pilot, plan.start - 1)
  assert.equal(counts.confirmation, plan.n)
  const complete = (arms, n) => {
    assert.equal(arms.length, 3)
    for (const { rows } of arms) {
      assert.equal(rows.length, n)
      assert.ok(rows.every((row) => row?.status))
    }
  }
  complete(
    pilot.arms.filter((arm) => arm.split === '0-12'),
    counts.pilot,
  )
  complete(confirmation.arms, counts.confirmation)
  assert.deepEqual(
    confirmation.ids,
    Array.from({ length: counts.confirmation }, (_, i) => plan.start + i),
  )
  const panels = read('benchmark/unified-plan').lanes.slice(0, 2)
  const ids = panels.flatMap((panel) => panel.ids)
  assert.equal(new Set(ids).size, counts.screened)
  assert.ok(ids.every((id) => confirmation.ids.includes(id)))
  for (const name of ['bench-ud-series-v2', 'bench-ud-future-v1']) {
    const { lanes } = read(`benchmark/${name}`)
    for (const [i, panel] of panels.entries()) {
      assert.equal(panel.ids.length, counts[panel.name])
      assert.equal(lanes[i].suite, `gpqa-${panel.name}`)
      assert.deepEqual(
        lanes[i].ids,
        panel.ids.map((id) => `E${id}`),
      )
    }
  }
})

const row = (id, canonical = id) => ({ id, group: createHash('sha256').update(canonical).digest('hex') })
const manifest = { exposed: [row('E32')], validation: [row('blind.1')], repeat: [row('replica-1')] }

test('exposure checking needs three separate populated manifests and stable identities', () => {
  assert.deepEqual(checkExposure(manifest), { ok: true, issues: [] })
  assert.equal(checkExposure(null).ok, false)
  for (const phase of Object.keys(manifest)) {
    for (const rows of [
      null,
      [],
      Array(1),
      [null],
      ['E32'],
      [{ id: 'opaque' }],
      [{ ...row('Q1'), group: 'bad' }],
    ]) {
      assert.equal(checkExposure({ ...manifest, [phase]: rows }).ok, false)
    }
  }
})

test('detects aliases, repeated groups, conflicting IDs and reserved GPQA namespaces', () => {
  for (const id of ['E27', 'extended-012', 'D5', 'ud.short.E033.seed2', 'diamond66', 'Main_157', 'gpqa-v1']) {
    const result = checkExposure({ ...manifest, validation: [row(id)] })
    assert.deepEqual(result, { ok: false, issues: ['validation.archived'] })
  }
  for (const [key, rows, reason] of [
    ['validation', [row('alias', 'E32')], 'duplicateGroup'],
    ['repeat', [row('new-seed', 'blind.1')], 'duplicateGroup'],
    ['repeat', [row('x'), row('y', 'x')], 'duplicateGroup'],
    ['repeat', [row('BLIND.1', 'changed')], 'duplicateId'],
  ]) {
    const result = checkExposure({ ...manifest, [key]: rows })
    assert.deepEqual(result, { ok: false, issues: [`${key}.${reason}`] })
  }
})
