import plan from '../../benchmark/first-passage-v1.json' with { type: 'json' }

const grades = ['correct', 'wrong', 'invalid', 'unfinished']
const statistics = ['chi', 'motion', 'inverseGap', 'constant']
const average = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null
const valid = (row) => row.status === 'correct' || row.status === 'wrong'
const finite = (n) => Number.isFinite(n) && n >= 0

// Pair changing edges with stable edges within the same question. The signal is
// always read at the left endpoint. The right endpoint supplies only the label.
export function compareEdges(points) {
  const edges = []
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i], b = points[i + 1]
    if (b.t !== a.t + 1 || !valid(a) || !valid(b)) continue
    edges.push({ t: a.t, flip: a.status !== b.status, chi: a.chi, motion: a.motion,
      inverseGap: 1 / (a.gap + plan.epsilon), constant: 0 })
  }
  const changes = edges.filter(e => e.flip)
  const stable = edges.filter(e => !e.flip)
  const scores = Object.fromEntries(statistics.map(key => [
    key, average(changes.flatMap(c => stable.map(s => 0.5 + 0.5 * Math.sign(c[key] - s[key])))),
  ]))
  return { edges, flips: changes.length, scores }
}

export function summarize(groups) {
  const eligible = groups.filter(g => g.scores.chi !== null)
  const score = (set, key) => average(set.map(g => g.scores[key]))
  const scores = Object.fromEntries(statistics.map(key => [key, score(eligible, key)]))
  const wins = (set) => plan.controls.every(key => score(set, 'chi') > score(set, key))
  const enough = eligible.length >= 3
  const robust = enough && wins(eligible) && eligible.every(g => wins(eligible.filter(z => z !== g)))
  return {
    scores, informative: eligible.length, decision: !enough ? 'sparse' : robust ? 'retest' : 'drop',
    flips: groups.reduce((s, g) => s + g.flips, 0),
    pairs: groups.reduce((s, g) => s + g.edges.length, 0),
    excluded: groups.reduce((s, g) => s + g.points.length - 1 - g.edges.length, 0),
  }
}

export function analyze(report) {
  if (report?.revision !== plan.revision || !Array.isArray(report.points) ||
      report.points.length !== 19 || report.duty !== 0.5 ||
      ![report.elapsedSeconds, report.readyMs, report.pauseSeconds, report.busySeconds, report.monitorSeconds].every(finite))
    throw Error('P116 incomplete report')
  let calls = 0
  const groups = plan.windows.map(({ question, start, lane, anchors }) => {
    const points = anchors.map((anchor, i) => {
      const t = start + i
      const row = report.points.find(r => r.question === question && r.t === t)
      if (!row || row.anchor !== anchor || !grades.includes(row.status) ||
          !Number.isInteger(row.emitted) || row.emitted <= t || row.emitted > (lane === 'short' ? 1024 : 4096) ||
          typeof row.ended !== 'boolean' || (valid(row) && !row.ended) || (anchor && !valid(row)) ||
          ![row.chi, row.motion, row.gap, row.activeMs].every(finite) ||
          Math.abs(row.chi - row.motion / (row.gap + plan.epsilon)) > 1e-10 * Math.max(1, row.chi))
        throw Error('P116 inconsistent point')
      calls += row.emitted
      return row
    })
    return { question, lane, points, ...compareEdges(points) }
  })
  if (calls !== report.calls || report.points.some((r, i) => (i < 13) !== Boolean(r.anchor)))
    throw Error('P116 inconsistent accounting')
  const lanes = Object.fromEntries(['short', 'long'].map(l => [l, summarize(groups.filter(g => g.lane === l))]))
  return { groups, lanes }
}

export function readStudy(report) {
  try {
    return analyze(report)
  } catch {
    return null
  }
}
