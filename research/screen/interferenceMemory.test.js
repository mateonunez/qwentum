import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { priceMemory, readMemory } from './interferenceMemory.js'
import { interferenceTrial as trial } from './interferenceProposal.js'
import data from './interference-memory-v1.json' with { type: 'json' }
import audit from './ud-draw-audit-v1.json' with { type: 'json' }

const sha = (path) =>
  createHash('sha256')
    .update(readFileSync(new URL(path, import.meta.url)))
    .digest('hex')

test('P117 pins the aggregate, all four implementations and its offline boundary', () => {
  assert.equal(sha('./' + trial.family + '.json'), trial.archive)
  for (const name of ['memory', 'controls', 'readout', 'study']) {
    const file = 'interference_' + name + '.py'
    assert.equal(sha('./' + file), data.sources[file])
  }
  assert.equal(data.sources['interference_study.py'], trial.implementation)
  assert.equal(trial.supported, false)
  assert.equal(trial.verdict, 'hold')
  const { replay: r, controls: c } = readMemory(data)
  assert.deepEqual(r.ends, [513, 513, 454, 513, 513, 513])
  assert.equal(r.overall.anchors, 2947)
  assert.equal(r.ambiguous.anchors, 889)
  assert.deepEqual(
    r.perPrompt.map((p) => p.gained - p.lost),
    c.signNetByPrompt,
  )
  assert.equal(r.overall.gained - r.overall.lost, 26)
  assert.equal(c.ambiguous.policies.cosine.exact, c.ambiguous.policies.sign.exact)
  assert.deepEqual(
    r.example.donors.map((d) => [d.end, d.agreement, d.matched]),
    [
      [44, 1488, 0],
      [59, 1848, 4],
      [105, 1520, 0],
    ],
  )
})

test('Unobserved or unbalanced ledgers never turn into zero counts or savings', () => {
  assert.equal(readMemory(null), null)
  for (const change of [
    (x) => delete x.controls.ambiguous,
    (x) => delete x.controls.ambiguous.reachable,
    (x) => delete x.readout.policies.fallbackMean.attempts,
    (x) => x.replay.example.donors.reverse(),
    (x) => delete x.controls.lagged.policies.lag4,
    (x) => delete x.readout.policies.positionSum.novelFull,
    (x) => (x.replay.example.donors[1].end = 148),
    (x) => x.replay.early.binaryExact++,
    (x) => x.replay.nonOverlap.binary.histogram[1]++,
    (x) => x.budget[2].text.singles--,
    (x) => (x.budget[1].binary.rejected = null),
    (x) => x.replay.nonOverlap.fullSavedRounds++,
  ]) {
    const copy = structuredClone(data)
    change(copy)
    assert.equal(readMemory(copy), null)
    assert.equal(priceMemory(copy, 1, 1, 0, 0), null)
  }
})

test('Equal-length replay charges each miss and key and compares a stronger abstention policy', () => {
  const base = priceMemory(data, 1, 1, 0, 0)
  assert.equal(base.serial, 2971)
  assert.equal(base.binary, 2271)
  assert.equal(base.best.cost - base.binary, 44)
  assert.equal(base.maxKeyCost, 44 / 2971)
  const expensive = priceMemory(data, 1, 1.5, 0, 0)
  assert.equal(expensive.best.gate, 2)
  assert.equal(expensive.best.cost, 2723)
  assert.equal(expensive.binary, 2881.5)
  assert.equal(priceMemory(data, 2, 1.5, 0, 0).binary, 2708)
  assert.equal(priceMemory(data, 1, 1, 1, 0.01).binary, 2271 + 1142 + 29.71)
  assert.equal(priceMemory(data, 12, 1, 0, 0), null)
  assert.equal(priceMemory(data, 1, 1, NaN, 0), null)
})

test('Forced-branch counterfactuals remain separate, with unknown outcome changes', () => {
  assert.equal(sha('./ud_draw_audit.py'), audit.implementation)
  assert.equal(audit.observations, data.observations)
  assert.equal(audit.gradesChanged, null)
  assert.equal(audit.gradesRewritten, false)
  assert.equal(audit.newGenerations, 0)
  assert.equal(audit.conditional, true)
  for (const row of [audit.natural, audit.fixed]) {
    assert.equal(row.recorded, row.excluded + row.eligible)
    assert.equal(
      row.direct,
      row.rankCounts.reduce((a, b) => a + b, 0),
    )
    for (const k of ['eligible', 'direct', 'bound'])
      assert.equal(
        Object.values(row.byStatus).reduce((a, p) => a + p[k], 0),
        row[k],
      )
  }
  assert.equal(audit.fixed.byStatus.correct.bound, 7)
  assert.equal(audit.stableFixed.allSupportedCorrect, 0)
})
