import plan from '../benchmark/long-extension-v1.json' with { type: 'json' }
import primary from '../benchmark/unified-plan.json' with { type: 'json' }
import promotion from '../benchmark/long-promotion-v1.json' with { type: 'json' }

export const longId = '4444bca511a3b1f11f259b8311b4be70c19118e91cb9d4fb5d8c845a9b6c3aae'
export const promotionId = 'fa454b2d1d821b12ed61ad28d28639452dd61d961c06d36cb802b6a69f5abff5'

export function promotedNames(change) {
  return change?.boundary?.plan === plan.parent &&
    change.boundary.weights === plan.weights &&
    change.boundary.completed === promotion.boundary &&
    promotion.extension === longId &&
    promotion.shortRows === plan.shortRows
    ? promotion.names
    : []
}

export function longOrder(change) {
  const scheduled = primary.lanes[1].order
  const priority = [...scheduled.slice(0, 3), scheduled.at(-1), ...scheduled.slice(3, -1)]
  const recorded =
    change?.boundary?.plan === plan.parent &&
    change.boundary.weights === plan.weights &&
    change.order?.length === priority.length &&
    priority.every((j, i) => change.order[i] === j)
  const extra = plan.order.map((i) => primary.arms.length + i)
  if (!recorded) return [...scheduled, ...extra]
  const first = promotedNames(change).map(
    (name) => primary.arms.length + plan.configs.findIndex((c) => c.name === name),
  )
  return [...priority.slice(0, 4), ...first, ...priority.slice(4), ...extra.filter((i) => !first.includes(i))]
}

// Match both saved protocols before joining the live view. Keep primary rows immutable.
export function withLong(data, extension) {
  const panel = data?.panels?.[1]
  const extra = extension?.panels?.[0]
  if (
    !panel ||
    !extra ||
    extension.extension !== longId ||
    extension.shortRows !== plan.shortRows ||
    data.plan !== plan.parent ||
    extension.parent !== plan.parent ||
    [data, extension].some(
      (d) =>
        d.weights !== plan.weights || Object.entries(plan.profile).some(([k, v]) => d.profile?.[k] !== v),
    ) ||
    [panel, extra].some(
      (p) =>
        p.name !== 'long' ||
        p.budget !== plan.budget ||
        p.n !== plan.ids.length ||
        p.ids?.length !== p.n ||
        plan.ids.some((id, i) => id !== p.ids[i]) ||
        p.arms?.some((a) => a.rows?.length !== p.n),
    ) ||
    panel.arms?.length !== primary.arms.length ||
    panel.arms.some((a, i) => a.name !== primary.arms[i]) ||
    extra.arms?.length !== plan.configs.length ||
    extra.arms.some((a, i) => a.name !== plan.configs[i].name)
  )
    return null
  const next = panel.status === 'complete'
  const first = promotedNames(data.longOrderChange)
  const authorized =
    first.length > 0 &&
    first.every((name, i) => data.longPromotion?.names?.[i] === name) &&
    extension.promotion?.request === promotionId &&
    panel.arms[0].rows.every(Boolean)
  if (!next && extra.arms.some((a) => a.rows.some(Boolean) && !(authorized && first.includes(a.name))))
    return null
  const advancing = authorized && data.stage === 'long-priority' && extension.stage === 'priority'
  if (advancing && extra.active != null && !first.includes(extra.arms[extra.active]?.name)) return null
  const useExtra = next || advancing
  const joined = {
    ...(useExtra ? extra : panel),
    arms: [...panel.arms, ...extra.arms],
    active:
      useExtra && extra.active != null ? panel.arms.length + extra.active : useExtra ? null : panel.active,
    repeatChecks: extra.repeatChecks,
  }
  const current = advancing || (next && !['queued', 'waiting'].includes(extension.status))
  return {
    ...data,
    panels: data.panels.map((p, i) => (i === 1 ? joined : p)),
    ...(current ? { resources: extension.resources ?? data.resources, updated: extension.updated } : {}),
    ...(current && extension.status === 'interrupted' && data.status !== 'calibrating'
      ? { status: 'interrupted', error: extension.error }
      : {}),
  }
}
