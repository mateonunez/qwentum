import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { confirmationCost, confirmFamily, freezeConfirmation } from './confirmation.js'

const hash = (n) => n.toString(16).padStart(64, '0')
test('planning counts all claims for Holm, only measured claims for unshared trial costs', () => {
  assert.deepEqual(confirmationCost(1), { pairs: 80, generations: 240, minWins: 5 })
  assert.deepEqual(confirmationCost(300, 2), { pairs: 80, generations: 480, minWins: 13 })
  for (const [family, count] of [
    [0, 0],
    [1, 2],
    [301, 2],
    [1, 0],
    [1.5, 1],
  ]) {
    assert.throws(() => confirmationCost(family, count))
  }
})
const groups = (offset, n = 20) =>
  Array.from({ length: n }, (_, i) => ({ id: 'private' + (offset + i), group: hash(offset + i) }))

// Synthetic documents only. No campaign, receipt or identity here is real.
async function fixture(goal = 'speed', size = 1) {
  const claims = Array.from({ length: size }, (_, i) => ({
    revision: 'Rev' + i,
    parents: ['P1'],
    source: 'P1',
    discovery: hash(1),
    screen: hash(2),
    environment: hash(3),
    prediction: 'Beat both arms',
    falsifier: 'One lost answer',
    openEnded: true,
    targets: ['terminal'],
    plan: {
      version: 1,
      id: 'Arm' + i,
      family: 'other',
      ablation: 'without-feature',
      goal,
      reference: 'Original',
      control: 'Simple',
      implementation: hash(1000 + i),
      fit: ['private100'],
      supported: true,
      split: 'fresh',
      cost: 'native',
      setupMs: 2000,
    },
  }))
  const plan = {
    version: 3,
    id: 'Example',
    claims,
    registry: hash(30),
    exposure: hash(31),
    exposed: groups(100),
    validation: groups(200),
    repeat: groups(300),
    panels: { short: { cap: 1024, protocol: hash(11) }, long: { cap: 4096, protocol: hash(12) } },
  }
  const arm = (ms, emitted, status) => ({
    ms,
    emitted,
    reasoning: emitted - 10,
    status,
    early: false,
    loop: false,
    ...(goal === 'exact' ? { ended: true, sequence: hash(27), stop: 'eos', choice: 'A' } : {}),
  })
  const run = (phase, lane, receipt) => ({
    cost: 'native',
    split: 'fresh',
    implementation: claims[0].plan.implementation,
    environment: claims[0].environment,
    protocol: plan.panels[lane].protocol,
    receipt: hash(receipt),
    setupMs: 1000,
    rows: plan[phase].map(({ id, group }, i) => ({
      id,
      group,
      reference: arm(100, 100, goal === 'quality' ? 'wrong' : 'correct'),
      control: arm(95, 100, goal === 'quality' ? 'wrong' : 'correct'),
      candidate: arm(60 + i / 2, goal === 'exact' ? 100 : 75, 'correct'),
    })),
  })
  const trial = {
    id: 'Arm0',
    validation: { short: run('validation', 'short', 4), long: run('validation', 'long', 5) },
    repeat: { short: run('repeat', 'short', 6), long: run('repeat', 'long', 7) },
  }
  const seal = await freezeConfirmation(plan)
  const attestation = { seal, registry: plan.registry, exposure: plan.exposure, digest: hash(8) }
  const submission = { seal, attestation, trials: [trial] }
  const score = () => confirmFamily(plan, submission)
  const first = async () => (await score()).results[0]
  return { plan, submission, trial, score, first }
}

test('one locked family covers 300 searched claims and neither budgets nor repeats multiply signs', async () => {
  const { plan, score } = await fixture('speed', 300)
  const report = await score()
  const [yes, missing] = report.results
  assert.equal(report.launch, false)
  assert.equal(report.results.length, 300)
  assert.equal(yes.outcome, 'review')
  assert.deepEqual(yes.review, ['terminal'])
  assert.equal(yes.tests.length, 4)
  assert.ok(Math.abs(yes.adjusted - 300 / 2 ** 20) < 1e-12)
  assert.equal(missing.p, null)
  assert.equal(missing.adjusted, null)
  assert.equal(missing.outcome, 'inconclusive')
  assert.deepEqual(missing.review, [])
  assert.ok(!JSON.stringify(report).includes('private'))
  plan.claims.pop()
  await assert.rejects(score(), /seal/)
})

