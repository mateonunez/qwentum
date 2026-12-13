// Local research triage only. Never change Ultima's gates, scoring, or queue.
import plan from '../../benchmark/unified-plan.json' with { type: 'json' }

export const policy = Object.freeze({
  version: 1,
  maxTrials: 100,
  alpha: 0.05,
  minTime: plan.criteria.minTimeSavings,
  minTokens: plan.criteria.minTokenSavings,
  minFixes: 2,
  minGroups: 6,
  qualityTimeAllowance: 10,
  requests: 1000,
})
const goals = ['exact', 'speed', 'quality']
const statuses = ['correct', 'wrong', 'invalid', 'unfinished']
const total = (a, f) => a.reduce((s, x) => s + f(x), 0)
const pct = (before, after) => (before ? (100 * (before - after)) / before : null)
const integer = (n) => Number.isSafeInteger(n) && n >= 0
const hash = (x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x)
const code = (x) => typeof x === 'string' && /^[A-Za-z0-9][A-Za-z0-9._+-]{0,62}$/.test(x)

function requireField(test, field) {
  if (!test) throw new Error('Invalid or missing ' + field)
}

// One paired sign per independent question, never per token, checkpoint or phase.
// Use log probabilities to keep the upper tail stable on large replication sets.
export function signTail(wins, losses) {
  const n = wins + losses
  if (!wins) return 1
  if (wins <= losses) return 1 - signTail(losses + 1, wins - 1)
  let term = -n * Math.LN2
  let p = Math.exp(term)
  for (let i = 1; i <= losses; i++) {
    term += Math.log((n - i + 1) / i)
    p += Math.exp(term)
  }
  return Math.min(1, p)
}

export function paired(pairs, goal) {
  requireField(goals.includes(goal), 'goal')
  requireField(pairs.length > 0, 'pairs')
  const count = (fn) => pairs.filter(([a, b]) => fn(a, b)).length
  const cost = (key, i) => total(pairs, (p) => p[i][key])
  const delta = (key) => pct(cost(key, 0), cost(key, 1))
  const q = goal === 'quality'
  const correct = (r) => r.status === 'correct'
  const won = (a, b) => (q ? !correct(a) && correct(b) : a.ms > b.ms)
  const wins = count(won),
    losses = count((a, b) => won(b, a))
  const base = cost('ms', 0),
    trial = cost('ms', 1)
  const gain = base - trial
  const rows = pairs.map(([a, b]) => ({ ms: a.ms - b.ms, correct: Number(correct(b)) - Number(correct(a)) }))
  const net = total(rows, (r) => r.correct)
  const worstDrop = q
    ? net - Math.max(...rows.map((r) => r.correct))
    : gain - Math.max(...rows.map((r) => r.ms))
  const byStatus = (status) => count((_, b) => b.status === status) - count((a) => a.status === status)
  const retained = pairs.filter(([a, b]) => correct(a) && correct(b))
  return {
    n: pairs.length,
    baselineCorrect: count(correct),
    correct: count((_, b) => correct(b)),
    gains: count((a, b) => !correct(a) && correct(b)),
    lost: count((a, b) => correct(a) && !correct(b)),
    fixes: count((a, b) => a.status === 'wrong' && correct(b)),
    wrong: byStatus('wrong'),
    invalid: byStatus('invalid'),
    unfinished: byStatus('unfinished'),
    early: count((_, b) => b.early === true),
    earlyErrors: count((_, b) => b.early === true && !correct(b)),
    changed: count(
      (a, b) =>
        a.sequence !== b.sequence ||
        a.status !== b.status ||
        a.emitted !== b.emitted ||
        a.reasoning !== b.reasoning ||
        a.choice !== b.choice,
    ),
    baseReasoning: cost('reasoning', 0),
    trialReasoning: cost('reasoning', 1),
    time: delta('ms'),
    tokens: delta('emitted'),
    reasoning: delta('reasoning'),
    msPerRequest: gain / pairs.length,
    retainedMs: total(retained, ([a, b]) => a.ms - b.ms),
    wins,
    losses,
    worstDrop,
    p: signTail(wins, losses),
  }
}

