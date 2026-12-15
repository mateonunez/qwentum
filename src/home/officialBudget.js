import { jobs } from './contracts.js'
import { deadlines, minRate } from './runReport.js'
import { runCells } from './runResults.js'

// Only an exhausted, graded run is evidence of the time needed to consume its full cap.
// Include loading, tools and grading in the measured throughput, not just model-active time.
export function budgetReadings(plan, feed, scope) {
  const valid = feed?.digest === plan.digest && feed.state !== 'stale'
  return runCells(jobs(plan), valid ? feed : null)
    .filter(({ job }) => job.variant === 'Original' && (!scope || scope === job.suite))
    .map(({ job, row, state, graded }) => {
      const wall = row?.wall
      const rate = graded && row.end === 'limit' && row.generated === job.cap &&
        Number.isFinite(wall) && wall > 0 ? job.cap / wall : null
      const deadline = deadlines[job.suite]
      return { job, state, grade: graded ? row : null, rate, deadline }
    })
}

export function projectBudget(reading, cap, next) {
  // A higher-cap measurement supersedes its forecast for the same Original task only.
  if (next?.grade && next.job.suite === reading.job.suite && next.job.id === reading.job.id &&
    next.job.variant === reading.job.variant && next.job.cap > reading.job.cap && cap >= next.job.cap)
    return projectBudget(next, cap)
  const { deadline, rate, job, grade } = reading
  const required = minRate(cap, deadline)
  if (cap === job.cap && grade) return {
    state: 'observed', seconds: grade.wall, required, score: grade.reward, generated: grade.generated,
  }
  if (!rate || cap <= job.cap) return { state: 'unknown', seconds: null, required }
  const seconds = cap / rate
  return { state: seconds >= deadline ? 'over' : 'estimate', seconds, required }
}

export function turnSummary(items, turnCap) {
  if (!items.length) return null
  return {
    turns: items.length,
    capped: items.filter(t => t.action === 'limit' && t.emitted === turnCap).length,
    actions: items.filter(t => t.action === 'run').length,
    omitted: items.every(t => Number.isInteger(t.omitted)) ? items.filter(t => t.omitted > 0).length : null,
  }
}