test('exposure and fit aliases, support, caps and minimum sample size are checked before freezing', async () => {
  const { plan } = await fixture()
  for (const [change, message] of [
    [
      (p) => {
        delete p.exposure
      },
      /digests/,
    ],
    [
      (p) => {
        p.registry = p.exposure
      },
      /digests/,
    ],
    [
      (p) => {
        p.repeat[0].group = p.validation[1].group
      },
      /exposure/,
    ],
    [
      (p) => {
        p.repeat[0].id = 'E32'
      },
      /exposure/,
    ],
    [
      (p) => {
        p.claims[0].plan.fit.push('unlisted')
      },
      /fit exposure/,
    ],
    [
      (p) => {
        p.claims[0].plan.supported = false
      },
      /runtime/,
    ],
    [
      (p) => {
        p.panels.short.cap = 900
      },
      /budget/,
    ],
    [
      (p) => {
        p.panels.long.protocol = p.panels.short.protocol
      },
      /budget/,
    ],
    [
      (p) => {
        p.claims[0].plan.control = 'original'
      },
      /duplicate/,
    ],
    [
      (p) => {
        p.validation.pop()
      },
      /coverage/,
    ],
  ]) {
    const copy = structuredClone(plan)
    change(copy)
    await assert.rejects(freezeConfirmation(copy), message)
  }
  const oversized = structuredClone(plan)
  oversized.claims = Array(301).fill(plan.claims[0])
  await assert.rejects(freezeConfirmation(oversized), /claims/)
})

test('claims can share Original but require distinct implementations and receipts across the ledger', async () => {
  const { plan, submission, trial, score } = await fixture('speed', 2)
  const next = structuredClone(trial)
  submission.trials.push(next)
  next.id = 'Arm1'
  for (const phase of [next.validation, next.repeat]) {
    for (const run of [phase.short, phase.long]) run.implementation = plan.claims[1].plan.implementation
  }
  await assert.rejects(score(), /receipt/)
  let receipt = 700
  for (const phase of [next.validation, next.repeat]) {
    for (const run of [phase.short, phase.long]) run.receipt = hash(receipt++)
  }
  assert.deepEqual(
    (await score()).results.map((r) => r.outcome),
    ['review', 'review'],
  )
  next.repeat.short.rows[0].reference.status = 'wrong'
  await assert.rejects(score(), /shared observation/)
  plan.claims[1].plan.implementation = plan.claims[0].plan.implementation
  await assert.rejects(freezeConfirmation(plan), /duplicate/)
})

test('receipts, linked identities and local records cannot be silently swapped', async () => {
  const { plan, submission } = await fixture()
  for (const [change, message] of [
    [
      (s) => {
        delete s.attestation
      },
      /attestation/,
    ],
    [
      (s) => {
        s.attestation.registry = hash(0)
      },
      /attestation/,
    ],
    [
      (s) => {
        s.attestation.exposure = hash(1)
      },
      /attestation/,
    ],
    [
      (s) => {
        s.attestation.seal = hash(2)
      },
      /attestation/,
    ],
    [
      (s) => {
        s.trials[0].repeat.short.receipt = s.trials[0].validation.short.receipt
      },
      /receipt/,
    ],
    [
      (s) => {
        s.trials[0].repeat.short.cost = 'model'
      },
      /measurement/,
    ],
    [
      (s) => {
        s.trials[0].repeat.long.environment = hash(0)
      },
      /identity/,
    ],
    [
      (s) => {
        s.trials[0].repeat.long.setupMs = 3000
      },
      /setup/,
    ],
    [
      (s) => {
        s.trials[0].repeat.short.rows[0].group = hash(0)
      },
      /group/,
    ],
    [
      (s) => {
        s.trials[0].repeat.short.rows[0].control.emitted = 1025
      },
      /budget/,
    ],
    [
      (s) => {
        s.trials[0].repeat.long.rows[0].candidate.emitted = 0
      },
      /budget/,
    ],
    [
      (s) => {
        s.trials[0].repeat.short.rows[0].candidate.ms = 0
      },
      /time/,
    ],
    [
      (s) => {
        delete s.trials[0].repeat.short.rows[0].candidate.early
      },
      /flags/,
    ],
    [
      (s) => {
        s.trials.push({ id: 'Added' })
      },
      /declared/,
    ],
  ]) {
    const copy = structuredClone(submission)
    change(copy)
    await assert.rejects(confirmFamily(plan, copy), message)
  }
})

