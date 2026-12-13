import plan from '../benchmark/gpqa-focus-v1.json' with { type: 'json' }
import { longOrder } from './longExtension.js'

export const focusHash = '603658115df622b84f9f16480f920ebde7eb5e4476a3fbaa64ebe4898832ce49'

// Use the archived rows only for complete variants. Keep the two partial answers outside every rank.
export function withFocus(data, report) {
  const panel = report?.panels?.[0]
  const prior = data?.panels?.[1]
  const lane = plan.lanes[0]
  if (
    !prior ||
    !panel ||
    data.plan !== plan.parent ||
    data.weights !== plan.weights ||
    report.plan !== focusHash ||
    report.id !== plan.id ||
    panel.arms?.length !== plan.arms.length ||
    prior.arms.length !== 59 ||
    Object.entries(plan.profile).some(([k, v]) => report.profile?.[k] !== v) ||
    [panel, prior].some(
      (p) =>
        p.name !== lane.name ||
        p.budget !== lane.budget ||
        p.n !== lane.ids.length ||
        p.ids?.length !== p.n ||
        lane.ids.some((id, i) => p.ids[i] !== id) ||
        p.arms.some((a) => a.rows?.length !== p.n),
    ) ||
    panel.arms.some((a, i) => a.name !== plan.arms[i]) ||
    (panel.active != null && !panel.arms[panel.active]) ||
    (report.status === 'complete' &&
      (report.stage !== 'selection' ||
        panel.status !== 'complete' ||
        panel.arms.some((a) => !a.rows.every(Boolean))))
  )
    return null
  const byName = new Map(prior.arms.map((a) => [a.name, a]))
  if (
    plan.prior.some((n) => !byName.get(n)?.rows.every(Boolean)) ||
    [...plan.arms, ...plan.deferred].some((n) => {
      const a = byName.get(n)
      const partial = plan.partial[n] ?? []
      return !a || a.rows.some((r, i) => Boolean(r) !== partial.includes(lane.ids[i]))
    })
  )
    return null
  const deferred = plan.deferred.map((n) => byName.get(n))
  const earlier = longOrder(data.longOrderChange)
    .map((i) => prior.arms[i].name)
    .filter((n) => plan.prior.includes(n))
  for (const a of panel.arms) byName.set(a.name, a)
  const arms = plan.roster.map((n) => byName.get(n))
  const current = panel.arms[panel.active]?.name
  const block = (ns) => {
    const rows = ns.map((n) => byName.get(n))
    const status = rows.every((a) => a.rows.every(Boolean))
      ? 'complete'
      : ns.includes(current)
        ? panel.status
        : 'queued'
    return { ...panel, status, arms: rows, active: ns.includes(current) ? ns.indexOf(current) : null }
  }
  const focus = { deferred, order: [...earlier, ...plan.arms], schedule: plan.arms, partial: plan.partial }
  const long = {
    ...panel,
    arms,
    focus,
    active: current ? plan.roster.indexOf(current) : null,
    repeatChecks: prior.repeatChecks,
    decoder: block(plan.grouped),
    final: block(['H36', 'H37']),
  }
  return {
    ...data,
    focus,
    status: report.status === 'complete' ? 'paused' : report.status,
    stage: report.stage,
    resources: report.resources,
    updated: report.updated,
    error: report.error,
    panels: data.panels.map((p, i) => (i === 1 ? long : p)),
  }
}

export function pairedShort(extended, long) {
  if (!extended || !long) return null
  const shared = long.arms.map((a) => extended.arms.find((b) => b.name === a.name))
  if (!shared.every(Boolean) || shared[0]?.name !== 'Original') return null
  return { ...extended, arms: shared }
}
