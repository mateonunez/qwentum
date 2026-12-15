const count = (n) => Number.isSafeInteger(n) && n >= 0
const fields = (row, keys) => keys.every((k) => count(row?.[k]))
const matches = (a, b) => a && b && a.anchors === b.anchors && a.eligible === b.eligible
const pair = [
  'anchors',
  'eligible',
  'binaryExact',
  'textExact',
  'gained',
  'lost',
  'binaryMatched',
  'textMatched',
]
const modes = ['binary', 'text', 'aligned']
const validPair = (p) =>
  fields(p, pair) &&
  p.eligible <= p.anchors &&
  p.binaryExact <= p.eligible &&
  p.textExact <= p.eligible &&
  p.binaryExact - p.textExact === p.gained - p.lost

// These are aggregate replay counts. A missing measurement must not render as a zero.
export function readMemory(data) {
  const r = data?.replay,
    c = data?.controls,
    d = data?.readout
  if (
    data?.family !== 'interference-memory-v1' ||
    data.split !== 'development' ||
    data.observations !== '3058f3cd830bac1c5367508f22ca4f7b13d6c57d37fcbdcb6bfb8ae7430784e4' ||
    r?.dimensions !== 2048 ||
    r.horizon !== 4 ||
    !Array.isArray(r.ends) ||
    r.ends.length !== 6 ||
    !Array.isArray(r.perPrompt) ||
    r.perPrompt.length !== r.ends.length ||
    !c ||
    !d
  )
    return null
  const { overall, ambiguous, perPrompt, example, nonOverlap: ledger } = r
  if (
    ![overall, ambiguous, r.early, r.late, ...perPrompt].every(validPair) ||
    !pair.every(
      (k) => overall[k] === perPrompt.reduce((n, p) => n + p[k], 0) && overall[k] === r.early[k] + r.late[k],
    ) ||
    !matches(overall, d) ||
    ambiguous.anchors !== d.ambiguous ||
    c.ambiguous?.anchors !== d.ambiguous ||
    !count(c.ambiguous.reachable) ||
    c.ambiguous.reachable < Math.max(ambiguous.binaryExact, ambiguous.textExact) ||
    !fields(r.coverage, ['chainable', 'novel', 'longest']) ||
    r.coverage.novel !== d.novel ||
    !perPrompt.every((p, i) => p.prompt === 'D' + (i + 1) && p.anchors === r.ends[i] - 12)
  )
    return null
  if (
    !fields(example, ['end', 'suffix']) ||
    example.prompt !== 'D5' ||
    !Array.isArray(example.donors) ||
    example.donors.length !== 3 ||
    !example.donors.every(
      (x, i, donors) =>
        fields(x, ['end', 'agreement', 'matched']) &&
        (i === 0 || x.end > donors[i - 1].end) &&
        x.end + r.horizon <= example.end &&
        x.agreement <= r.dimensions &&
        x.matched <= r.horizon,
    )
  )
    return null
  if (
    !['recent', 'sign', 'aligned32', 'cosine', 'blockVote', 'bag32'].every((k) =>
      count(c.ambiguous.policies?.[k]?.exact),
    ) ||
    c.ambiguous.policies.sign.exact !== ambiguous.binaryExact ||
    c.ambiguous.policies.recent.exact !== ambiguous.textExact ||
    !count(c.lagged?.anchors) ||
    !['lag0', 'lag1', 'lag2', 'lag4', 'lag8', 'recent'].every((k) => count(c.lagged.policies?.[k]?.exact)) ||
    !count(c.shuffles) ||
    ![0, 32].every((n, i) => c.shuffled?.[i]?.ageBin === n && Number.isFinite(c.shuffled[i].meanExact)) ||
    !['globalSum', 'suffixSum', 'suffixMean', 'fallbackMean', 'binary', 'positionSum'].every((k) =>
      count(d.policies?.[k]?.full),
    ) ||
    !fields(d.policies.positionSum, ['novelFull', 'novelOffers']) ||
    !count(d.policies.fallbackMean.attempts) ||
    !count(d.policies.binary.attempts) ||
    d.policies.binary.full !== overall.binaryExact
  )
    return null
  if (
    !ledger ||
    !Array.isArray(data.budget) ||
    data.budget.length !== 4 ||
    d.policies.binary.attempts !== ledger.binary?.attempts ||
    ledger.fullPositions !== overall.anchors + r.ends.length * r.horizon ||
    ![1, 2, 4, 8].every(
      (n, i) =>
        data.budget?.[i]?.minSuffix === n &&
        modes.every((mode) => {
          const p = data.budget[i][mode]
          return (
            fields(p, ['singles', 'checks', 'rejected', 'matched']) &&
            p.rejected <= p.checks &&
            p.singles + p.checks + p.matched === ledger.fullPositions
          )
        }),
    )
  )
    return null
  for (const k of ['text', 'binary']) {
    const p = ledger[k],
      b = data.budget[0][k]
    if (
      !fields(p, ['rounds', 'singles', 'tailSingles', 'fullRounds', 'attempts']) ||
      !Array.isArray(p.histogram) ||
      p.histogram.length !== 5 ||
      !p.histogram.every(count) ||
      p.histogram.reduce((a, n) => a + n, 0) !== b.checks ||
      p.attempts !== b.checks ||
      p.histogram.reduce((a, n, i) => a + n * i, 0) !== b.matched ||
      b.rejected !== p.attempts - p.histogram[4] ||
      p.singles + p.attempts !== p.rounds ||
      p.fullRounds !== p.rounds + p.tailSingles ||
      p.fullRounds !== b.singles + b.checks
    )
      return null
  }
  if (
    ledger.savedRounds !== ledger.text.rounds - ledger.binary.rounds ||
    ledger.fullSavedRounds !== ledger.text.fullRounds - ledger.binary.fullRounds ||
    ledger.serialBreakEven !== (overall.anchors - ledger.binary.singles) / ledger.binary.attempts ||
    ledger.fullSerialBreakEven !==
      (ledger.fullPositions - data.budget[0].binary.singles) / ledger.binary.attempts
  )
    return null
  return data
}

// Units are serial steps. Include the same horizon for every policy, even at the last incomplete block.
export function priceMemory(data, gate, check, rollback, key) {
  if (!readMemory(data) || ![check, rollback, key].every((x) => Number.isFinite(x) && x >= 0)) return null
  const row = data.budget.find((r) => r.minSuffix === gate)
  if (!row) return null
  const serial = data.replay.nonOverlap.fullPositions
  const cost = (p) => p.singles + p.checks * check + p.rejected * rollback
  const cheapest = (rows) =>
    rows
      .flatMap((r) => ['text', 'aligned'].map((mode) => ({ gate: r.minSuffix, mode, cost: cost(r[mode]) })))
      .reduce((a, b) => (a.cost <= b.cost ? a : b))
  const plain = cost(row.binary)
  const best = cheapest(data.budget)
  return {
    serial,
    binary: plain + serial * key,
    same: cheapest([row]),
    best,
    maxKeyCost: (Math.min(serial, best.cost) - plain) / serial,
  }
}