test('one unmatched row means incomplete, and even a single new error survives net cancellation', async () => {
  const { trial, first } = await fixture()
  const { rows } = trial.repeat.long
  const last = rows.pop()
  const partial = await first()
  assert.equal(partial.reason, 'incomplete')
  assert.equal(partial.tests.at(-1).observed, 19)
  rows.push(last)
  rows[0].reference.status = rows[0].control.status = 'unfinished'
  rows[0].candidate.status = 'wrong'
  rows[1].reference.status = rows[1].control.status = 'wrong'
  const result = await first()
  assert.equal(result.outcome, 'rejected')
  assert.equal(result.tests.at(-1).main.wrong, 0)
  assert.equal(result.tests.at(-1).main.newWrong, 1)
  assert.deepEqual(result.review, [])
})

test('early exits and early errors remain visible, including systematic early errors on the repeat', async () => {
  const { trial, first } = await fixture('speed')
  const { rows } = trial.repeat.long
  for (const row of rows) {
    row.candidate.early = true
    row.reference.status = row.candidate.status = row.control.status = 'wrong'
  }
  const result = await first()
  assert.equal(result.outcome, 'rejected')
  assert.equal(result.tests.at(-1).main.early, 20)
  assert.equal(result.tests.at(-1).main.earlyErrors, 20)
  assert.equal(result.tests.at(-1).versus.earlyErrors, 20)
})

test('speed needs reasoning savings, no loops and active savings after setup', async () => {
  const { trial, first } = await fixture()
  const { rows } = trial.validation.short
  rows[0].candidate.loop = true
  assert.equal((await first()).reason, 'loop')
  rows[0].candidate.loop = false
  for (const r of rows) r.reference.reasoning = 66
  assert.equal((await first()).reason, 'reasoning')
  for (const r of rows) {
    r.reference.reasoning = 90
    r.candidate.ms = 90
  }
  const report = await first()
  assert.equal(report.tests[0].main.time, 9)
  assert.equal(report.reason, 'time')
})

test('a tied control isolates the mechanism and exact streams require complete, matched stops', async () => {
  const { trial, first } = await fixture('exact')
  assert.equal((await first()).outcome, 'review')
  const { rows } = trial.repeat.short
  rows[0].candidate.ended = false
  await assert.rejects(first(), /stop/)
  rows[0].candidate.ended = true
  rows[0].candidate.stop = 'other-eos'
  assert.equal((await first()).reason, 'stop')
  rows[0].candidate.stop = 'eos'
  delete rows[0].control.choice
  await assert.rejects(first(), /choice/)
  rows[0].control.choice = 'B'
  assert.equal((await first()).reason, 'sequence')
  rows[0].control.choice = 'A'
  delete rows[0].candidate.sequence
  await assert.rejects(first(), /sequence/)
  rows[0].candidate.sequence = hash(0)
  assert.equal((await first()).reason, 'sequence')
  rows[0].candidate.sequence = hash(27)
  for (const row of rows) row.control.ms = row.candidate.ms + 1
  assert.equal((await first()).outcome, 'isolated')
})

test('quality takes the weakest comparison, counting only explicit fixes, and blocks nontransferable ideas', async () => {
  const { trial, first, plan, submission } = await fixture('quality')
  const { rows } = trial.repeat.long
  for (const row of rows.slice(2)) row.control.status = 'invalid'
  const uncertain = await first()
  assert.equal(uncertain.outcome, 'inconclusive')
  assert.equal(uncertain.reason, 'uncertain')
  assert.ok(Math.abs(uncertain.p - 1 / 4) < 1e-12)
  for (const row of rows) row.control.status = 'wrong'
  assert.equal((await first()).outcome, 'review')
  plan.claims[0].openEnded = false
  submission.seal = await freezeConfirmation(plan)
  submission.attestation.seal = submission.seal
  const result = await first()
  assert.equal(result.reason, 'gpqaOnly')
  assert.deepEqual(result.review, [])
})

test('CLI reads local files only and never echoes private inputs, including malformed JSON', async (t) => {
  const { plan, submission } = await fixture()
  const dir = mkdtempSync(join(tmpdir(), 'confirmation-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const script = fileURLToPath(new URL('../../scripts/confirm.mjs', import.meta.url))
  const call = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' })
  writeFileSync(join(dir, 'plan.json'), JSON.stringify(plan))
  writeFileSync(join(dir, 'rows.json'), JSON.stringify(submission))
  assert.equal(call('freeze', 'plan.json').stdout.trim(), submission.seal)
  const report = call('score', 'plan.json', 'rows.json')
  assert.equal(JSON.parse(report.stdout).results[0].outcome, 'review')
  assert.ok(!report.stdout.includes('private'))
  assert.equal(call('freeze', 'https://example.invalid').status, 1)
  writeFileSync(join(dir, 'plan.json'), 'private')
  const error = call('freeze', 'plan.json')
  assert.equal(error.status, 1)
  assert.ok(!error.stderr.includes('private'))
})
