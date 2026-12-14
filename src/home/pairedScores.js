// The question inspector can show an individual pair as soon as both grades arrive.
// Global rankings still require all rows in the selected comparison.
export function taskReferences({ current, lane, groups, overview }) {
  if (overview) return []
  const { job } = current
  // Budget order in a plan is execution order. Always use the next smaller
  // scheduled cap, even if that grade is pending or another grade is available.
  const minimum = Math.min(...lane.caps)
  const previous = Math.max(...lane.caps.filter((cap) => cap < job.cap))
  const references = groups.flatMap(({ suite, variant, cap, byId }) => {
    if (suite !== job.suite) return []
    const sameBudget = variant === 'Original' && cap === job.cap
    const sameVariant = variant === job.variant && (cap === minimum || cap === previous)
    if (!sameBudget && !sameVariant) return []
    const ref = byId.get(job.id)
    if (!ref || ref === current) return []
    const matched = current.graded && ref.graded
    const diff = (key) =>
      matched && Number.isFinite(current.row[key]) && Number.isFinite(ref.row[key])
        ? current.row[key] - ref.row[key]
        : null
    return [
      {
        ref,
        sameBudget,
        adjacent: sameVariant && cap === previous && previous !== minimum,
        score: diff('reward'),
        tokens: diff('generated'),
        active: diff('active'),
      },
    ]
  })
  return references
}

// Descriptive stress test on the shared panel. No resampling or independence assumptions.
// Leave one complete task out of both scores at a time, never individual unit tests.
export function pairedScores({ rows, shared }, ids) {
  const base = rows.find((row) => row.baseline)
  if (!base || !shared) return new Map()
  const common = ids.filter((id) => rows.every((r) => r.group.byId.get(id)?.graded))
  if (common.length !== shared) return new Map()
  const evidence = new Map()
  for (const { group, baseline } of rows) {
    if (baseline) continue
    const gains = { corrections: 0, recovered: 0, completed: 0 }
    const changes = { gains: [], losses: [] }
    const deltas = common.map((id) => {
      const before = base.group.byId.get(id)
      const after = group.byId.get(id)
      if (before.state === 'solved' && after.state !== 'solved') changes.losses.push(id)
      if (before.state !== 'solved' && after.state === 'solved') {
        changes.gains.push(id)
        if (before.state === 'failed') gains.corrections++
        else if (before.state === 'partial') gains.completed++
        else gains.recovered++
      }
      return after.row.reward - before.row.reward
    })
    const net = deltas.reduce((a, b) => a + b, 0)
    const range =
      shared > 1
        ? [(net - Math.max(...deltas)) / (shared - 1), (net - Math.min(...deltas)) / (shared - 1)]
        : null
    evidence.set(group.key, { ...gains, changes, delta: net / shared, range })
  }
  return evidence
}
