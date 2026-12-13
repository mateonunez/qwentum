export const correct = (row) => row?.status === 'correct'
export const differs = (rows) => rows.some((r) => r.status !== rows[0].status || r.choice !== rows[0].choice)

export function compareQuestions({ arms, ids }) {
  const cases = ids.map((id, i) => {
    const rows = arms.map((arm) => arm.rows[i])
    const ready = rows.every(Boolean)
    const gain = ready && !correct(rows[0]) && rows.slice(1).some(correct)
    const loss = ready && correct(rows[0]) && rows.slice(1).some((r) => !correct(r))
    const base = rows[0]?.reasoning
    const deltas = rows.map((r, j) => {
      if (!j || r?.reasoning == null || base == null) return null
      const tokens = r.reasoning - base
      return { tokens, percent: base ? (100 * tokens) / base : null }
    })
    const changedReasoning = ready && deltas.some((d) => d && d.tokens !== 0)
    return { id, rows, ready, gain, loss, different: ready && differs(rows), deltas, changedReasoning }
  })
  const matched = cases.filter((q) => q.ready)
  const stats = arms.map(({ rows }, i) => {
    const s = {
      done: rows.filter(Boolean).length,
      correct: 0,
      wrong: 0,
      unfinished: 0,
      invalid: 0,
      fixes: 0,
      deliveries: 0,
      losses: 0,
      tokens: 0,
      reasoning: 0,
      ms: 0,
      pauseMs: 0,
      wallMs: 0,
    }
    for (const q of matched) {
      const row = q.rows[i]
      const base = q.rows[0]
      s[row.status]++
      s.tokens += row.emitted
      s.reasoning += row.reasoning
      s.ms += row.ms
      s.pauseMs += row.pauseMs ?? 0
      s.wallMs += row.wallMs ?? row.ms
      if (correct(base) && !correct(row)) s.losses++
      if (!correct(base) && correct(row)) {
        if (base.status === 'wrong') s.fixes++
        else s.deliveries++
      }
    }
    return s
  })
  if (matched.length)
    for (const s of stats) {
      s.reasoningSavings = stats[0].reasoning ? 100 * (1 - s.reasoning / stats[0].reasoning) : null
      s.tokenSavings = stats[0].tokens ? 100 * (1 - s.tokens / stats[0].tokens) : null
      s.timeSavings = stats[0].ms ? 100 * (1 - s.ms / stats[0].ms) : null
    }
  return { cases, stats, count: matched.length, done: stats.reduce((sum, s) => sum + s.done, 0) }
}

export function phaseSelection(statuses, pinned, last) {
  const running = statuses.findLastIndex((status) => status === 'running' || status === 'starting')
  const fallback = statuses[last] && statuses[last] !== 'queued' && statuses[last] !== 'paused' ? last : 0
  return { running, stage: pinned ?? (running >= 0 ? running : fallback) }
}

// Keep diagnostic replays visible in the grid, outside every arm's score.
export function excludeCalibration({ ids, arms }, calibration) {
  const keep = ids.map((_, i) => i).filter((i) => !calibration.includes(ids[i]))
  return {
    ids: keep.map((i) => ids[i]),
    arms: arms.map(({ rows }) => ({ rows: keep.map((i) => rows[i]) })),
  }
}

// Counts are descriptive until the group finishes. Deltas compare identical IDs only.
export function liveStats(panel) {
  return panel.arms.map((arm, i) => {
    const own = compareQuestions({ ids: panel.ids, arms: [arm] })
    if (!own.count) return null
    const pair = compareQuestions({ ids: panel.ids, arms: [panel.arms[0], arm] })
    const deltas = pair.stats[1]
    return {
      ...own.stats[0],
      paired: pair.count,
      losses: i && pair.count ? deltas.losses : null,
      tokenSavings: deltas.tokenSavings,
      reasoningSavings: deltas.reasoningSavings,
      timeSavings: deltas.timeSavings,
    }
  })
}

// A partial column may already show a disagreement. Missing rows never count as losses.
export function liveCases(cases) {
  return cases.map((q) => {
    const present = q.rows.filter(Boolean)
    const base = q.rows[0]
    return {
      ...q,
      different: present.length > 1 && differs(present),
      gain: !!base && !correct(base) && present.some(correct),
      loss: correct(base) && present.some((r) => !correct(r)),
      changedReasoning: q.deltas.some((d) => d && d.tokens !== 0),
    }
  })
}

