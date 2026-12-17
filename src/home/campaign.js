// Home v2 operates on one full campaign at a time. No inference or scheduler access.
import { evaluate, policy, signTail, validatePlan } from '../../research/screen/evaluate.js'

const code = (v) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9.+_-]{0,62}$/.test(v)
const hash = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
const budgets = ['short', 'long']
const suites = ['terminal', 'deepswe', 'nl2repo']
function check(value, msg) {
  if (!value) throw Error(msg)
}
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical)
  if (v && typeof v === 'object')
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, canonical(v[k])]),
    )
  return v
}
export async function digest(v) {
  const bytes = new TextEncoder().encode(JSON.stringify(canonical(v)))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
export function holm(values) {
  const sorted = values.map((p, i) => ({ i, p })).sort((a, b) => a.p - b.p)
  let bound = 0
  const adjusted = []
  for (const [k, { i, p }] of sorted.entries()) {
    check(Number.isFinite(p) && p >= 0 && p <= 1, 'p')
    bound = Math.max(bound, Math.min(1, p * (values.length - k)))
    adjusted[i] = bound
  }
  return adjusted
}

function planFor(claim, panel) {
  return { ...claim.plan, questions: panel.questions, protocol: panel.protocol }
}

export async function sealCampaign(campaign) {
  check(campaign?.version === 2 && code(campaign.id), 'campaign')
  const { claims, panels, exposed } = campaign
  check(Array.isArray(claims) && claims.length > 0 && claims.length <= 300, 'claims')
  check(Array.isArray(exposed) && exposed.every(code), 'exposed')
  const seen = new Set(exposed),
    names = new Set(),
    variants = new Set(),
    revisions = new Set()
  for (const c of claims) {
    check(code(c.revision) && Array.isArray(c.parents) && c.parents.every(code) && code(c.source), 'lineage')
    check(!revisions.has(c.revision) && !c.parents.includes(c.revision), 'revision')
    revisions.add(c.revision)
    check(c.plan?.cost === 'native' && c.plan?.split === 'fresh', 'measurement')
    check(
      typeof c.prediction === 'string' &&
        c.prediction.trim() &&
        typeof c.falsifier === 'string' &&
        c.falsifier.trim(),
      'prediction',
    )
    check(hash(c.discovery) && hash(c.screen) && hash(c.environment), 'evidence')
    check(
      Array.isArray(c.targets) && c.targets.length && c.targets.every((t) => suites.includes(t)),
      'targets',
    )
    check(typeof c.openEnded === 'boolean', 'openEnded')
    check(!names.has(c.plan.id) && !variants.has(c.plan.implementation), 'duplicate')
    names.add(c.plan.id)
    variants.add(c.plan.implementation)
    for (const lane of budgets) validatePlan(planFor(c, panels[lane]))
    c.plan.fit.forEach((q) => seen.add(q))
  }
  for (const lane of budgets) {
    const panel = panels[lane]
    check(Number.isSafeInteger(panel.cap) && panel.cap > 0, 'cap')
    check(
      panel.questions.every((q) => !seen.has(q)),
      'exposure',
    )
    check(panel.questions.length >= policy.minGroups, 'coverage')
  }
  check(panels.short.cap < panels.long.cap, 'budget order')
  // The same group at both budgets contributes one sign within each required test.
  return digest({ campaign, policy, method: 'holm-max-sign-v2' })
}

function assess(plan, rows, cap) {
  const evaluation = evaluate(plan, rows, { sealed: true })
  const { main, versus } = evaluation
  if (!main) return { reason: 'incomplete', p: 1 }
  for (const row of rows)
    for (const arm of [row.reference, row.control, row.candidate]) {
      check(arm.emitted <= cap, 'budget')
      if (plan.goal === 'exact') check(arm.ended === true, 'stop')
    }
  // V1 uses a fixed batch multiplier. V2 combines raw tests across the locked family instead.
  const reason = ['passed', 'uncertain'].includes(evaluation.reason) ? null : evaluation.reason
  const prob = (m) => (plan.goal === 'quality' ? signTail(m.fixes, m.lost) : m.p)
  return { reason, p: Math.max(prob(main), prob(versus)), main, versus, payback: evaluation.payback }
}

function fingerprint(rows) {
  return JSON.stringify(
    canonical(
      [...rows]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((r) => [
          r.id,
          ...['reference', 'candidate', 'control'].map((k) => {
            const a = r[k]
            return [a.status, a.ms, a.emitted, a.reasoning, a.sequence]
          }),
        ]),
    ),
  )
}

export async function scoreCampaign(campaign, submission) {
  const seal = await sealCampaign(campaign)
  check(submission?.seal === seal && Array.isArray(submission.trials), 'seal')
  const byId = new Map(submission.trials.map((t) => [t.id, t]))
  check(
    byId.size === submission.trials.length &&
      submission.trials.every((t) => campaign.claims.some((c) => c.plan.id === t.id)),
    'unexpected trial',
  )
  const receipts = new Set()
  const results = campaign.claims.map((c) => {
    const id = c.plan.id,
      trial = byId.get(id)
    const result = {
      id,
      source: c.source,
      revision: c.revision,
      goal: c.plan.goal,
      tests: [],
      p: 1,
      reason: 'incomplete',
      targets: c.targets,
      openEnded: c.openEnded,
    }
    if (!trial) return result
    for (const lane of budgets) {
      const run = trial[lane],
        panel = campaign.panels[lane]
      if (!run?.rows || !run.replication) return result
      check(run.split === 'fresh' && run.cost === 'native', 'measurement')
      check(
        run.environment === c.environment &&
          run.protocol === panel.protocol &&
          run.implementation === c.plan.implementation,
        'identity',
      )
      check(hash(run.receipt) && hash(run.repeatReceipt) && run.repeatReceipt !== run.receipt, 'receipts')
      for (const token of [run.receipt, run.repeatReceipt]) {
        check(!receipts.has(token), 'duplicate receipt')
        receipts.add(token)
      }
      check(Number.isFinite(run.setupMs) && run.setupMs >= 0 && run.setupMs <= c.plan.setupMs, 'setup')
      const plan = planFor(c, panel)
      const first = assess(plan, run.rows, panel.cap),
        repeat = assess(plan, run.replication, panel.cap)
      if (!first.main || !repeat.main) return result
      if (fingerprint(run.rows) === fingerprint(run.replication)) return { ...result, reason: 'rerun' }
      result.tests.push({ lane, first, repeat })
    }
    const tests = result.tests.flatMap((x) => [x.first, x.repeat])
    result.reason = tests.find((x) => x.reason)?.reason ?? null
    if (!result.reason) result.p = Math.max(...tests.map((x) => x.p))
    return result
  })
  const adjusted = holm(results.map((r) => r.p))
  return {
    id: campaign.id,
    seal,
    results: results.map((r, i) => {
      const reason = r.reason ?? (adjusted[i] > policy.alpha ? 'uncertain' : 'review')
      const eligible = reason === 'review' && r.openEnded
      return { ...r, adjusted: adjusted[i], reason, review: eligible ? r.targets : [] }
    }),
  }
}
