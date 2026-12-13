import followup from '../benchmark/gpqa-temporal-v2.json' with { type: 'json' }
import interference from '../benchmark/gpqa-temporal-v3.json' with { type: 'json' }
import plan from '../benchmark/gpqa-temporal-v1.json' with { type: 'json' }

export const temporalId = 'dd673be6e67d1d04bc56e7d2da13deb77436179b1f093fe447562cd167acec49'
export const followupId = '15fd099eb0c74fdc4d2b1027ad85da5e59e3f043cd66d50f1eb41f7ac615698f'
export const interferenceId = 'ef8bf45b1cba4d3a64cbf8e0ebbb1360ae62f13e10ce5cf8013d79499536dd54'
export const temporalPlans = [plan, followup, interference]
export function temporalView(report, data, short, failed, second, secondFailed, third, thirdFailed) {
  const first = view(plan, temporalId, report, data, short, failed)
  if (!first) return null
  const next = view(followup, followupId, second, data, short, secondFailed, first)
  const last = next && view(interference, interferenceId, third, data, short, thirdFailed, next)
  const batches = [first, next, last]
  const active = batches.findIndex((b) => b?.report.status !== 'complete')
  return { ...first, next, batches, current: batches.at(active)?.report }
}

// Never add these rows to the common leaderboard or alter a control.
function view(plan, id, report, data, short, failed, previous) {
  const sources = [short, data?.panels?.[1]]
  const valid =
    !failed &&
    report?.plan === id &&
    report.id === plan.id &&
    data?.plan === plan.parent &&
    data.weights === plan.weights &&
    report.panels?.length === 2 &&
    plan.lanes.every((lane, i) => {
      const current = report.panels[i]
      const base = sources[i]
      return (
        [current, base].every(
          (p) =>
            p?.name === lane.name &&
            p.budget === lane.budget &&
            p.ids?.length === lane.ids.length &&
            lane.ids.every((id, k) => id === p.ids[k]),
        ) &&
        current.arms?.length === plan.arms.length &&
        current.arms.every((a, j) => a.name === plan.arms[j] && a.rows?.length === lane.ids.length) &&
        base.arms?.length === (i === 1 && data.focus ? 35 : 59) &&
        (plan === interference ? plan.controls : temporalPlans[0].controls).every((name) =>
          base.arms.some((a) => a.name === name && a.rows.length === lane.ids.length),
        )
      )
    })
  if (!valid) return null
  const done = report.panels.reduce(
    (n, p) => n + p.arms.reduce((m, a) => m + a.rows.filter(Boolean).length, 0),
    0,
  )
  if (report.status === 'complete' && done !== plan.generations) return null
  if (done && (data.stage !== 'selection' || report.seals?.length !== 2 + temporalPlans.indexOf(plan)))
    return null
  if (previous) {
    if (plan.after !== previous.report.plan) return null
    if (
      done &&
      (previous.report.status !== 'complete' ||
        !previous.report.seals.every((hash, i) => hash === report.seals[i]))
    )
      return null
    return {
      report,
      plan,
      done,
      sources:
        plan === interference
          ? sources
          : sources.map((p, i) => ({ ...p, arms: [...p.arms, ...previous.report.panels[i].arms] })),
    }
  }
  return { report, sources, plan, done }
}

// Only compare identical prompts with matched initial non-CLOSE logits.
export function initialShifts(panel) {
  const arms = interference.arms.map((name) => panel.arms.find((a) => a.name === name))
  return panel.ids.map((id, i) => {
    const rows = arms.map((a) => a?.rows[i])
    if (!rows.every((r) => r?.others && r.others === rows[0].others && Number.isFinite(r.stopLogit)))
      return null
    const [base, forward, reverse] = rows.map((r) => r.stopLogit)
    const plus = forward - base
    const minus = reverse - base
    return { id, plus, minus, opposed: plus * minus < 0 }
  })
}

export function paired(rows, baseline) {
  const result = {
    n: 0,
    correct: 0,
    wrong: 0,
    invalid: 0,
    unfinished: 0,
    gains: 0,
    losses: 0,
    newWrong: 0,
    newInvalid: 0,
    fixes: 0,
    reasoning: 0,
    emitted: 0,
    ms: 0,
  }
  rows.forEach((r, i) => {
    const b = baseline[i]
    if (!r || !b) return
    result.n++
    result[r.status]++
    result.gains += Number(b.status !== 'correct' && r.status === 'correct')
    result.fixes += Number(b.status === 'wrong' && r.status === 'correct')
    result.losses += Number(b.status === 'correct' && r.status !== 'correct')
    result.newWrong += Number(b.status !== 'wrong' && r.status === 'wrong')
    result.newInvalid += Number(b.status !== 'invalid' && r.status === 'invalid')
    for (const k of ['reasoning', 'emitted', 'ms']) result[k] += r[k] - b[k]
  })
  return result
}
