// Interpret the release already signed off for discovery. A new review can never change its roster.
import selection from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import receipt from '../../benchmark/ud-selection-v2.json' with { type: 'json' }
import rules from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { futurePairs } from './futurePairs.js'
import { jobs } from './contracts.js'
import { runCells } from './runResults.js'
import { divergencePairs } from './divergence.js'

export const selectionReceipt = receipt.digest
export const screeningLimits = plan.screen

// Use the transfer thresholds as a reference only. The P119 contract measures native
// parity on exposed prompts and cannot enroll a candidate in the transfer suite.
export function routingReview(panel) {
  if (!panel) return null
  const pair = divergencePairs(panel.feed, panel.parent)
  if (!pair || pair.candidate.count !== panel.jobs.length) return null
  const costs = [
    ['reasoning','reasoningSavings'], ['generated','tokenSavings'], ['active','activeSavings'],
  ].map(([field, rule]) => {
    const a = pair.original[field], b = pair.candidate[field]
    return { field, threshold: rules.gates[rule], saving: a > 0 && Number.isFinite(b) ? 1 - b / a : null }
  })
  const originals = panel.parent.rows.filter(r => r.suite === panel.suite)
  const repeated = originals.every(r => Number.isInteger(r.closes)) ?
    originals.filter(r => r.closes > 1).length : null
  return { ...pair, costs, repeated, mainCount: originals.length }
}
function repeatEvidence({ repeatScan: s, repeatTokens, reasoning }) {
  return (
    Number.isSafeInteger(repeatTokens) &&
    repeatTokens >= 0 &&
    repeatTokens <= reasoning &&
    (s === null ||
      (s &&
        [s.period, s.length, s.start].every(Number.isSafeInteger) &&
        s.period > 0 &&
        s.start >= 0 &&
        s.length >= Math.max(128, 3 * s.period) &&
        s.start + s.length <= reasoning))
  )
}
export function previousScreen(report = receipt) {
  if (
    report?.digest !== plan.sourceReceipt ||
    report.source !== selection.digest ||
    report.policy !== rules.digest ||
    !report.panels
  )
    return null
  const rows = []
  for (const id of selection.variants.slice(1)) {
    const panels = report.panels[id]
    if (panels?.length !== selection.lanes.length) return null
    for (const [i, lane] of selection.lanes.entries()) {
      const row = panels[i]
      if (
        row?.suite !== lane.suite ||
        row.matched !== lane.ids.length ||
        row.expected !== row.matched ||
        !Number.isInteger(row.newUnfinished) ||
        row.newUnfinished < 0 ||
        row.newUnfinished > row.matched
      )
        return null
      const failed = []
      for (const [key, limit] of Object.entries(rules.gates)) {
        if (key === 'graded') continue
        const n = row[key]
        const saving = key.endsWith('Savings')
        if (!Number.isFinite(n) || (saving ? n > 1 : !Number.isInteger(n) || n < 0 || n > row.matched))
          return null
        if (saving ? n < limit : n > limit) failed.push(key)
      }
      if (
        row.decision !== (failed.length ? 'hold' : 'review') ||
        row.failed?.length !== failed.length ||
        failed.some((f) => !row.failed.includes(f))
      )
        return null
    }
    const passed = panels.every((p) => p.decision === 'review')
    if (passed !== report.arms?.includes(id)) return null
    rows.push({ id, panels, passed })
  }
  return rows
}

// A conservative reading of P112. The 11 Short checks and 20 Long questions are disjoint.
// Require complete coverage before reporting any disposition. Count the format endpoint
// over both panels, comparing *the same* parent failures with the mask control.
export function futureScreen(feed) {
  const valid = feed?.digest === plan.digest && Array.isArray(feed.rows) && feed.state !== 'stale'
  const cells = runCells(jobs(plan), valid ? feed : null)
  const observed = cells.filter((c) => c.graded)
  const known = valid && observed.length === feed.rows.length
  const complete =
    known &&
    feed.state === 'complete' &&
    !feed.holds?.length &&
    !feed.current &&
    observed.length === cells.length &&
    observed.every(
      ({ row: r }) =>
        ({ correct: 'submitted', wrong: 'submitted', invalid: 'invalid', unfinished: 'limit' })[
          r.gpqaStatus
        ] === r.end &&
        r.reward === Number(r.gpqaStatus === 'correct') &&
        r.active > 0 &&
        Number.isFinite(r.active) &&
        Number.isSafeInteger(r.reasoning) &&
        r.reasoning >= 0 &&
        Number.isSafeInteger(r.generated) &&
        r.generated > 0 &&
        r.generated >= r.reasoning &&
        r.generated <= r.cap &&
        Number.isSafeInteger(r.closes) &&
        r.closes >= 0 &&
        r.closes <= r.generated &&
        repeatEvidence(r),
    )
  const stats = complete ? plan.lanes.flatMap((l) => futurePairs(feed, l.suite)) : []
  return Object.entries(plan.candidates).map(([id, parent]) => {
    const mask = plan.controls[id]
    const base = { id, parent, mask, observed: known ? observed.length : null, expected: cells.length }
    const panels = stats.filter((s) => s.arm === id)
    if (
      !complete ||
      panels.length !== plan.lanes.length * 3 ||
      !panels.every((p) => p.matched === p.expected && Number.isFinite(p.active))
    )
      return { ...base, outcome: 'pending' }
    const byJob = new Map(observed.map(({ row }) => [row.id + '/' + row.variant, row]))
    let masked = 0
    for (const lane of plan.lanes)
      for (const q of lane.ids) {
        if (
          byJob.get(q + '/' + parent).gpqaStatus === 'invalid' &&
          ['correct', 'wrong'].includes(byJob.get(q + '/' + mask).gpqaStatus)
        )
          masked++
      }
    const against = (ref) => panels.filter((s) => s.reference === ref)
    const total = (ref, key) => against(ref).reduce((sum, p) => sum + p[key], 0)
    const format = total(parent, 'format')
    const fixed = total(parent, 'corrected')
    const losses = total(parent, 'lost')
    const errors = panels.some((p) => p.lost || p.newWrong || p.newInvalid || p.newUnfinished)
    const loops = observed.some(
      ({ row }) => row.variant === id && (row.repeatScan || row.repeatTokens >= plan.execution.repeatHold),
    )
    const cost = against(parent).some((p) => p.active < -screeningLimits.maxActiveOverhead - 1e-12)
    const issues = []
    if (losses > screeningLimits.maxLost) issues.push('lost')
    if (format < screeningLimits.minFormatRecoveries) issues.push('format')
    if (screeningLimits.requireMaskAdvantage && format <= masked) issues.push('mask')
    const formatPass = !issues.length
    if (fixed < screeningLimits.minWrongToCorrect) issues.push('fixes')
    if (errors) issues.push('errors')
    if (loops) issues.push('loop')
    if (cost) issues.push('time')
    const outcome = !issues.length ? 'review' : formatPass ? 'format' : 'hold'
    return { ...base, format, fixed, masked, losses, issues, outcome }
  })
}
