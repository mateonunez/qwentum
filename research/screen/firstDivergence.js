import plan from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }

export const candidates = ['H16.3', 'H37', 'H16.2', 'H29']
const grades = ['correct', 'wrong', 'invalid', 'unfinished']
const count = (x) => Number.isSafeInteger(x) && x >= 0
const vector = (v, n) => Array.isArray(v) && v.length === n && Array.from(v).every(count)
const sum = (v) => v.reduce((a, b) => a + b, 0)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function validGroup(g, cap, identical) {
  if (!vector(g?.transitions, 16) || !vector(g.emitted, 2) || !vector(g.reasoning, 2)) return false
  const n = sum(g.transitions)
  return n > 0 && g.emitted.every((x, i) => x >= n && x <= cap * n && x >= g.reasoning[i]) &&
    (!identical || (g.transitions.every((x, i) => i % 5 === 0 || !x) &&
      g.emitted[0] === g.emitted[1] && g.reasoning[0] === g.reasoning[1]))
}

function validControl(c) {
  return [c?.total, c?.noLoss, c?.affordable, c?.matched].every(count) &&
    c.affordable > 0 && c.affordable <= c.total && c.noLoss <= c.total &&
    c.matched <= Math.min(c.affordable, c.noLoss)
}

// Each 4 × 4 matrix pairs Original (row) with the edited answer (column).
// Route entire groups. No status, question or future token selects the branch.
function tally(groups, policy) {
  const out = { correct: 0, wrong: 0, invalid: 0, unfinished: 0, emitted: 0, reasoning: 0,
    corrections: 0, recovered: 0, unfinishedToWrong: 0, lost: 0, newWrong: 0, newInvalid: 0, newUnfinished: 0 }
  for (const [split, g] of groups) {
    const take = policy === 'edited' || (policy === 'replay' && split === 'close')
    out.emitted += g.emitted[+take]
    out.reasoning += g.reasoning[+take]
    g.transitions.forEach((n, k) => {
      const before = Math.floor(k / 4)
      const after = take ? k % 4 : before
      out[grades[after]] += n
      if (before === after) return
      if (after === 0) out[before === 1 ? 'corrections' : 'recovered'] += n
      else out[['', 'newWrong', 'newInvalid', 'newUnfinished'][after]] += n
      if (before === 0) out.lost += n
      if (before === 3 && after === 1) out.unfinishedToWrong += n
    })
  }
  return out
}

export function readDivergence(r) {
  const c = r?.controls
  if (r?.revision !== 'P119.v1' || r.plan !== plan.digest || r.native !== false || r.latency !== null ||
      r.receipt !== 'dd73757483034fda6620e1b252d4ebfa44caefa9702ad3b6858597fff4eb2610' ||
      r.source !== '21291c9840fde91b012a7d1f5803be1e6bef196407f53a854eb4b9867a52cbd2' ||
      !/^[a-f0-9]{64}$/.test(r.implementation) || !same(r.grades, grades) ||
      c?.arm !== candidates[0] || !same(c.boundaries, [80, 128, 192, 256, 384, 512]) ||
      !validControl(c.panel) || !validControl(c.timing) || c.timing.total > c.panel.total ||
      c.timing.noLoss !== c.timing.total) return null
  for (const { suite, ids, caps } of plan.lanes) {
    let baseline
    for (const arm of candidates) {
      const bins = r.panels?.[suite]?.[arm]
      if (!bins?.close || !bins.continue) return null
      const pairs = Object.entries(bins)
      if (pairs.some(([key, g]) => !['close', 'continue', 'keep'].includes(key) ||
          !validGroup(g, caps[0], key === 'keep'))) return null
      const original = tally(pairs, 'original')
      if (sum(grades.map((k) => original[k])) !== ids.length || (baseline && !same(original, baseline))) return null
      baseline = original
    }
  }
  return r
}

export function compareDivergence(report, arm, panel) {
  if (!candidates.includes(arm) || !['all', 'gpqa-short', 'gpqa-long'].includes(panel)) return null
  const data = readDivergence(report)
  if (!data) return null
  const groups = plan.lanes.filter(({suite}) => panel === 'all' || suite === panel)
    .flatMap(({suite}) => Object.entries(data.panels[suite][arm]))
  const counts = { close: 0, continue: 0, keep: 0 }
  for (const [k, g] of groups) counts[k] += sum(g.transitions)
  return {
    counts, n: sum(Object.values(counts)), original: tally(groups, 'original'),
    edited: tally(groups, 'edited'), replay: tally(groups, 'replay'),
    controls: arm === data.controls.arm && panel === 'all' ? data.controls : null,
  }
}
