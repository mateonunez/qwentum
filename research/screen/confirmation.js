// Review only. A digest binds data. Receipt authenticity, exposure completeness
// and the timing of the independent freeze attestation need an external audit.
import { digest as stamp, holm, sealCampaign } from '../../src/home/campaign.js'
import { evaluate, policy, signTail } from './evaluate.js'
import { checkExposure } from './exposure.mjs'
import { clockRoster, family as registry, phaseSize, study as clock } from './clockFamily.js'

export const confirmationPolicy = Object.freeze({
  version: 3,
  minGroups: 20,
  maxClaims: 300,
  caps: Object.freeze({ short: 1024, long: 4096 }),
  method: 'holm-max-sign-disjoint-v3',
})

// Planning only. Best possible one-sided sign test has no losses. The first
// Holm threshold is the strictest one. It is not a power calculation.
export function confirmationCost(familySize, measured = 1) {
  const { maxClaims, minGroups, caps } = confirmationPolicy
  if (
    !Number.isInteger(familySize) ||
    !Number.isInteger(measured) ||
    familySize < 1 ||
    familySize > maxClaims ||
    measured < 1 ||
    measured > familySize
  )
    throw Error('Invalid family size')
  const pairs = minGroups * 2 * Object.keys(caps).length
  return {
    pairs,
    generations: 3 * measured * pairs,
    minWins: Math.ceil(Math.log2(familySize / policy.alpha)),
  }
}
const phases = ['validation', 'repeat']
const budgets = Object.keys(confirmationPolicy.caps)
const digest = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
function requireField(test, field) {
  if (!test) throw Error('Invalid or missing ' + field)
}

export async function freezeConfirmation(manifest) {
  requireField(manifest?.version === confirmationPolicy.version, 'confirmation version')
  requireField(
    digest(manifest.registry) && digest(manifest.exposure) && manifest.registry !== manifest.exposure,
    'registry and exposure digests',
  )
  const exposure = checkExposure(manifest)
  requireField(exposure.ok, 'exposure ledger (' + exposure.issues.join(', ') + ')')
  if (manifest.id === registry.id) {
    const design = manifest.design
    const roster = clockRoster(design?.picked)
    const ordered = (a, b) => Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i])
    const environment = manifest.claims?.[0]?.environment
    const seeds = new Set()
    requireField(
      manifest.registry === await stamp(registry) && manifest.registry === await stamp(design.spec) &&
      digest(design.implementation) && design.autoStart === false && design.autoTransfer === false &&
      Number.isSafeInteger(design.revision) && design.revision >= 1 &&
      (design.revision === 1 ? design.previous === null : digest(design.previous)) &&
      ordered(design.picked, roster.picked) && ordered(design.arms, roster.variants) &&
      Array.isArray(manifest.claims) && manifest.claims.length === roster.picked.length &&
      phases.every(p => manifest[p].length === phaseSize && manifest[p].every(({seed}) =>
        Number.isSafeInteger(seed) && seed > 0 && seed < 0xffffffff && !seeds.has(seed) && seeds.add(seed))) &&
      budgets.every(lane => {
        const actual = manifest.panels?.[lane]?.clocks, expected = roster.clocks[lane]
        return actual && Object.keys(actual).length === Object.keys(expected).length &&
          Object.keys(expected).every(arm => actual[arm] === expected[arm])
      }),
      'confirmation roster or clocks',
    )
    for (const [i, id] of roster.picked.entries()) {
      const item = registry.members[id]
      const claim = manifest.claims[i]
      const {plan} = claim
      requireField(
        claim.source === id && claim.environment === environment && claim.openEnded === false &&
        plan?.id === id && plan.goal === item.goal && plan.reference === 'Original' &&
        plan.control === item.control && plan.setupMs === 0 && plan.supported === true &&
        plan.implementation === await stamp([design.implementation, item.row]),
        'confirmation candidate or control',
      )
    }
  } else if (manifest.id === clock.id) {
    const claim = manifest.claims?.[0]
    requireField(
      manifest.claims?.length === 1 &&
        claim?.plan?.goal === 'speed' &&
        claim.plan.reference === 'Original' &&
        claim.plan.control === 'FixedClock' &&
        claim.plan.id === 'H16.3' &&
        claim.openEnded === false &&
        claim.plan.setupMs === 0 &&
        manifest.design?.diagnostic === 'Deadline' &&
        manifest.design.spec?.costTolerancePercent === clock.costTolerancePercent &&
        phases.every(
          (p) => manifest[p].length === clock.eachPhasePerSubject * Object.keys(clock.sources).length,
        ) &&
        budgets.every(
          (b) =>
            manifest.panels?.[b]?.clocks?.Deadline === clock.caps[b] - clock.reserve &&
            manifest.panels[b].clocks.FixedClock === clock.timing[b].fixed,
        ),
      'clock design',
    )
  }
  requireField(
    phases.every((p) => manifest[p].length >= confirmationPolicy.minGroups),
    'coverage',
  )
  const seen = new Set(manifest.exposed.map((x) => x.id))
  requireField(
    Array.isArray(manifest.claims) && manifest.claims.length <= confirmationPolicy.maxClaims,
    'claims',
  )
  const names = new Set(),
    revisions = new Set()
  for (const { plan, revision, parents } of manifest.claims) {
    requireField(plan?.supported === true, 'runtime')
    const [arm, reference, control] = [plan.id, plan.reference, plan.control].map((x) =>
      String(x).toLowerCase(),
    )
    const id = String(revision).toLowerCase()
    requireField(
      new Set([arm, reference, control]).size === 3 &&
        !names.has(arm) &&
        !revisions.has(id) &&
        Array.isArray(parents) &&
        !parents.some((p) => String(p).toLowerCase() === id),
      'duplicate arm or revision',
    )
    names.add(arm)
    revisions.add(id)
    requireField(Array.isArray(plan.fit) && plan.fit.every((id) => seen.has(id)), 'fit exposure')
  }
  // Reuse the v2 lineage, implementation and family checks. The canonical
  // seal also binds v3's complete group ledger, policy and both budgets.
  const panels = {}
  for (const lane of budgets) {
    const panel = manifest.panels?.[lane]
    requireField(panel?.cap === confirmationPolicy.caps[lane] && !('questions' in panel), 'budget')
    panels[lane] = { ...panel, questions: manifest.validation.map((x) => x.id) }
  }
  requireField(panels.short.protocol !== panels.long.protocol, 'distinct budget protocols')
  return sealCampaign({
    version: 2,
    id: manifest.id,
    claims: manifest.claims,
    panels,
    exposed: [...seen],
    confirmation: { manifest, policy: confirmationPolicy },
  })
}

