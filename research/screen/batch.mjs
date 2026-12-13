import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { evaluate, policy, validatePlan } from './evaluate.js'

function canonical(x) {
  if (Array.isArray(x)) return x.map(canonical)
  if (x && typeof x === 'object')
    return Object.fromEntries(
      Object.keys(x)
        .sort()
        .map((k) => [k, canonical(x[k])]),
    )
  return x
}
const digest = (x) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(x)))
    .digest('hex')

export function freeze(plans) {
  if (!Array.isArray(plans) || !plans.length || plans.length > policy.maxTrials)
    throw Error('Expected 1–100 plans')
  const ids = new Set(),
    implementations = new Set()
  for (const plan of plans) {
    validatePlan(plan)
    if (ids.has(plan.id) || implementations.has(plan.implementation))
      throw Error('Duplicate hypothesis or implementation')
    ids.add(plan.id)
    implementations.add(plan.implementation)
  }
  // Any question used for development in the batch stays out of all fresh tests.
  const used = new Set(plans.flatMap((p) => p.fit.concat(p.split === 'development' ? p.questions : [])))
  if (plans.some((p) => p.split === 'fresh' && p.questions.some((q) => used.has(q))))
    throw Error('Reused development question')
  return digest({ policy, plans })
}

function observations(rows) {
  return digest(
    rows
      .map(({ id, reference, control, candidate }) => [
        id,
        ...[reference, control, candidate].map((x) => [x.status, x.ms, x.emitted, x.reasoning, x.sequence]),
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

export function score(trials, lock) {
  const manifest = freeze(trials.map((t) => t.plan))
  if (lock !== undefined && manifest !== lock) throw Error('Plan or policy changed since freeze')
  const results = trials.map(({ plan, rows, replication }) => {
    const first = evaluate(plan, rows, { sealed: !!lock })
    const second = replication && evaluate(plan, replication, { sealed: !!lock })
    if (first.verdict !== 'review') return first
    if (!second || observations(rows) === observations(replication))
      return { ...first, verdict: 'hold', reason: 'rerun' }
    return {
      ...first,
      replication: {
        reason: second.reason,
        adjusted: second.adjusted,
        time: second.main?.time,
        lost: second.main?.lost,
      },
      ...(second.verdict === 'review' ? {} : { verdict: 'repeat', reason: 'unstable' }),
    }
  })
  const rank = { review: 0, repeat: 1, hold: 2, drop: 3 }
  results.sort(
    (a, b) =>
      rank[a.verdict] - rank[b.verdict] ||
      a.goal.localeCompare(b.goal) ||
      (a.goal === 'quality' ? (b.main?.fixes ?? 0) - (a.main?.fixes ?? 0) : 0) ||
      (b.netSeconds ?? -Infinity) - (a.netSeconds ?? -Infinity) ||
      a.id.localeCompare(b.id),
  )
  return { version: policy.version, manifest, sealed: !!lock, results }
}

if (import.meta.main) {
  const [operation, path, seal, ...extra] = process.argv.slice(2)
  if (!['freeze', 'score'].includes(operation) || !path || extra.length || (operation === 'freeze' && seal))
    throw Error('Usage: node research/screen/batch.mjs freeze plans.json | score trials.json [lockfile]')
  const parsed = JSON.parse(readFileSync(path === '-' ? 0 : path, 'utf8'))
  const lock = seal ? readFileSync(seal, 'utf8').trim() : undefined
  console.log(operation === 'freeze' ? freeze(parsed) : JSON.stringify(score(parsed, lock), null, 2))
}
