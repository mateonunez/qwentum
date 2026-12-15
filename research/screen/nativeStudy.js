// Native development evidence never contributes rows to a campaign or grants promotion.
const sha = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const count = (n, limit) => Number.isSafeInteger(n) && n >= 0 && n <= limit
const outcomes = ['correct', 'wrong', 'invalid', 'unfinished']
const graded = (r, n) =>
  outcomes.every((k) => count(r?.[k], n)) && outcomes.reduce((total, k) => total + r[k], 0) === n
const paired = (row, n) =>
  row?.all === n &&
  graded(row, n) &&
  count(row.strictLost, row.originalCorrect) &&
  count(row.strictGained, n - row.originalCorrect) &&
  row.originalCorrect - row.strictLost + row.strictGained === row.correct &&
  count(row.semanticCorrect, n) &&
  count(row.semanticWrong, n) &&
  count(row.unknown, n) &&
  row.semanticCorrect + row.semanticWrong + row.unknown === n

function validPilot(p, pilot) {
  const n = pilot.groups * pilot.seeds.length
  const probes = n * pilot.checkpoints.length
  if (
    p?.eligible !== false ||
    p.nativeSavings !== null ||
    p.groups !== pilot.groups ||
    !graded(p.original, n) ||
    !count(p.reached, probes) ||
    !count(p.missing, probes) ||
    p.reached + p.missing !== probes ||
    !count(p.emitted, n * pilot.cap) ||
    p.emitted < n ||
    !count(p.reasoning, p.emitted) ||
    !count(p.sameWithoutMotion, n) ||
    !Array.isArray(p.first) ||
    p.first.length !== pilot.checkpoints.length ||
    !p.first.every((v) => count(v, n))
  )
    return false
  let reached = 0
  for (const t of pilot.checkpoints) {
    const r = p.perStep?.[t]
    if (!count(r?.missing, n) || !(r.missing === n ? r.pairs === null : paired(r.pairs, n - r.missing)))
      return false
    reached += n - r.missing
  }
  if (reached !== p.reached) return false
  const exits = p.first.reduce((a, b) => a + b, 0)
  return ['freeze', 'quiet', 'random', 'time', 'confidence', 'margin'].every((name) => {
    const rule = p.policies?.[name]
    const matched = ['time', 'confidence', 'margin'].includes(name)
    if (rule === null) return matched
    if (
      !paired(rule?.pairs, n) ||
      rule.pairs.originalCorrect !== p.original.correct ||
      !Number.isSafeInteger(rule.savedEmitted) ||
      !Number.isSafeInteger(rule.savedReasoning)
    )
      return false
    const selected = rule.triggered === null ? 0 : rule.triggered?.all
    return (
      count(selected, n) &&
      (selected === 0 || paired(rule.triggered, selected)) &&
      ((!matched && name !== 'freeze') || selected === exits)
    )
  })
}

function validExact(x, cap) {
  if (x?.eligible !== false || x.groups !== 1 || typeof x.matchesPilot !== 'boolean') return false
  const n = x.controls?.serial?.count
  let same = true
  for (const name of ['serial', 'text', 'signs', 'repeat']) {
    const r = x.controls?.[name]
    if (
      !count(r?.count, cap) ||
      !r.count ||
      !Number.isFinite(r.seconds) ||
      r.seconds <= 0 ||
      !Array.isArray(r.histogram) ||
      r.histogram.length !== 5 ||
      !r.histogram.every((v) => count(v, r.count)) ||
      r.histogram.reduce((a, v, i) => a + v * (i + 1), 0) > r.count
    )
      return false
    if (r.firstDifference !== null) {
      if (name === 'serial' || !count(r.firstDifference, Math.min(n, r.count) - (n === r.count ? 1 : 0)))
        return false
      if (
        ['text', 'signs'].includes(name) &&
        (!count(
          r.fork?.checks,
          r.histogram.reduce((a, b) => a + b, 0),
        ) ||
          typeof r.fork.tieBeforeDifference !== 'boolean')
      )
        return false
      same = false
    } else if (r.count !== n) return false
  }
  return x.parity === same
}

function validSchedules(data, arms, plan) {
  const valid = (row, n) =>
    Array.isArray(row) &&
    row.length === arms.length + 1 &&
    row.every((x) => count(x, n)) &&
    row.reduce((a, b) => a + b, 0) === n
  if (
    !valid(data?.agreement, plan.r2.support) ||
    !arms.every((k) => count(data.sixCorrect?.[k], plan.pilot.groups))
  )
    return false
  return ['H16', 'H37', 'H31'].every((name) => {
    const r = data.schedules?.[name]
    return (
      count(r?.selected, plan.pilot.groups) &&
      r.selected > 0 &&
      valid(r.agreement, r.selected) &&
      r.agreement[0] === 0 &&
      arms.every((k) => graded(r.outcomes?.[k], r.selected)) &&
      r.outcomes.reset.correct === r.selected &&
      r.agreement.reduce((a, v, i) => a + v * i, 0) === arms.reduce((a, k) => a + r.outcomes[k].correct, 0)
    )
  })
}

function validTransitions(counts, pilot) {
  const { triggered, pairs } = pilot.policies.freeze
  for (const before of outcomes) {
    if (!outcomes.every((after) => count(counts?.[before]?.[after], pilot.original[before]))) return false
    const entered = outcomes.reduce((n, k) => n + counts[k]?.[before], 0)
    const left = outcomes.reduce((n, k) => n + counts[before][k], 0)
    if (
      left > pilot.original[before] ||
      entered !== (triggered?.[before] ?? 0) ||
      pilot.original[before] - left + entered !== pairs[before]
    )
      return false
  }
  return (
    (triggered?.originalCorrect ?? 0) - counts.correct.correct === pairs.strictLost &&
    (triggered?.correct ?? 0) - counts.correct.correct === pairs.strictGained
  )
}

export function readNativeStudy(data, plan, policy) {
  if (
    data?.revision !== 'UD-FWP-native-v1' ||
    data.split !== 'development' ||
    !sha(data.study) ||
    !sha(policy) ||
    data.policy !== policy ||
    !['calibration', 'pilot', 'exact'].every((k) => sha(data.outputs?.[k]))
  )
    return null
  const { r2, P117, P118, sensitivity, earlyTransitions } = data
  const arms = ['reset', plan.r2.clone, ...plan.r2.independentSeeds]
  const n = plan.r2.support,
    clone = r2?.cloneAfterDraw
  if (
    clone?.paired !== n ||
    !count(clone.changedFirst, n) ||
    !count(clone.changedStatus, n) ||
    !count(r2.direct, n) ||
    !count(r2.changedDirect, r2.direct) ||
    !count(r2.predicted, r2.changedDirect) ||
    r2.confirmed !== r2.predicted ||
    !count(r2.stableStatus, n) ||
    !arms.every((k) => graded(r2.outcomes?.[k], n)) ||
    !validSchedules(sensitivity, arms, plan) ||
    !validPilot(P118, plan.pilot) ||
    !Number.isSafeInteger(P118.policies.freeze.withoutBest) ||
    !validTransitions(earlyTransitions, P118) ||
    !validExact(P117, plan.pilot.cap)
  )
    return null
  return { r2, P117, P118, sensitivity, earlyTransitions }
}