function transitions(rows, arm) {
  const added = (status) =>
    rows.filter((r) => r[arm].status !== status && r.candidate.status === status).length
  return {
    newWrong: added('wrong'),
    newInvalid: added('invalid'),
    newUnfinished: added('unfinished'),
  }
}

function comparison(metrics, rows, arm, goal) {
  const result = { ...metrics, ...transitions(rows, arm) }
  if (goal !== 'exact') result.changed = null
  // Recoveries of invalid or unfinished answers never count as explicit fixes.
  if (goal === 'quality') {
    result.wins = result.fixes
    result.p = signTail(result.fixes, result.lost)
  }
  return result
}

// Deadline contributes a sign only when it is the registered primary control.
function clockMetrics(rows, issues, plan) {
  const outcomes = ['correct', 'wrong', 'invalid', 'unfinished']
  const totals = {}
  for (const role of ['reference', 'deadline', 'control', 'candidate']) {
    if (role === 'deadline' && plan.control === 'Deadline') continue
    const a = rows.map((r) => r[role])
    const sum = (field) => a.reduce((n, r) => n + r[field], 0)
    const count = (test) => a.filter((v, i) => test(v.status, rows[i].reference.status)).length
    totals[role] = {
      ...Object.fromEntries(outcomes.map((key) => [key, count((v) => v === key)])),
      fixes: count((v, old) => v === 'correct' && old === 'wrong'),
      fromInvalid: count((v, old) => v === 'correct' && old === 'invalid'),
      fromUnfinished: count((v, old) => v === 'correct' && old === 'unfinished'),
      lost: count((v, old) => v !== 'correct' && old === 'correct'),
      emitted: sum('emitted'),
      reasoning: sum('reasoning'),
      ms: sum('ms'),
      activeMs: sum('activeMs'),
      loops: a.filter((r) => r.loop).length,
      early: a.filter((r) => r.early).length,
    }
  }
  const { control, reference, candidate } = totals
  if (plan.goal !== 'speed') return { totals, tokenGap: null }
  const delta = 100 * (control.emitted - candidate.emitted)
  if (Math.abs(delta) > clock.costTolerancePercent * candidate.emitted) issues.push('clockCost')
  const retained = rows.filter((r) => r.reference.status === 'correct' && r.candidate.status === 'correct')
  if (
    100 * candidate.activeMs > (100 - policy.minTime) * reference.activeMs ||
    retained.reduce((n, r) => n + r.reference.activeMs - r.candidate.activeMs, 0) <= 0
  )
    issues.push('activeTime')
  return { totals, tokenGap: delta / candidate.emitted }
}

