import { finalNames, finalFamilies } from './finalGpqa.js'
import { decoderMethods, decoders } from './h33Lane.js'
import roster from '../benchmark/short-roster.json' with { type: 'json' }

// Only the Short view may join these rows. The primary panel array stays untouched.
export const shortBatches = roster.map(({ spec }) => spec)
export const queueVersions = shortBatches.flatMap((s) => s.configs)

// The earlier worker checkpoints an operator stop at the admission lock as KeyboardInterrupt.
export function pausedBeforeLong(data, extra) {
  return (
    data?.status === 'interrupted' &&
    data.error === 'KeyboardInterrupt' &&
    data.panels[0].status === 'complete' &&
    data.panels[1]?.name === 'long' &&
    data.panels.slice(1).every((p) => p.status === 'queued' && p.arms.every((a) => !a.rows.some(Boolean))) &&
    extra?.status === 'interrupted' &&
    extra.error === 'KeyboardInterrupt' &&
    extra.accepted?.every((id) => extra.audits?.[id]) &&
    extra.panels[0].arms.every((a) => a.rows.every(Boolean))
  )
}

// Extra paired views reuse an earlier, complete batch. Never move the ranking baseline.
export function extraControls(batch, panel) {
  return Object.entries(batch?.audit?.comparisons ?? {})
    .filter(([name, hash]) => {
      const source = shortBatches.find((b) => b.configs.some((cfg) => cfg.name === name && cfg.row === hash))
      const rows = panel.arms.find((arm) => arm.name === name)?.rows
      return source?.version < batch.version && rows?.length === panel.ids.length && rows.every(Boolean)
    })
    .map(([name]) => name)
}

// The two historical blocks ran between H9 and H11. Later batches follow H12-R.
export function executionOrder(order, names) {
  const queued = new Set(queueVersions.map((c) => c.name))
  const early = [],
    late = []
  for (let i = order.length; i < names.length; i++) {
    if (queued.has(names[i]) || decoders.includes(names[i]) || finalNames.includes(names[i])) late.push(i)
    else early.push(i)
  }
  const split = order.indexOf(names.indexOf('H9')) + 1
  return [...order.slice(0, split), ...early, ...order.slice(split), ...late]
}

// A batch can be registered while a preceding batch is still running. Add empty
// slots for registered rows until the runner admits them at a safe boundary.
export function queuedShort(data, snapshot, batches = roster) {
  const source = batches[0]?.spec.source
  const short = data?.panels?.[0]
  const panel = snapshot?.panels?.[0]
  const accepted = snapshot?.accepted
  if (!source || !short || !panel || panel.name !== 'short-queue' || !Array.isArray(accepted)) return null
  if (
    !accepted.length ||
    accepted.some((id, i) => id !== batches[i]?.id) ||
    data.plan !== source.parent ||
    snapshot.parent !== data.plan ||
    [snapshot, data].some(
      (d) =>
        d.weights !== source.weights || Object.entries(source.profile).some(([k, v]) => d.profile?.[k] !== v),
    ) ||
    [short, panel].some(
      (p) =>
        p.budget !== source.budget ||
        p.ids?.length !== source.ids.length ||
        source.ids.some((id, i) => id !== p.ids[i]),
    ) ||
    snapshot.prompts !== source.prompts ||
    snapshot.targets !== source.targets ||
    source.references.some((id, i) => id !== snapshot.references?.[i]) ||
    batches.some(({ spec }, i) => spec.version !== i + 3 || (i && spec.previous !== batches[i - 1].id))
  )
    return null
  const seen = batches.slice(0, accepted.length).flatMap(({ spec }) => spec.configs)
  if (
    panel.arms?.length !== seen.length ||
    seen.some(({ name }, i) => panel.arms[i].name !== name || panel.arms[i].rows?.length !== short.ids.length)
  )
    return null
  const pending = batches
    .slice(accepted.length)
    .flatMap(({ spec }) => spec.configs.map(({ name }) => ({ name, rows: short.ids.map(() => null) })))
  if (!pending.length) return snapshot
  if (snapshot.status === 'complete') return null
  return { ...snapshot, panels: [{ ...panel, arms: [...panel.arms, ...pending] }] }
}
export const extensionId = 'e189deef1a0ca464c027641e838419e35fe3d7c630c71228a930513a991b89ec'
export const couplingId = '1f4834ff77ae103cfea96087fee58d8211de2348dbb6883542fb56a775952cf7'

