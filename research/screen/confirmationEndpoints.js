// Descriptive Redux v2 diagnostics. Only confirmFamily decides the sealed claims.
import { family, phaseSize, study } from './clockFamily.js'
import { confirmationCost } from './confirmation.js'
import { paired, policy, signTail } from './evaluate.js'

export function endpointFor(id) {
  if (id === 'H16.5') return 'recovery'
  if (id === 'H29') return 'correction'
  if (id === 'H3') return 'preservation'
  return family.members[id]?.goal === 'speed' ? 'efficiency' : null
}

// Hold the Original subgroup fixed. A control may recover a different set of questions.
function focus(rows, endpoint) {
  if (endpoint === 'efficiency') return null
  const statuses = {
    recovery: ['invalid', 'unfinished'],
    correction: ['wrong'],
    preservation: ['correct'],
  }[endpoint]
  const subset = rows.filter(r => statuses.includes(r.reference.status))
  const count = (a, b) => subset.filter(r =>
    (r.candidate.status === 'correct') === a && (r.control.status === 'correct') === b).length
  const candidateOnly = count(true, false)
  const controlOnly = count(false, true)
  return {
    eligible: subset.length, both: count(true, true), candidateOnly, controlOnly, neither: count(false, false),
    dropBestNet: subset.length ? candidateOnly - controlOnly - Number(candidateOnly > 0) : null,
    p: endpoint === 'recovery' && subset.length ? signTail(candidateOnly, controlOnly) : null,
  }
}

// A secondary recovery signal cannot repair a failed explicit-correction claim.
function recoverySignal(tests, claims) {
  if (tests.some(t => t.focus.p === null)) return { p: null, adjusted: null, status: 'insufficient' }
  const p = Math.max(...tests.map(t => t.focus.p))
  const adjusted = Math.min(1, p * claims)
  const regression = m => m.lost || m.newWrong || m.newInvalid || m.newUnfinished || m.earlyErrors || m.loops
  let status = 'signal'
  if (tests.some(t => regression(t.main) || regression(t.versus))) status = 'regression'
  else if (tests.some(t => t.focus.candidateOnly <= t.focus.controlOnly)) status = 'control'
  else if (tests.some(t => t.focus.dropBestNet <= 0)) status = 'single'
  else if (adjusted > policy.alpha) status = 'uncertain'
  return { p, adjusted, status }
}

function comparison(rows, role, alpha) {
  const pairs = rows.map(r => [r[role], r.candidate])
  // Use the time signs even on quality claims. Correctness transitions are counted separately.
  const m = paired(pairs, 'speed')
  const count = test => pairs.filter(([a, b]) => test(a, b)).length
  const eligible = status => count(a => a.status === status)
  const recovered = status => count((a, b) => a.status === status && b.status === 'correct')
  const added = status => count((a, b) => a.status !== status && b.status === status)
  const earlyWrong = count((_, b) => b.early && b.status === 'wrong')
  const earlyWrongSame = count((a, b) => a.status === 'wrong' && b.early && b.status === 'wrong')
  const retained = pairs.filter(([a, b]) => a.status === 'correct' && b.status === 'correct')
  const active = pairs.reduce((sum, [a]) => sum + a.activeMs, 0)
  const trial = pairs.reduce((sum, [, b]) => sum + b.activeMs, 0)
  return {
    n: m.n, baselineCorrect: m.baselineCorrect, correct: m.correct,
    eligibleWrong: eligible('wrong'), eligibleInvalid: eligible('invalid'), eligibleUnfinished: eligible('unfinished'),
    fixes: m.fixes, fromInvalid: recovered('invalid'), fromUnfinished: recovered('unfinished'),
    retained: retained.length, lost: m.lost,
    // One-sided simultaneous upper bound on loss risk conditional on a correct baseline.
    lossUpper: m.baselineCorrect && !m.lost ? 1 - alpha ** (1 / m.baselineCorrect) : null,
    newWrong: added('wrong'), newInvalid: added('invalid'), newUnfinished: added('unfinished'),
    earlyWrong, earlyWrongSame, earlyWrongNew: earlyWrong - earlyWrongSame, earlyErrors: m.earlyErrors,
    loops: count((_, b) => b.loop),
    time: m.time, activeTime: 100 * (active - trial) / active, tokens: m.tokens, reasoning: m.reasoning,
    faster: m.wins, slower: m.losses, dropBestMs: m.worstDrop,
    retainedMs: retained.length ? m.retainedMs : null,
    retainedActiveMs: retained.length ? retained.reduce((sum, [a, b]) => sum + (a.activeMs - b.activeMs), 0) : null,
  }
}

// Call only after confirmFamily validates this exact plan and submission.
// Withhold the entire summary until both disjoint phases and both budgets are complete.
export function assessEndpoints(plan, submission) {
  if (plan?.id !== family.id || !plan.claims?.length || !submission?.trials) return null
  const phases = ['validation', 'repeat']
  const lanes = Object.keys(study.caps)
  const trials = new Map(submission.trials.map(t => [t.id, t]))
  const minWins = confirmationCost(plan.claims.length).minWins
  // Bonferroni across both baselines at each budget and phase, including shared groups.
  const alpha = policy.alpha / (plan.claims.length * phases.length * lanes.length * 2)
  const results = []
  for (const { plan: { id, control } } of plan.claims) {
    const endpoint = endpointFor(id)
    if (!endpoint || control !== family.members[id].control) return null
    const tests = []
    for (const phase of phases) for (const lane of lanes) {
      const rows = trials.get(id)?.[phase]?.[lane]?.rows
      if (rows?.length !== phaseSize) return null
      const main = comparison(rows, 'reference', alpha)
      const versus = comparison(rows, 'control', alpha)
      const emitted = role => rows.reduce((sum, r) => sum + r[role].emitted, 0)
      const tokenGap = endpoint === 'efficiency'
        ? 100 * (emitted('control') - emitted('candidate')) / emitted('candidate') : null
      const matched = tokenGap == null ? null : Math.abs(tokenGap) <= study.costTolerancePercent
      const useful = main.correct > main.baselineCorrect && versus.correct > versus.baselineCorrect
      tests.push({ phase, lane, main, versus, tokenGap, matched, useful, focus: focus(rows, endpoint) })
    }
    const recovery = endpoint === 'recovery' ? recoverySignal(tests, plan.claims.length) : null
    results.push({ id, endpoint, control, minWins, tests, recovery })
  }
  return results
}
