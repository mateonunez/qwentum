import shortPlan from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import longPlan from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { jobs } from './contracts.js'
import { runCells } from './runResults.js'
import { summarize } from './budgetResults.js'

export const supplementJobs = jobs(shortPlan)
const panels = [shortPlan, longPlan].map((plan) => {
  const suite = plan.lanes[0].suite
  const original = jobs(future).filter(j => j.suite === suite)
  return {
    plan, suite, variant: plan.variants[0], jobs: jobs(plan), original,
    controls: original.filter(j => j.variant === plan.reference),
    grades: plan === shortPlan ? 'shortGrades' : 'longGrades',
  }
})

// The two releases share prompts, sampler and cap. Job indices and traces are local to each release.
function completePanel(list, report) {
  const cells = runCells(list, report)
  if (!cells.every(({ graded, row }) => graded &&
    ({ correct:'submitted', wrong:'submitted', invalid:'invalid', unfinished:'limit' })[row.gpqaStatus] === row.end &&
    row.reward === Number(row.gpqaStatus === 'correct'))) return null
  return cells
}

// The parent gets a fresh session on resume. A sealed panel still matches after that rotation.
function matchedPanel(parent, feed) {
  if (parent?.digest !== future.digest || !feed?.parentSession || !parent.session) return null
  const panel = panels.find(p => p.plan.digest === feed.digest)
  if (!panel) return null
  const digest = parent[panel.grades]
  if (feed.parentGrades || digest)
    return /^[a-f0-9]{64}$/.test(feed.parentGrades) && feed.parentGrades === digest ? panel : null
  return feed.parentSession === parent.session ? panel : null
}

// Only project a complete linked supplement into the reader. Never add rows to either receipt.
export function linkedPanel(parent, feed) {
  const panel = matchedPanel(parent, feed)
  if (!panel || !feed.session || feed.session === parent.session ||
      ![parent,feed].every(r => /^[a-f0-9]{64}$/.test(r.protocol) && Array.isArray(r.rows)) ||
      parent.state === 'stale' || feed.state !== 'complete' || feed.current || feed.holds?.length ||
      (panel.plan === longPlan && parent.state !== 'complete') ||
      feed.rows.length !== panel.jobs.length || parent.rows.filter(r => r.suite === panel.suite).length !== panel.original.length ||
      parent.current?.suite === panel.suite || parent.holds?.some(r => r.suite === panel.suite) ||
      !completePanel(panel.original, parent)) return null
  const cells = completePanel(panel.jobs, feed)
  if (!cells?.every(({row}) => [panel.plan.reference,panel.plan.edited].includes(row.route) &&
      Number.isSafeInteger(row.decisionIndex) && row.decisionIndex >= 0 &&
      Number.isSafeInteger(row.generated) && row.decisionIndex < row.generated && row.generated <= row.cap)) return null
  return { ...panel, feed, cells, parent }
}

export function linkedPanels(parent, ...feeds) {
  return panels.flatMap(({ plan }) => {
    const linked = linkedPanel(parent, feeds.find(f => f?.digest === plan.digest))
    return linked ? [linked] : []
  })
}

// Partial pairs can be inspected before the whole supplement is eligible for ranking.
export function divergencePairs(feed, parent) {
  const panel = matchedPanel(parent, feed)
  if (!panel) return null
  const grades = (list, report) => new Map(runCells(list, report).filter(c => c.graded &&
    ['correct', 'wrong', 'invalid', 'unfinished'].includes(c.row.gpqaStatus)).map(c => [c.job.id, c.row]))
  const original = grades(panel.controls, parent)
  const pairs = [...grades(panel.jobs, feed)].filter(([id, row]) => original.get(id)?.cap === row.cap)
    .map(([id, row]) => [original.get(id), row])
  if (!pairs.length) return null
  const count = test => pairs.filter(([a,b]) => test(a.gpqaStatus,b.gpqaStatus)).length
  return {
    original: summarize(pairs.map(([a]) => a)),
    candidate: summarize(pairs.map(([,b]) => b)),
    fixed: count((a,b) => a === 'wrong' && b === 'correct'),
    recoveredInvalid: count((a,b) => a === 'invalid' && b === 'correct'),
    recoveredLimit: count((a,b) => a === 'unfinished' && b === 'correct'),
    lost: count((a,b) => a === 'correct' && b !== 'correct'),
    newWrong: count((a,b) => a !== 'wrong' && b === 'wrong'),
    newInvalid: count((a,b) => a !== 'invalid' && b === 'invalid'),
    newUnfinished: count((a,b) => a !== 'unfinished' && b === 'unfinished'),
  }
}