export function compatibleShort(data, extra, spec) {
  const panel = data?.panels?.[0]
  const supplement = extra?.panels?.[0]
  const expected = { 1: extensionId, 2: couplingId }[spec.version]
  if (!panel || !supplement || !expected || extra.extension !== expected) return false
  if (spec.version === 2 && (spec.prior !== extensionId || extra.prior !== extensionId)) return false
  if (
    data.plan !== spec.parent ||
    extra.parent !== data.plan ||
    data.weights !== spec.weights ||
    extra.weights !== data.weights ||
    panel.name !== spec.lane ||
    supplement.name !== 'short-extension-v' + spec.version
  )
    return false
  const matching = [data.profile, extra.profile].every((p) =>
    Object.entries(spec.profile).every(([key, value]) => p?.[key] === value),
  )
  return (
    matching &&
    [panel, supplement].every(
      (p) =>
        p.budget === spec.budget &&
        p.ids?.length === spec.ids.length &&
        p.ids.every((id, i) => id === spec.ids[i]),
    ) &&
    supplement.arms?.length === spec.configs.length &&
    spec.configs.every(({ name }, i) => {
      const arm = supplement.arms[i]
      return arm?.name === name && arm.rows?.length === spec.ids.length
    })
  )
}

// Only the view is joined. Each file keeps its own version, status and local arm index.
export function combineShort(first, second) {
  if (!first || !second) return first
  const a = first.panels[0],
    b = second.panels[0]
  const next = first.status === 'complete'
  const current = next ? second : first
  return {
    ...current,
    panels: [
      {
        ...(next ? b : a),
        arms: [...a.arms, ...b.arms],
        active: next && b.active != null ? a.arms.length + b.active : current.panels[0].active,
      },
    ],
  }
}

export function extendedShort(panel, extra) {
  const ext = extra.panels[0]
  const running = extra.status === 'running' || !!ext.decoder
  return {
    ...panel,
    arms: [...panel.arms, ...ext.arms],
    ...(ext.final ? { final: ext.final } : {}),
    ...(ext.decoder ? { decoder: ext.decoder } : {}),
    ...(running
      ? {
          active: ext.active == null ? null : panel.arms.length + ext.active,
          item: ext.item,
          generated: ext.generated,
          status: ext.status,
        }
      : {}),
  }
}

export function extensionMethods(t) {
  return {
    ...decoderMethods(t),
    ...Object.fromEntries(finalFamilies(t).flatMap((g) => g.items)),
    ...Object.fromEntries(queueVersions.map(({ name, info }) => [name, t(...info.title)])),
    'H7.3': t('Prima chiusura protetta', 'Protected first stop'),
    H16: t('Norma minima su 72 combinazioni', 'Minimum norm across 72 combinations'),
    H17: t('Potenza media · 95 token', 'Mean power · 95 tokens'),
    'H18+': t('Orientamento +J', 'Orientation +J'),
    'H18-': t('Orientamento −J', 'Orientation −J'),
    'H18-R': t('Piano casuale', 'Random plane'),
    H19: t('Residuo lessicale · 99 token', 'Lexical residual · 99 tokens'),
    H23: t('Interazione H8 × H7.3', 'H8 × H7.3 interaction'),
    'H24-A': t('Strati 38 / 39 · + / +', 'Layers 38 / 39 · + / +'),
    'H24-B': t('Strati 38 / 39 · + / −', 'Layers 38 / 39 · + / −'),
    'H24-C': t('Strati 38 / 39 · − / +', 'Layers 38 / 39 · − / +'),
  }
}

export function interactionAtStart(panel) {
  const rows = ['Original', 'H8', 'H7.3', 'H23'].map(
    (name) => panel.arms.find((arm) => arm.name === name)?.rows,
  )
  const contrasts = []
  for (let i = 0; i < panel.ids.length; i++) {
    const logits = rows.map((r) => r?.[i]?.stopLogit)
    if (!logits.every(Number.isFinite)) continue
    const [base, a, b, both] = logits
    contrasts.push(both - a - b + base)
  }
  if (!contrasts.length) return null
  const sum = contrasts.reduce((s, value) => s + Math.abs(value), 0)
  return { count: contrasts.length, meanAbsolute: sum / contrasts.length }
}

// A missing cell is not a zero. The four logits must share the same prompt and prefix.
export function signedInteraction(panel, excluded = []) {
  const quartet = ['H24-A', 'H23', 'H24-B', 'H24-C'].map(
    (name) => panel.arms.find((arm) => arm.name === name)?.rows,
  )
  const points = panel.ids.flatMap((id, i) => {
    const z = quartet.map((rows) => rows?.[i]?.stopLogit)
    if (excluded.includes(id) || !z.every(Number.isFinite)) return []
    return [{ id, value: (z[0] + z[1] - z[2] - z[3]) / 4 }]
  })
  return {
    points,
    mean: points.length ? points.reduce((sum, p) => sum + p.value, 0) / points.length : null,
  }
}