function assess(manifest, claim, phase, lane, run, receipts, shared) {
  const panel = manifest.panels[lane]
  const groups = new Map(manifest[phase].map(({ id, group }) => [id, group]))
  const test = { phase, lane, expected: groups.size }
  const incomplete = (observed) => ({ ...test, observed, issues: ['incomplete'], p: null })
  if (run === undefined) return incomplete(0)
  const { plan } = claim
  requireField(run?.split === 'fresh' && run.cost === 'native', 'measurement')
  requireField(
    run.environment === claim.environment &&
      run.implementation === plan.implementation &&
      run.protocol === panel.protocol,
    'run identity',
  )
  requireField(digest(run.receipt) && !receipts.has(run.receipt), 'distinct receipt')
  receipts.add(run.receipt)
  requireField(
    Number.isFinite(run.setupMs) &&
      run.setupMs >= 0 &&
      run.setupMs <= plan.setupMs &&
      run.setupMs <= Number.MAX_SAFE_INTEGER,
    'setup',
  )
  requireField(Array.isArray(run.rows), 'observations')

  const grouped = manifest.id === registry.id
  const clocks = manifest.id === clock.id || grouped
  const rows = run.rows.map(({ id, group, reference, control, candidate, deadline }) => {
    requireField(groups.has(id) && groups.get(id) === group, 'question group')
    if (grouped && plan.control === 'Deadline') requireField(deadline === undefined, 'duplicate deadline')
    for (const [name, arm] of [
      [plan.reference, reference],
      [plan.control, control],
      [plan.id, candidate],
      ...(clocks && plan.control !== 'Deadline' ? [['Deadline', deadline]] : []),
    ]) {
      requireField(
        arm?.emitted > 0 &&
          arm.emitted <= panel.cap &&
          Number.isFinite(arm.ms) &&
          arm.ms > 0 &&
          arm.ms <= Number.MAX_SAFE_INTEGER,
        'budget or time',
      )
      requireField(typeof arm.early === 'boolean' && typeof arm.loop === 'boolean', 'early and loop flags')
      if (clocks)
        requireField(
          ['correct', 'wrong', 'invalid', 'unfinished'].includes(arm.status) &&
            Number.isSafeInteger(arm.emitted) &&
            Number.isSafeInteger(arm.reasoning) &&
            arm.reasoning >= 0 &&
            arm.reasoning <= arm.emitted &&
            Number.isFinite(arm.activeMs) &&
            arm.activeMs > 0 &&
            arm.activeMs <= arm.ms,
          'clock observation',
        )
      // One sampling identity per protocol and group. Repeat timing can differ.
      const key = [run.environment, run.protocol, group, name.toLowerCase()].join('/')
      const identity = JSON.stringify([arm.status, arm.reasoning, arm.emitted, arm.early, arm.loop,
        ...(grouped ? [arm.ms,arm.activeMs] : [])])
      const old = shared.get(key)
      const stream = plan.goal === 'exact' ? JSON.stringify([arm.sequence, arm.stop, arm.choice]) : null
      requireField(
        !old || (old.identity === identity && (!old.stream || !stream || old.stream === stream)),
        'shared observation',
      )
      if (!old || stream) shared.set(key, { identity, stream })
      if (plan.goal === 'exact') {
        requireField(
          arm.ended === true &&
            typeof arm.stop === 'string' &&
            /^[A-Za-z0-9][A-Za-z0-9._+-]{0,62}$/.test(arm.stop),
          'complete stop',
        )
        const graded = arm.status === 'correct' || arm.status === 'wrong'
        requireField(graded ? ['A', 'B', 'C', 'D'].includes(arm.choice) : arm.choice === null, 'choice')
      }
    }
    // Recorded active ms include reads, verification and rollback. Charge
    // setup once over the declared horizon, including in the sign test.
    const ms = candidate.ms + run.setupMs / policy.requests
    return { id, reference, control, deadline, candidate: { ...candidate, ms } }
  })
  const score = evaluate(
    { ...plan, protocol: panel.protocol, questions: [...groups.keys()], setupMs: 0 },
    rows,
    { sealed: true },
  )
  if (!score.main) return incomplete(rows.length)
  const main = comparison(score.main, rows, 'reference', plan.goal)
  const versus = comparison(score.versus, rows, 'control', plan.goal)
  const issues = []
  // The discovery screen's fixed multiplier does not enter confirmation.
  if (!['passed', 'uncertain'].includes(score.reason)) issues.push(score.reason)
  const loops = rows.filter((r) => r.candidate.loop).length
  if (loops) issues.push('loop')
  if (
    plan.goal === 'exact' &&
    rows.some((r) => r.candidate.stop !== r.control.stop || r.candidate.stop !== r.reference.stop)
  )
    issues.push('stop')
  if ([main, versus].some((m) => m.newWrong || m.newInvalid || m.newUnfinished)) issues.push('newErrors')
  if (plan.goal === 'speed' && (main.reasoning === null || main.reasoning < policy.minTokens))
    issues.push('reasoning')
  if (clocks) test.clock = clockMetrics(rows, issues, plan)
  return {
    ...test,
    observed: rows.length,
    setupMs: run.setupMs,
    loops,
    main,
    versus,
    issues,
    p: Math.max(main.p, versus.p),
  }
}

