import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { jobs } from './contracts.js'
import { runCells } from './runResults.js'

// Only matched questions from this release. Empty pairs have no estimates.
export function futurePairs(feed, suite) {
  const lane = plan.lanes.find(l => l.suite === suite)
  if (!lane) return []
  const cells = runCells(jobs(plan), feed?.digest === plan.digest ? feed : null)
  const records = new Map(cells.filter(c => c.graded && c.job.suite === suite &&
    ['correct', 'wrong', 'invalid', 'unfinished'].includes(c.row.gpqaStatus))
    .map(({ row }) => [row.variant + '/' + row.id, row]))
  return Object.entries(plan.candidates).flatMap(([arm, parent]) =>
    [parent, plan.controls[arm], 'Original'].map(reference => {
      const pairs = lane.ids.map(id => [reference, arm].map(k => records.get(k + '/' + id)))
        .filter(([a,b]) => a && b)
      const result = { arm, reference, matched: pairs.length, expected: lane.ids.length }
      if (!pairs.length) return result
      const count = test => pairs.filter(([a,b]) => test(a.gpqaStatus, b.gpqaStatus)).length
      const saving = k => {
        if (!pairs.every(p => p.every(row => Number.isFinite(row[k])))) return null
        const sum = i => pairs.reduce((s,p) => s + p[i][k], 0)
        return sum(0) > 0 ? 1 - sum(1) / sum(0) : null
      }
      return {
        ...result,
        format: count((a,b) => a === 'invalid' && ['correct','wrong'].includes(b)),
        fromInvalid: count((a,b) => a === 'invalid' && b === 'correct'),
        fromLimit: count((a,b) => a === 'unfinished' && b === 'correct'),
        corrected: count((a,b) => a === 'wrong' && b === 'correct'),
        lost: count((a,b) => a === 'correct' && b !== 'correct'),
        newWrong: count((a,b) => a !== 'wrong' && b === 'wrong'),
        newInvalid: count((a,b) => a !== 'invalid' && b === 'invalid'),
        newUnfinished: count((a,b) => a !== 'unfinished' && b === 'unfinished'),
        repeats: pairs.every(([,b]) => Number.isInteger(b.closes))
          ? pairs.filter(([,b]) => b.closes > 1).length : null,
        reasoning: saving('reasoning'), tokens: saving('generated'), active: saving('active'),
      }
    }))
}
