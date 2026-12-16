import campaign from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import { summarize } from './budgetResults.js'

// The job index is a cursor, never sufficient on its own after a contract change.
const identity = ({ suite, id, variant, cap, index }) => JSON.stringify([suite, id, variant, cap, index])
const ended = ['submitted', 'invalid', 'limit', 'timeout', 'turns', 'prefill']
const verified = (row) =>
  ended.includes(row.end) && Number.isFinite(row.reward) && row.reward >= 0 && row.reward <= 1

export function runCells(jobs, feed) {
  const grades = new Map()
  for (const row of feed?.rows ?? []) {
    const key = identity(row)
    // An ambiguous receipt cannot be used for a paired score.
    grades.set(key, grades.has(key) ? null : row)
  }
  const holds = new Map((feed?.holds ?? []).map((row) => [identity(row), row]))
  const active = feed?.current && identity(feed.current)
  return jobs.map((job) => {
    const key = identity(job)
    if (grades.has(key)) {
      const row = grades.get(key)
      if (!row || !verified(row)) return { job, row, state: 'unverified' }
      // A project saved before a cutoff can still receive partial or full credit.
      const state =
        row.reward === 1
          ? 'solved'
          : row.reward > 0
            ? 'partial'
            : row.end === 'submitted'
              ? 'failed'
              : row.end
      return { job, row, state, graded: true }
    }
    if (holds.has(key)) return { job, row: holds.get(key), state: 'held' }
    if (key === active)
      return { job, row: feed.current, state: feed.state === 'running' ? 'running' : 'held' }
    return { job, state: 'pending' }
  })
}

export function runMatrix({ plan, jobs, selected, feed, supplements = [] }) {
  const focus = selected ?? jobs[0]
  const lane = plan.lanes.find((l) => l.suite === focus?.suite)
  if (!lane) return null
  const overview = plan.variants.length === 1 && plan.lanes.every((l) => l.caps.length === 1)
  const cells = runCells(
    overview ? jobs : jobs.filter((j) => j.suite === lane.suite),
    // Revision two preserves the first 124 job IDs and references their original receipts.
    feed?.digest && feed.digest !== plan.digest &&
      !(plan.digest === campaign.digest && feed.digest === campaign.previous) ? null : feed,
  )
  const supplement = supplements.find(s => s.parent === feed && s.parent.digest === plan.digest &&
    lane.suite === s.suite && !plan.variants.includes(s.variant))
  const variants = supplement ? [...plan.variants, supplement.variant] : plan.variants
  if (supplement) cells.push(...supplement.cells)
  const rows = new Map()
  for (const cell of cells) {
    const { suite, variant, cap, id } = cell.job
    const key = JSON.stringify([suite, variant, cap])
    if (!rows.has(key)) rows.set(key, { key, suite, variant, cap, byId: new Map() })
    rows.get(key).byId.set(id, cell)
  }
  // Execution rotates the first version. Keep rows and ties in contract order.
  const groups = [...rows.values()].sort((a, b) =>
    overview
      ? 0
      : variants.indexOf(a.variant) - variants.indexOf(b.variant) ||
        lane.caps.indexOf(a.cap) - lane.caps.indexOf(b.cap),
  )
  const current = cells.find((c) => identity(c.job) === identity(focus))
  return { lane, groups, current, overview, cells, supplement }
}

// Execution rotates versions. Reader arrows follow the panel columns, not the queue.
export function questionNeighbors({ lane, groups, current }) {
  const { variant, cap, id } = current.job
  const group = groups.find(g => g.suite === lane.suite && g.variant === variant && g.cap === cap)
  const column = lane.ids.indexOf(id)
  const at = i => group?.byId.get(lane.ids[i])?.job
  return { previous: at(column - 1), next: at(column + 1) }
}

const metrics = ['active', 'reasoning', 'generated']

// Never replace reward or change the shared denominator. A missing review stays pending.
export function semanticTally(grades) {
  const total = { correct: 0, pending: 0, conflicts: 0, reviewed: 0 }
  for (const row of grades) {
    if (row.gpqaStatus === 'correct') total.correct++
    if (row.gpqaStatus !== 'invalid') continue
    const result = row.reading?.result
    if (!result) {
      total.pending++
      continue
    }
    total.reviewed++
    if (result === 'correct') total.correct++
    else if (result !== 'wrong') total.conflicts++
  }
  return total
}

const order = (a, b) =>
  b.score - a.score ||
  b.solved - a.solved ||
  a.losses - b.losses ||
  a.invalid + a.cutoffs - (b.invalid + b.cutoffs) ||
  b.efficiency - a.efficiency

// A descriptive leaderboard, never a budget recommendation. Restrict every
// competitor to the same IDs before averaging project rewards or computing cost.
export function runStandings({ lane, groups, current, overview }, byBudget) {
  const { variant, cap } = current.job
  const contenders = overview
    ? groups
    : groups.filter((g) => (byBudget ? g.variant === variant : g.cap === cap))
  const reference =
    !overview &&
    contenders.find((g) => (byBudget ? g.cap === Math.min(...lane.caps) : g.variant === 'Original'))
  const shared =
    reference && contenders.length > 1
      ? lane.ids.filter((id) => contenders.every((g) => g.byId.get(id)?.graded))
      : []
  const rows = contenders.map((group) => {
    const graded = [...group.byId.values()].filter((c) => c.graded)
    const grades = shared.length ? shared.map((id) => group.byId.get(id).row) : graded.map((c) => c.row)
    const stats = summarize(grades)
    const count = (key) => (grades.length ? grades.filter((r) => r.end === key).length : null)
    return {
      group,
      baseline: group === reference,
      graded: graded.length,
      ...stats,
      ...(shared.length && lane.suite.startsWith('gpqa-') ? { reading: semanticTally(grades) } : {}),
      turns: count('turns'),
      prefill: count('prefill'),
      cutoffs: grades.length ? stats.cutoffs + count('turns') + count('prefill') : null,
    }
  })
  if (shared.length) {
    const base = rows.find((r) => r.baseline)
    const completeCosts = metrics.every((k) => base[k] > 0 && rows.every((r) => Number.isFinite(r[k])))
    for (const r of rows) {
      r.losses = 0
      r.gains = 0
      for (const id of shared) {
        const original = reference.byId.get(id).state === 'solved'
        const solved = r.group.byId.get(id).state === 'solved'
        if (original && !solved) r.losses++
        if (!original && solved) r.gains++
      }
      r.efficiency = completeCosts
        ? 1 - ((2 * r.active) / base.active + r.reasoning / base.reasoning + r.generated / base.generated) / 4
        : null
    }
    rows.sort(order)
    rows.forEach((r, i) => {
      r.rank = i && order(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1
    })
  }
  return { rows, shared: shared.length }
}
