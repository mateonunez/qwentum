// Inputs are already protocol-checked by Ultima. Never pool token budgets.
export function signals(panel, supplements = [], referenceOverride = '') {
  if (!panel || new Set(panel.ids).size !== panel.ids.length) return []
  const { ids, budget } = panel
  const arms = [...panel.arms]
  for (const extra of supplements) {
    if (
      extra?.budget !== budget ||
      extra.name !== panel.name ||
      extra.ids?.length !== ids.length ||
      !ids.every((id, i) => extra.ids[i] === id)
    )
      continue
    for (const arm of extra.arms) if (!arms.some((a) => a.name === arm.name)) arms.push(arm)
  }
  const events = []
  for (const arm of arms) {
    const name = arm.name
    if (name === 'Original') continue
    const reference =
      referenceOverride ||
      (name === 'H31' || /^H16\.(?!1$)/.test(name) ? 'H16.1' : name === 'H16.1' ? 'Original' : 'H31')
    if (name === reference) continue
    const base = arms.find((a) => a.name === reference)
    if (base?.rows.length !== ids.length || arm.rows.length !== ids.length) continue
    const pairs = ids.flatMap((id, i) => {
      const b = base.rows[i],
        r = arm.rows[i]
      if (!b || !r || ![r.ms, b.ms, r.reasoning, b.reasoning].every(Number.isFinite)) return []
      return [{ id, b, r, delta: r.reasoning - b.reasoning }]
    })
    if (!pairs.length) continue
    const idsFor = (fn) => pairs.filter(fn).map((p) => p.id)
    const gains = idsFor(({ r, b }) => r.status === 'correct' && b.status !== 'correct')
    const losses = idsFor(({ r, b }) => b.status === 'correct' && r.status !== 'correct')
    const fixes = idsFor(({ r, b }) => r.status === 'correct' && b.status === 'wrong')
    const recoveredLimits = idsFor(({ r, b }) => r.status === 'correct' && b.status === 'unfinished')
    const invalid = idsFor(({ r, b }) => r.status === 'invalid' && b.status !== 'invalid')
    const matchedPace = pairs.every(({ r, b }) => (r.targetDuty ?? 0.5) === (b.targetDuty ?? 0.5))
    const wrong = idsFor(({ r, b }) => r.status === 'wrong' && b.status !== 'wrong')
    const sum = (fn) => pairs.reduce((s, p) => s + fn(p), 0)
    const delta = sum((p) => p.delta)
    const driver = pairs.reduce((a, b) => (Math.abs(a.delta) >= Math.abs(b.delta) ? a : b))
    const fragile = pairs.length > 1 && delta !== 0 && Math.sign(delta) !== Math.sign(delta - driver.delta)
    const partial = pairs.length !== ids.length
    const reason = losses.length
      ? 'loss'
      : gains.length
        ? 'gain'
        : wrong.length
          ? 'wrong'
          : fragile
            ? 'fragile'
            : delta < 0
              ? 'saving'
              : delta > 0
                ? 'cost'
                : 'tie'
    events.push({
      budget,
      name,
      reference,
      n: pairs.length,
      total: ids.length,
      partial,
      gains,
      losses,
      fixes,
      recoveredLimits,
      invalid,
      wrong,
      reason,
      delta,
      fragile,
      same: sum(({ r, b }) => Number(!!r.sequence && r.sequence === b.sequence)),
      correct: sum(({ r }) => Number(r.status === 'correct')),
      driver: delta || driver.delta ? driver.id : null,
      without: delta - driver.delta,
      driverStatuses: [driver.b.status, driver.r.status],
      concentrated: pairs.length > 1 && delta !== 0 && driver.delta / delta >= 0.8,
      ms: matchedPace ? Math.round(sum(({ r, b }) => r.ms - b.ms)) : null,
      baseTokens: sum(({ b }) => b.reasoning),
    })
  }
  return events.sort(
    (a, b) =>
      Number(b.partial) - Number(a.partial) ||
      Number(b.name.startsWith('H31')) - Number(a.name.startsWith('H31')) ||
      b.name.localeCompare(a.name, 'en', { numeric: true }),
  )
}
