const count = (n) => Number.isSafeInteger(n) && n >= 0
const hash = (h) => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h)
const valid = (row, n) =>
  ['correct', 'wrong', 'invalid', 'unfinished'].every((s) => count(row?.[s])) &&
  row.correct + row.wrong + row.invalid + row.unfinished === n

// This reader accepts only the offline revision. A native study needs a different report.
export function readConvergence(plan, data) {
  if (
    plan?.revision !== 'P118.v1' ||
    plan.family !== 'semantic-convergence-v1' ||
    data?.family !== plan.family ||
    data.revision !== plan.revision ||
    data.observations !== plan.observations ||
    data.split !== 'development' ||
    data.supported !== false ||
    data.newGenerations !== 0 ||
    data.plan !== '2bbc8aa84350f0e23d8d48df6c7c3214c0e5d72bd21687e124efd84581e9e5a9' ||
    !hash(data.optionRows) ||
    !hash(data.comparator?.receiptDigest)
  )
    return null
  const d = data.development,
    r = d?.calibration,
    rows = d?.shadow
  if (
    !r ||
    r.restore !== 'missing' ||
    r.cloneAfterDraw !== null ||
    r.independent !== null ||
    !hash(r.featureDigest) ||
    !valid(r.fixedStatus, r.supported) ||
    r.supported !== plan.r2?.support ||
    !count(r.stable) ||
    !count(r.missing) ||
    !count(r.validStates) ||
    r.supported + r.missing !== plan.pilot?.groups * plan.r2.fixed?.length ||
    !count(r.excludedStates) ||
    r.validStates + r.excludedStates !== plan.pilot.groups * 513 ||
    d.rank !== plan.trigger?.rank ||
    !Number.isFinite(d.maxCloseError) ||
    d.maxCloseError < 0 ||
    d.maxCloseError >= 0.0001 ||
    !['fullAnswers', 'semanticAgreement', 'earlyCorrect', 'measuredTime'].every((k) => d[k] === null)
  )
    return null
  if (
    !Array.isArray(rows) ||
    rows.length !== plan.pilot.checkpoints.length ||
    !rows.every(
      (p, i) =>
        p?.t === plan.pilot.checkpoints[i] &&
        count(p.observed) &&
        p.observed <= plan.pilot.groups &&
        ['first', 'freeze', 'quiet', 'random'].every((k) => count(p[k]) && p[k] <= p.observed) &&
        p.first <= p.freeze &&
        p.freeze <= p.quiet,
    )
  )
    return null
  if (
    !['freeze', 'quiet', 'time', 'confidence', 'margin', 'random'].every((k) => {
      const p = d.policies?.[k]
      return count(p?.exits) && count(p.differences) && Math.max(p.exits, p.differences) <= plan.pilot.groups
    }) ||
    rows.reduce((a, p) => a + p.first, 0) !== d.policies.freeze.exits ||
    d.policies.freeze.differences !== 0
  )
    return null
  const panels = data.comparator.panels
  if (
    !Array.isArray(panels) ||
    panels.length !== 2 ||
    !panels.every((row, i) => {
      const p = row?.paired
      if (row?.suite !== ['gpqa-short', 'gpqa-long'][i] || row.planned !== [11, 20][i]) return false
      if (p === null) return true
      if (
        !count(p?.n) ||
        p.n === 0 ||
        p.n !== row.planned ||
        ![
          'sameWrong',
          'wrongAgain',
          'loss',
          'gain',
          'wrongToCorrect',
          'unfinishedToCorrect',
          'invalidToCorrect',
          'sameCorrect',
          'earlier',
          'common',
          'commonNonempty',
        ].every((k) => count(p[k]) && p[k] <= p.n)
      )
        return false
      if (
        ![p.original, p.h2].every(
          (o) =>
            valid(o, p.n) &&
            count(o.reasoning) &&
            count(o.emitted) &&
            o.reasoning <= o.emitted &&
            Number.isFinite(o.activeSeconds) &&
            o.activeSeconds > 0,
        )
      )
        return false
      return (
        p.original.correct + p.gain - p.loss === p.h2.correct &&
        p.gain === p.wrongToCorrect + p.unfinishedToCorrect + p.invalidToCorrect &&
        p.sameCorrect === p.original.correct - p.loss &&
        p.unfinishedToCorrect <= p.original.unfinished &&
        p.invalidToCorrect <= p.original.invalid &&
        p.sameWrong <= p.wrongAgain &&
        p.wrongAgain + p.wrongToCorrect <= p.original.wrong &&
        p.commonNonempty <= p.common &&
        p.common <= p.earlier &&
        Array.isArray(p.examples) &&
        p.examples.every(
          (x) =>
            /^E\d+$/.test(x?.id) &&
            typeof x.common === 'boolean' &&
            Number.isSafeInteger(x.savedEmitted) &&
            Number.isSafeInteger(x.savedReasoning),
        )
      )
    })
  )
    return null
  return {
    calibration: r,
    shadow: rows,
    policies: d.policies,
    panels,
    same: d.policies.quiet.differences === 0,
    natural: plan.pilot.groups * plan.pilot.seeds.length,
    ceiling: plan.pilot.groups * plan.pilot.seeds.length * plan.pilot.checkpoints.length,
  }
}