function decision(result, adjusted) {
  const issues = result.tests.flatMap((t) => t.issues)
  const reason = issues.find((r) => !['incomplete', 'single', 'control', 'clockCost'].includes(r))
  if (reason) return { outcome: 'rejected', reason }
  if (issues.includes('incomplete')) return { outcome: 'inconclusive', reason: 'incomplete' }
  if (issues.includes('clockCost')) return { outcome: 'inconclusive', reason: 'clockCost' }
  if (issues.includes('control')) return { outcome: 'isolated', reason: 'control' }
  if (issues.includes('single')) return { outcome: 'inconclusive', reason: 'single' }
  if (adjusted > policy.alpha) return { outcome: 'inconclusive', reason: 'uncertain' }
  if (!result.openEnded) return { outcome: 'isolated', reason: 'gpqaOnly' }
  return { outcome: 'review', reason: 'passed' }
}

// Each question contributes at most one sign per test. The two budgets
// within a phase reuse groups, never pool them. Only phases are disjoint.
export async function confirmFamily(family, submission) {
  const manifest = structuredClone(family)
  const seal = await freezeConfirmation(manifest)
  requireField(submission?.seal === seal, 'seal')
  const { attestation } = submission
  const receipts = new Set([seal, manifest.registry, manifest.exposure])
  requireField(
    attestation?.seal === seal &&
      attestation.registry === manifest.registry &&
      attestation.exposure === manifest.exposure &&
      digest(attestation.digest) &&
      !receipts.has(attestation.digest),
    'attestation',
  )
  receipts.add(attestation.digest)
  requireField(Array.isArray(submission.trials), 'trials')
  const trials = new Map(submission.trials.map((t) => [t.id, t]))
  const shared = new Map()
  requireField(trials.size === submission.trials.length, 'unique trial')
  const results = manifest.claims.map((claim) => {
    const { id, goal } = claim.plan
    const trial = trials.get(id)
    trials.delete(id)
    const tests = phases.flatMap((phase) =>
      budgets.map((lane) => assess(manifest, claim, phase, lane, trial?.[phase]?.[lane], receipts, shared)),
    )
    const p = tests.every((t) => t.p !== null) ? Math.max(...tests.map((t) => t.p)) : null
    return {
      id,
      goal,
      source: claim.source,
      revision: claim.revision,
      openEnded: claim.openEnded,
      reference: claim.plan.reference,
      control: claim.plan.control,
      tests,
      p,
    }
  })
  requireField(!trials.size, 'declared trial')
  // Keep the entire sealed family, including unobserved claims. The neutral
  // value for Holm is internal only. Missing measurements stay null.
  const adjusted = holm(results.map((r) => r.p ?? 1))
  return {
    version: confirmationPolicy.version,
    id: manifest.id,
    seal,
    attestation: attestation.digest,
    registry: manifest.registry,
    exposure: manifest.exposure,
    familySize: results.length,
    alpha: policy.alpha,
    launch: false,
    results: results.map((r, i) => {
      const verdict = decision(r, adjusted[i])
      return {
        ...r,
        ...verdict,
        adjusted: r.p === null ? null : adjusted[i],
        review: verdict.outcome === 'review' ? manifest.claims[i].targets : [],
      }
    }),
  }
}
