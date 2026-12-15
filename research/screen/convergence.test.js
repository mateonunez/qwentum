import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { readConvergence } from './convergence.js'
import { convergenceTrial as trial } from './convergenceProposal.js'
import { futureTrials } from './futureProposals.js'
import plan from './convergence-plan-v1.json' with { type: 'json' }
import report from './semantic-convergence-v1.json' with { type: 'json' }
import audit from './ud-draw-audit-v1.json' with { type: 'json' }

const sha = (path) =>
  createHash('sha256')
    .update(readFileSync(new URL(path, import.meta.url)))
    .digest('hex')

test('P118 locks the discovery policy and its complete lineage, separate from P117 and GPQA', () => {
  assert.equal(sha('./convergence-plan-v1.json'), report.plan)
  assert.equal(report.plan, '2bbc8aa84350f0e23d8d48df6c7c3214c0e5d72bd21687e124efd84581e9e5a9')
  assert.equal(sha('./semantic-convergence-v1.json'), trial.archive)
  for (const name of ['convergence.py', 'convergence_contract.py'])
    assert.equal(sha('./' + name), report.sources[name])
  assert.equal(trial.implementation, report.sources['convergence.py'])
  assert.equal(trial.supported, false)
  assert.equal(trial.verdict, 'hold')
  assert.equal(plan.gates.autoPromotion, false)
  assert.equal(plan.ledger.testedConfirmatory, 0)
  assert.equal(audit.observations, report.observations)
  assert.deepEqual(
    plan.ledger.ordered.filter((r) => r.startsWith('P')),
    futureTrials.filter((p) => /^P1(09|1[0-8])$/.test(p.id)).map((p) => p.revision),
  )
  assert.equal(futureTrials.find((p) => p.id === 'P117').goal, 'exact')
  assert.equal(trial.goal, 'speed')
})

test('Six exposed questions are shadow decisions only and unsupported prefixes stay missing', () => {
  const data = readConvergence(plan, report)
  assert.deepEqual(
    [data.calibration.supported, data.calibration.missing, data.calibration.excludedStates],
    [35, 1, 58],
  )
  assert.deepEqual([data.natural, data.ceiling], [18, 72])
  assert.equal(data.calibration.stable, audit.stableFixed.allSupportedCorrect)
  assert.equal(data.same, true)
  assert.deepEqual(
    data.shadow.map((r) => r.first),
    [2, 0, 0, 0],
  )
  assert.equal(data.policies.confidence.differences, 4)
  assert.equal(data.policies.random.exits, 3)
  assert.equal(report.development.semanticAgreement, null)
})

test('H2 only uses paired complete receipts and token savings can reverse after reasoning', () => {
  const { panels } = readConvergence(plan, report)
  const byId = panels.flatMap((p) => p.paired.examples)
  assert.ok(byId.every((e) => e.common))
  for (const [id, n] of Object.entries({ E81: 847, E47: 698, E70: 129, E49: -54 })) {
    assert.equal(byId.find((e) => e.id === id).savedEmitted, n)
  }
  assert.equal(byId.find((e) => e.id === 'E49').h2, 'invalid')
  assert.deepEqual(
    panels.map(({ paired: p }) => [p.n, p.sameWrong, p.unfinishedToCorrect, p.invalidToCorrect]),
    [
      [11, 3, 1, 0],
      [20, 1, 1, 1],
    ],
  )
  for (const { paired: p } of panels) assert.equal(p.wrongToCorrect, 0)
  const missing = structuredClone(report)
  missing.comparator.panels[0].paired = null
  assert.equal(readConvergence(plan, missing).panels[0].paired, null)
})

test('Reader refuses invented branch outcomes, missing records and denominator drift', () => {
  for (const edit of [
    (r) => delete r.development.policies.time,
    (r) => r.development.calibration.supported++,
    (r) => (r.development.calibration.cloneAfterDraw = 0),
    (r) => (r.development.earlyCorrect = 0),
    (r) => delete r.development.measuredTime,
    (r) => r.development.shadow[1].first++,
    (r) => r.comparator.panels[0].paired.original.wrong--,
    (r) => r.comparator.panels[1].paired.loss++,
    (r) => r.comparator.panels[1].paired.unfinishedToCorrect++,
    (r) => r.comparator.panels[1].paired.n--,
    (r) => (r.plan = '0'.repeat(64)),
    (r) => r.newGenerations++,
    (r) => (r.supported = true),
  ]) {
    const changed = structuredClone(report)
    edit(changed)
    assert.equal(readConvergence(plan, changed), null)
  }
})