// Compare completed versions on a fixed set of prompts. Once a whole panel
// closes, include the next panel only when every selected version finishes it.
export function ultimaStandings(lanes, reports, arms, reference = 0) {
  const graded = arms.map(() => 0)
  const panels = lanes.map((lane, index) => {
    const report = excludeCalibration(reports[index], lane.calibration)
    const size = lane.ids.filter((id) => !lane.calibration.includes(id)).length
    const counts = report.arms.map(({ rows }, i) => {
      const count = rows.filter(Boolean).length
      graded[i] += count
      return count
    })
    return { lane, report, size, counts, index }
  })
  const complete = panels.filter((p) => p.size && p.counts.every((n) => n === p.size))
  const open = panels.find((p) => p.counts.some(Boolean) && !complete.includes(p))
  const included = complete.length ? complete : open ? [open] : []
  const standings = aggregatePanels(
    included.map((p) => p.lane),
    included.map(({ report, counts, size }) => ({
      ids: report.ids,
      arms: report.arms.map((arm, i) => (counts[i] === size ? arm : { rows: [] })),
    })),
    arms,
    reference,
  )

  // Only the active version gets a moving estimate. The estimate uses its own
  // panel and compares the same answered prompts against finished versions.
  let preview = null
  if (open) {
    const { lane, report, counts, size, index } = open
    const i = counts.findIndex((n) => n > 0 && n < size)
    if (i !== -1) {
      const sample = {
        ids: report.ids,
        arms: report.arms.map((arm, j) => (i === j || counts[j] === size ? arm : { rows: [] })),
      }
      const partial = aggregatePanels([lane], [sample], arms)
      preview = {
        index,
        name: arms[i],
        done: counts[i],
        size,
        correct: partial.rows[i].correct,
        rank: counts[0] === size ? partial.rows[i].rank : null,
        versions: partial.rows.filter(Boolean).length,
      }
    }
  }
  return { ...standings, graded, preview, included: included.map((p) => p.index) }
}

export function aggregatePanels(lanes, reports, arms, reference = 0, { pilot = false } = {}) {
  const merged = { ids: [], arms: arms.map(() => ({ rows: [] })) }
  for (const [i, lane] of lanes.entries()) {
    const source = reports[i]
    if (!source?.arms?.length) continue
    for (const [j, id] of source.ids.entries()) {
      if (lane.calibration.includes(id)) continue
      merged.ids.push({ panel: lane.name, id })
      merged.arms.forEach((a, k) => a.rows.push(source.arms[k]?.rows[j] ?? null))
    }
  }
  const graded = merged.arms.map((arm) => arm.rows.filter(Boolean).length)
  const present = arms.map((_, i) => i).filter((i) => graded[i])
  // Only rank on the same questions. An absent baseline cannot define a saving.
  const shared =
    present.length > 1 && graded[0]
      ? merged.ids.map((_, j) => j).filter((j) => present.every((i) => merged.arms[i].rows[j]))
      : []
  const subset = (indices) => ({
    ids: indices.map((j) => merged.ids[j]),
    arms: merged.arms.map((a) => ({ rows: indices.map((j) => a.rows[j]) })),
  })
  const scored = shared.length ? subset(shared) : merged
  const rows = scored.arms.map((arm, i) => {
    const own = compareQuestions({ ids: scored.ids, arms: [arm] })
    if (!own.count) return null
    const pair = compareQuestions({ ids: scored.ids, arms: [scored.arms[reference], arm] })
    const [base, current] = pair.stats
    return {
      ...own.stats[0],
      paired: pair.count,
      base,
      current,
      gain: current.fixes + current.deliveries,
      loss: current.losses,
      reference: i === reference,
    }
  })
  const pending = arms.map((_, i) => i).filter((i) => !graded[i])
  const result = { rows, graded, count: shared.length, order: [...present, ...pending] }
  if (!shared.length) return result

  // Normalize within each task before combining budgets. Each common question
  // has equal weight in the mix. Changing the displayed reference never reranks.
  const efficiency = arms.map(() => 0)
  const metrics = [
    ['timeSavings', 2],
    ['reasoningSavings', 1],
    ['tokenSavings', 1],
  ]
  for (const lane of lanes) {
    const indices = shared.filter((j) => merged.ids[j].panel === lane.name)
    if (!indices.length) continue
    const panel = subset(indices)
    const { stats } = compareQuestions({ ids: panel.ids, arms: present.map((i) => panel.arms[i]) })
    stats.forEach((s, j) => {
      const usable = metrics.filter(([key]) => Number.isFinite(s[key]))
      const weight = usable.reduce((sum, [, w]) => sum + w, 0)
      const savings = usable.reduce((sum, [key, w]) => sum + w * s[key], 0)
      if (weight) efficiency[present[j]] += (indices.length / shared.length) * (savings / weight)
    })
  }
  for (const i of present) {
    const s = rows[i]
    const { stats } = compareQuestions({ ids: scored.ids, arms: [scored.arms[0], scored.arms[i]] })
    s.protected = !stats[1].losses && s.wrong <= rows[0].wrong
    s.originalLosses = stats[1].losses
    s.efficiency = Math.round(efficiency[i] * 10) / 10
  }
  const compare = (i, j) => {
    const a = rows[i],
      b = rows[j]
    if (!pilot) {
      return (
        a.originalLosses - b.originalLosses ||
        b.correct - a.correct ||
        a.invalid + a.unfinished - (b.invalid + b.unfinished) ||
        b.efficiency - a.efficiency
      )
    }
    // Keep the historical pilot's original ordering.
    return (
      b.protected - a.protected ||
      b.correct - a.correct ||
      a.originalLosses - b.originalLosses ||
      a.wrong - b.wrong ||
      a.invalid - b.invalid ||
      b.efficiency - a.efficiency
    )
  }
  present.sort(compare)
  present.forEach((i, k) => {
    rows[i].rank = k && !compare(i, present[k - 1]) ? rows[present[k - 1]].rank : k + 1
  })
  return { ...result, order: [...present, ...pending] }
}
