import { candidates, clockRoster, family } from './clockFamily.js'
import { digest } from '../../src/home/campaign.js'
import clock from '../../benchmark/redux-clock-v1.json' with { type: 'json' }
import release from '../../benchmark/redux-clock-release-v1.json' with { type: 'json' }
import { clockStudy } from '../../server/researchInbox.js'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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

test('The four-arm clock study keeps Deadline descriptive, checks actual cost and hides interim grades', async (t) => {
  const { plan, submission, trial, first } = await fixture()
  const claim = plan.claims[0]
  Object.assign(plan, { id: clock.id, design: { spec: clock, diagnostic: 'Deadline' } })
  Object.assign(claim.plan, { id: 'H16.3', control: 'FixedClock', setupMs: 0 })
  Object.assign(claim, { source: 'H16.3', openEnded: false })
  trial.id = 'H16.3'
  for (const phase of ['validation', 'repeat']) {
    plan[phase] = groups(phase === 'repeat' ? 1000 : 500, 250)
    for (const lane of ['short', 'long']) {
      const run = trial[phase][lane]
      plan.panels[lane].clocks = { Deadline: clock.caps[lane] - 32, FixedClock: clock.timing[lane].fixed }
      run.setupMs = 0
      const arm = (ms, emitted) => ({
        status: 'correct',
        early: false,
        loop: false,
        ms,
        activeMs: ms - 5,
        emitted,
        reasoning: emitted - 4,
      })
      run.rows = plan[phase].map((item) => ({
        ...item,
        reference: arm(100, 100),
        control: arm(90, 77),
        candidate: arm(65, 70),
        deadline: arm(100, 100),
      }))
    }
  }
  submission.seal = submission.attestation.seal = await freezeConfirmation(plan)
  const target = trial.repeat.long.rows[0]
  const clean = await first()
  assert.equal(clean.reason, 'gpqaOnly')
  assert.equal(clean.tests.at(-1).clock.tokenGap, 10)
  target.deadline.status = 'wrong'
  assert.equal((await first()).p, clean.p)
  assert.equal((await first()).tests.at(-1).clock.totals.deadline.lost, 1)
  target.control.emitted++
  assert.equal((await first()).reason, 'clockCost')
  target.control.emitted--
  trial.repeat.long.rows.forEach((r) => {
    r.reference.activeMs = 62
  })
  assert.equal((await first()).reason, 'activeTime')
  const root = mkdtempSync(join(tmpdir(), 'qw-clock-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const dir = join(root, '.bench-cache', clock.id)
  const save = (path, value) =>
    writeFileSync(join(dir, path + '.json'), JSON.stringify(value), { mode: 0o600 })
  assert.equal(await clockStudy(root), null)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  save('plan', plan)
  save('seal', { seal: submission.seal })
  assert.deepEqual(await clockStudy(root), { state: 'prepared', total: 4000, completed: 0 })
  mkdirSync(join(dir, 'run'), { mode: 0o700 })
  const live = { state: 'running', completed: 3970, digest: submission.seal, updated: Date.now() }
  save('run/live', { ...live, secret: 'private' })
  assert.deepEqual(await clockStudy(root), { state: 'running', total: 4000, completed: 3970 })
  save('run/live', { ...live, updated: 1 })
  assert.equal((await clockStudy(root)).state, 'stale')
  save('run/live', { ...live, state: 'complete', completed: 4000 })
  save('run/review', submission.attestation)
  save('run/trials', submission)
  const finished = await clockStudy(root)
  assert.equal(finished.report.results[0].reason, 'activeTime')
  assert.ok(!JSON.stringify(finished).includes('private'))
  delete target.deadline
  await assert.rejects(first, /budget or time/)
  plan.panels.long.clocks.FixedClock++
  await assert.rejects(freezeConfirmation(plan), /clock design/)
  save('seal', { seal: hash(30) })
  await assert.rejects(clockStudy(root), /seal/)
})

test('Confirmation reuses matched controls once and admits only registered static edits', () => {
  const panel = clockRoster(family.defaults)
  assert.deepEqual(panel.picked, ['H16.3', 'H16.5', 'H29', 'H3'])
  assert.deepEqual(panel.controls, ['Original', 'Deadline', 'FixedClock'])
  assert.equal(panel.trials, 7000)
  assert.equal(Math.round(panel.hours), 114)
  assert.deepEqual(clockRoster(['H29']).controls, ['Original', 'Deadline', 'H16.3'])
  assert.equal(clockRoster(['H16.3']).trials, 4000)
  assert.equal(clockRoster(['H3']).trials, 3000)
  assert.equal(clockRoster(candidates).trials, 17000)
  for (const invalid of [[], null, ['Original'], ['H1', 'H1'], ['H39'], ['H39.1'], ['P119']])
    assert.throws(() => clockRoster(invalid))
})

test('All four confirmation claims share sealed prompts and observations including native time', async t => {
  const {plan, submission, trial, score} = await fixture('speed', 4)
  const {picked, variants, clocks} = clockRoster(family.defaults)
  plan.id = family.id
  plan.registry = submission.attestation.registry = await digest(family)
  plan.design = {spec:family, picked, arms:variants, revision:1, previous:null,
    autoStart:false, autoTransfer:false, implementation:hash(901)}
  const arm = (ms, emitted) => ({
    ms, activeMs:ms-5, emitted, reasoning:emitted-4, status:'correct', early:false, loop:false,
  })
  let seed = 0
  for (const phase of ['validation','repeat']) {
    plan[phase] = groups(phase === 'repeat' ? 1000 : 500, 250).map(r => ({...r, seed:++seed}))
  }
  submission.trials = []
  let receipt = 50
  for (const [i, id] of picked.entries()) {
    const {goal, control, row} = family.members[id]
    const claim = plan.claims[i]
    const implementation = await digest([plan.design.implementation, row])
    Object.assign(claim, {source:id, openEnded:false})
    Object.assign(claim.plan, {id, goal, implementation, control, setupMs:0})
    const data = structuredClone(trial)
    data.id = id
    for (const phase of ['validation','repeat']) for (const lane of ['short','long']) {
      plan.panels[lane].clocks = clocks[lane]
      const rows = plan[phase].map(group => ({
        ...group, reference:arm(100,100), candidate:arm(60,70),
        control:control === 'H16.3' ? arm(60,70) : control === 'Deadline' ? arm(100,100) : arm(90,72),
        ...(control === 'Deadline' ? {} : {deadline:arm(100,100)}),
      }))
      Object.assign(data[phase][lane], {implementation, setupMs:0, receipt:hash(++receipt), rows})
    }
    submission.trials.push(data)
  }
  submission.seal = submission.attestation.seal = await freezeConfirmation(plan)
  const report = await score()
  assert.equal(report.launch, false)
  assert.equal(report.familySize, 4)
  assert.equal(report.results[0].reason, 'gpqaOnly')
  assert.equal(report.results[1].tests[0].clock.tokenGap, null)
  assert.equal(report.results[1].tests[0].clock.totals.deadline, undefined)
  const root = mkdtempSync(join(tmpdir(), 'qw-roster-'))
  t.after(() => rmSync(root, {recursive:true, force:true}))
  const folder = join(root, '.bench-cache', family.id, 'r1')
  mkdirSync(folder, {recursive:true, mode:0o700})
  const save = (name, data) => writeFileSync(join(folder,name+'.json'), JSON.stringify(data), {mode:0o600})
  save('plan', plan)
  save('seal', {seal:submission.seal})
  const view = await clockStudy(root)
  assert.deepEqual(view.picked, picked)
  assert.equal(view.total, 7000)
  assert.equal(view.state, 'prepared')
  assert.equal(JSON.stringify(view).includes('private'), false)
  assert.equal(view.pilot, null)
  const pilot = { id: 'redux-pilot-v1', parent: view.seal, groups:groups(2000,12), trials:168,
    autoStart:false, autoTransfer:false }
  mkdirSync(join(folder,'pilot'), {mode:0o700})
  const writePilot = async body => save('pilot/plan', {...body, seal:await digest(body)})
  await writePilot({...pilot,groups:[plan.repeat[0], ...pilot.groups.slice(1)]})
  await assert.rejects(clockStudy(root), /pilot plan/)
  await writePilot(pilot)
  const prepared = (await clockStudy(root)).pilot
  assert.deepEqual(prepared, {groups:12, total:168, completed:0, state:'prepared'})
  mkdirSync(join(folder,'pilot/run'), {mode:0o700})
  const tick = {digest:await digest(pilot), state:'running', completed:3, updated:Date.now(), private:'private'}
  save('pilot/run/live', tick)
  assert.deepEqual((await clockStudy(root)).pilot, {...prepared, state:'running', completed:3})
  const checks = {parity:true, loops:0, measuredMs:30,
    budgets:{short:{ms:10,gaps:{'H16.3':1}},long:{ms:20,gaps:{'H16.3':-2}}}}
  save('pilot/run/live', {...tick,state:'complete',completed:168,checks})
  assert.deepEqual((await clockStudy(root)).pilot, {...prepared, state:'complete', completed:168,checks})
  save('pilot/run/live', {...tick,state:'complete',completed:168,checks:{...checks,measuredMs:29}})
  await assert.rejects(clockStudy(root), /pilot checks/)
  save('pilot/run/live', {...tick,state:'complete',completed:168,checks})
  mkdirSync(join(folder,'../run'), {mode:0o700})
  save('../run/live',{digest:view.seal, state:'complete', completed:view.total, updated:Date.now()})
  save('../run/review',submission.attestation)
  save('../run/trials',submission)
  const complete = await clockStudy(root)
  assert.equal(complete.report.results[1].diagnostic.endpoint,'recovery')
  assert.equal(complete.report.results[0].reason,'gpqaOnly')
  assert.equal(JSON.stringify(complete).includes(pilot.groups[0].group),false)

  // A separate question freeze must never borrow the parent's progress or reveal the new groups.
  mkdirSync(join(folder,'reviewed'), {mode:0o700})
  const updated = structuredClone(plan)
  const old = updated.validation[0]
  const fresh = {...groups(3000,1)[0],seed:3000}
  updated.validation[0] = fresh
  updated.exposed.push(old, ...pilot.groups)
  const selection = {parent:view.seal, pilot:tick.digest, retired:[old.group],
    reviews:{[fresh.group]:[true,true,true]}}
  updated.design.revision = 2
  updated.design.previous = view.seal
  updated.design.panelReview = {digest:await digest(selection), pilot:tick.digest, reviewed:1,
    retired:await digest(selection.retired), replaced:1}
  save('reviewed/selection',selection)
  save('reviewed/plan',updated)
  save('reviewed/seal',{seal:await freezeConfirmation(updated)})
  await assert.rejects(clockStudy(root), /clock progress/)
  rmSync(join(folder,'../run'),{recursive:true})
  const staged = await clockStudy(root)
  assert.deepEqual(staged.panel,{revision:2,reviewed:1,validation:1,repeat:0})
  assert.deepEqual(staged.pilot,complete.pilot)
  assert.equal(staged.state,'prepared')
  assert.equal(JSON.stringify(staged).includes(fresh.group),false)
  mkdirSync(join(folder,'../run'),{mode:0o700})
  save('../run/live',{digest:staged.seal,state:'running',completed:1,updated:Date.now()})
  const approval = {seal:staged.seal, registry:updated.registry, exposure:updated.exposure,
    pilot:tick.digest, pilotChain:hash(987), signer:'F'.repeat(40), digest:hash(990), operator:await digest(release)}
  save('../run/review',approval)
  await assert.rejects(clockStudy(root), /confirmation admission/)
  save('pilot/run/live',{...tick,state:'complete',completed:168,checks,chain:approval.pilotChain})
  const active = await clockStudy(root)
  assert.equal(active.completed,1)
  assert.equal(JSON.stringify(active).includes(approval.signer),false)
  save('../run/review',{...approval,seal:view.seal})
  await assert.rejects(clockStudy(root), /confirmation admission/)
  rmSync(join(folder,'../run'),{recursive:true})
  save('reviewed/selection',{...selection, reviews:{[fresh.group]:[true,false,true]}})
  await assert.rejects(clockStudy(root), /reviewed panel/)
  rmSync(join(folder,'reviewed'),{recursive:true})

  const first = submission.trials[2].validation.short.rows[0]
  first.control.activeMs++
  await assert.rejects(score(), /shared observation/)
  first.control.activeMs--
  submission.trials[1].validation.short.rows[0].deadline = first.deadline
  await assert.rejects(score(), /duplicate deadline/)
  plan.claims[1].plan.control = 'FixedClock'
  await assert.rejects(freezeConfirmation(plan), /candidate or control/)
  plan.claims[1].plan.control = 'Deadline'
  plan.panels.short.clocks = {...clocks.short, FixedClock:337}
  await assert.rejects(freezeConfirmation(plan), /roster or clocks/)
  save('plan', plan)
  await assert.rejects(clockStudy(root))
})