function failure(m, goal, isControl) {
  if (goal === 'exact' && m.changed) return 'sequence'
  if (m.lost) return 'lost'
  if (m.earlyErrors) return 'early'
  if (m.wrong > 0 || m.invalid > 0 || m.unfinished > 0) {
    if (m.gains > 0 && m.time >= policy.minTime && m.tokens >= policy.minTokens) return 'mixed'
    return 'errors'
  }
  if (isControl) {
    if (goal === 'quality' ? m.gains === 0 : m.time <= 0) return 'control'
  } else if (goal === 'quality') {
    if (m.fixes < policy.minFixes) return 'fixes'
    if (m.time < -policy.qualityTimeAllowance) return 'time'
  } else {
    if (m.time < policy.minTime) return 'time'
    if (goal === 'speed' && (m.tokens === null || m.tokens < policy.minTokens)) return 'tokens'
    if (goal === 'speed' && m.retainedMs <= 0) return 'retained'
  }
  if (m.worstDrop <= 1e-8) return 'single'
  return null
}

function resultRow(r, goal) {
  requireField(r && statuses.includes(r.status), 'status')
  requireField(Number.isFinite(r.ms) && r.ms > 0, 'total active ms')
  requireField(integer(r.emitted) && integer(r.reasoning) && r.reasoning <= r.emitted, 'tokens')
  if (goal === 'exact') requireField(hash(r.sequence), 'sequence digest')
  if (r.rounds !== undefined || r.offers !== undefined)
    requireField(integer(r.rounds) && integer(r.offers), 'rounds and offers')
  if (r.early !== undefined) requireField(typeof r.early === 'boolean', 'early flag')
}

export function validatePlan(p) {
  requireField(p?.version === policy.version && code(p.id) && goals.includes(p.goal), 'plan')
  requireField(['geometry', 'phase', 'weights', 'other'].includes(p.family), 'family')
  requireField(
    ['development', 'fresh'].includes(p.split) && ['native', 'model'].includes(p.cost),
    'measurement',
  )
  requireField(typeof p.supported === 'boolean', 'runtime')
  requireField(Number.isFinite(p.setupMs) && p.setupMs >= 0, 'setupMs')
  requireField(hash(p.implementation) && hash(p.protocol), 'implementation/protocol digest')
  requireField(Array.isArray(p.fit) && p.fit.every(code), 'fit IDs')
  requireField(
    Array.isArray(p.questions) &&
      p.questions.length &&
      p.questions.every(code) &&
      new Set(p.questions).size === p.questions.length,
    'unique question IDs',
  )
  requireField(!p.questions.some((id) => p.fit.includes(id)), 'train/test separation')
  requireField(
    code(p.reference) && code(p.control) && new Set([p.reference, p.control, p.id]).size === 3,
    'distinct reference, control and candidate',
  )
  if (p.family === 'other') requireField(code(p.ablation), 'matched ablation')
  if (p.family === 'phase') requireField(p.ablation === 'zero-phase', 'zero-phase ablation')
  if (p.family === 'geometry') requireField(p.ablation === 'no-geometry', 'no-geometry ablation')
  if (p.family === 'weights') requireField(p.ablation === 'matched-edit', 'matched-edit ablation')
  return p
}

