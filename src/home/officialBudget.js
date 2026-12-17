import { jobs } from './contracts.js'
import { deadlines, minRate } from './runReport.js'
import { runCells } from './runResults.js'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import transfer from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import pilot from '../../benchmark/transfer-pilot-v1.json' with { type: 'json' }
import nights from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import snapshot from '../../docs/results/2026-12-17.json' with { type: 'json' }
import { family } from '../../research/screen/clockFamily.js'
import calibration from './officialCalibration.json' with { type: 'json' }

// Exclude every pilot ID even when a trial has no grade. The older UD reserve overlaps that pilot.
function outsidePilot(suite, calibrationIds) {
  const excluded = new Set([...pilot.suites[suite].ids, ...transfer.reserve[suite], ...transfer.held, ...calibrationIds])
  const count = stage => new Set(nights.schedule
    .filter(block => block.suite === suite && block.stage === stage)
    .flatMap(block => block.tasks).filter(id => !excluded.has(id))).size
  const screen = count('screen'), replication = count('replication')
  return { screen, replication, withheld: screen + replication }
}

// The dated pilot has the same total as the new control, but a different input allowance.
export function calibrationReview(records = [snapshot.pilot]) {
  const [control, longer, larger] = calibration.profiles
  return target.lanes.map(({ suite, ids }) => {
    const [id] = ids
    function trial(profile) {
      const matched = records.filter(r => r?.profile === profile.id)
      const record = matched.length === 1 ? matched[0] : null
      const task = record?.tasks?.[suite]
      if (record?.digest !== profile.digest || record.context !== calibration.modelContext ||
        record.inputLimit !== calibration.inputLimit || record.metalLayers !== calibration.gpuLayers ||
        record.turnCap !== profile.turnCap || record.variants?.length !== 1 || record.variants[0] !== 'Original' ||
        task?.id !== id || task.outputCap !== profile.outputCap || !Number.isFinite(task.grade) ||
        task.grade < 0 || task.grade > 1 || (suite !== 'nl2repo' && !Number.isInteger(task.grade)) ||
        !Number.isSafeInteger(task.generated) || task.generated < 1 || task.generated > task.outputCap ||
        !['submitted','limit','turns','prefill','timeout','invalid'].includes(task.end)) return null
      return task
    }
    const a = trial(control), b = trial(longer)
    const deadline = deadlines[suite]
    const pair = [a,b]
    const valid = a && b && pair.every(r => r.end === 'submitted' || r.end === 'limit' && r.generated === r.outputCap)
    const timed = valid && pair.every(r => Number.isFinite(r.wallSeconds) && r.wallSeconds > 0 && r.wallSeconds <= deadline)
    const solved = timed && pair.some(r => r.grade === 1)
    const seconds = timed && !solved && b.end === 'limit' ? b.wallSeconds * larger.outputCap / b.generated : null
    // A plausible duration only opens a review. Tool calls alone cannot establish progress.
    const next = !a || !b ? 'pair' : !valid ? 'stop' : !timed ? 'time' : solved ? 'keep'
      : seconds === null ? 'stop' : seconds >= deadline ? 'time' : 'progress'
    return { suite, id, deadline, next, seconds, ...outsidePilot(suite, ids) }
  })
}

// The server exposes both phases together. A retained control is not a confirmed claim.
export function clockFinding(clock, id) {
  const report = clock?.report
  if (clock?.state !== 'complete' || !clock.seal || report?.seal !== clock.seal ||
    !Number.isSafeInteger(clock.total) || clock.total < 1 || clock.completed !== clock.total ||
    report.id !== family.id || !clock.picked?.includes(id) || !Array.isArray(report.results)) return null
  const items = report.results.filter(result => result.id === id)
  const [item] = items
  return items.length === 1 && item.source === id && item.openEnded === false &&
    item.reason !== 'passed' ? item.reason : null
}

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