export function evaluate(plan, rows, { sealed = false } = {}) {
  const p = validatePlan(plan)
  requireField(Array.isArray(rows), 'observations')
  const ids = new Set(p.questions)
  const primary = [],
    controls = []
  for (const row of rows) {
    requireField(ids.delete(row.id), 'unexpected/duplicate question ID')
    for (const key of ['reference', 'control', 'candidate']) resultRow(row[key], p.goal)
    primary.push([row.reference, row.candidate])
    controls.push([row.control, row.candidate])
  }
  const out = {
    id: p.id,
    goal: p.goal,
    family: p.family,
    reference: p.reference,
    control: p.control,
    cost: p.cost,
    split: p.split,
    expected: p.questions.length,
    observed: rows.length,
  }
  if (ids.size) return { ...out, verdict: 'hold', reason: 'incomplete' }
  const main = paired(primary, p.goal),
    versus = paired(controls, p.goal)
  if (
    p.goal === 'exact' &&
    primary.every(([x, y]) => integer(x.rounds) && integer(y.rounds) && integer(y.offers))
  ) {
    const saved = total(primary, ([x, y]) => x.rounds - y.rounds)
    const offers = total(primary, ([, y]) => y.offers)
    const serial = total(primary, ([x]) => x.rounds)
    if (offers && serial)
      main.draft = {
        saved,
        offers,
        serial,
        breakEven: saved / offers,
        target: (saved - (serial * policy.minTime) / 100) / offers,
      }
  }
  const economics = policy.requests * main.msPerRequest - p.setupMs
  const first = failure(main, p.goal, false),
    second = failure(versus, p.goal, true)
  const adjusted = Math.min(1, Math.max(main.p, versus.p) * policy.maxTrials)
  const payback = main.msPerRequest > 0 ? Math.ceil(p.setupMs / main.msPerRequest) : null
  let verdict = 'review',
    reason = 'passed'
  if (p.questions.length < policy.minGroups) {
    verdict = 'hold'
    reason = 'small'
  } else if (first || second) {
    const retry = ['single', 'mixed']
    reason = retry.includes(first) && second && !retry.includes(second) ? second : first || second
    verdict = retry.includes(reason) ? 'repeat' : 'drop'
  } else if (p.goal !== 'quality' && economics <= 0) {
    verdict = 'hold'
    reason = 'payback'
  } else if (p.goal === 'exact' && primary.some(([, y]) => y.status === 'unfinished')) {
    verdict = 'hold'
    reason = 'prefix'
  } else if (!p.supported) {
    verdict = 'hold'
    reason = 'runtime'
  } else if (p.split !== 'fresh') {
    verdict = 'repeat'
    reason = 'fresh'
  } else if (!sealed) {
    verdict = 'hold'
    reason = 'seal'
  } else if (p.cost !== 'native') {
    verdict = 'repeat'
    reason = 'native'
  } else if (adjusted > policy.alpha) {
    verdict = 'repeat'
    reason = 'uncertain'
  }
  return {
    ...out,
    verdict,
    reason,
    failedAgainst: reason === first ? 'reference' : reason === second ? 'control' : null,
    main,
    versus,
    adjusted,
    payback,
    netSeconds: economics / 1000,
  }
}

// A descriptive backtest, separate from the prospective queue. No trial is sent from here.
export function historical(panel, reference) {
  const baseline = panel?.arms.find((a) => a.name === reference)
  if (
    !panel?.ids.length ||
    new Set(panel.ids).size !== panel.ids.length ||
    baseline?.rows.length !== panel.ids.length ||
    !baseline.rows.every(Boolean)
  )
    return []
  return panel.arms
    .filter((a) => a !== baseline)
    .map((a) => {
      const pairs = a.rows.map((r, i) => [baseline.rows[i], r]).filter(([, r]) => r)
      if (a.rows.length !== panel.ids.length || pairs.length !== panel.ids.length)
        return { id: a.name, n: pairs.length, reason: 'incomplete' }
      const metrics = paired(pairs, 'speed')
      const mixed = pairs.some(([x, y]) => (x.targetDuty ?? 0.5) !== (y.targetDuty ?? 0.5))
      const reason = mixed ? 'pacing' : (failure(metrics, 'speed', false) ?? 'historical')
      return { id: a.name, reason, ...metrics }
    })
}
