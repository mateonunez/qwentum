import spec from '../benchmark/h33-plan-v1.json' with { type: 'json' }
import { longId } from './longExtension.js'

export const h33Id = '790bc6857d98478dfd5d4742aae2aa23e2eceddc3e35f280215b24fa7aa45763'
export const decoders = spec.arms
export function decoderMethods(t) {
  return {
    'H33.1': t('Rivale storica verificata nei due ordini', 'Historical rival checked in both orders'),
    'H33.3': t(
      'Verifica solo se la rivale superava la scelta finale',
      'Check only if the rival once led the final choice',
    ),
    'H33.4': t(
      'Rivale dai logit A–D senza chiusure di prova',
      'Rival from native A–D logits without forced stops',
    ),
    'H33-Top2': t(
      'Controllo con le due finaliste e la stessa doppia verifica',
      'Control using the final top two and the same two checks',
    ),
    'H33-Review': t(
      'Controllo con un secondo ragionamento fino a 128 token',
      'Control with up to 128 more reasoning and answer tokens',
    ),
  }
}

// The 50 historical versions keep their identity. A matched block commits five decisions at once.
export function withDecoders(data, short, report) {
  const prior = short?.panels?.[0]
  if (
    !prior ||
    !data ||
    report?.plan !== h33Id ||
    report.panels?.length !== 2 ||
    spec.longExtension !== longId ||
    data.plan !== spec.parent ||
    report.parent !== data.plan ||
    [report, data].some(
      (d) =>
        d.weights !== spec.weights ||
        Object.keys(spec.profile).some((k) => d.profile?.[k] !== spec.profile[k]),
    ) ||
    report.shortRows !== spec.shortRows ||
    report.reference !== spec.reference
  )
    return null
  const core = data.panels[0],
    long = data.panels[1]
  const roster = [...core.arms, ...prior.arms]
  if (
    roster.length !== 50 ||
    long.arms.length !== roster.length ||
    roster.some((a, i) => a.name !== long.arms[i].name || !a.rows.every(Boolean))
  )
    return null
  for (const [i, p] of report.panels.entries()) {
    const lane = spec.lanes[i]
    if (
      p?.name !== lane.name ||
      p.n !== lane.ids.length ||
      p.budget !== lane.budget ||
      p.ids?.length !== p.n ||
      lane.ids.some((id, j) => id !== p.ids[j] || id !== data.panels[i].ids[j]) ||
      p.arms?.length !== decoders.length ||
      p.arms.some((a, j) => a.name !== decoders[j] || a.rows?.length !== p.n) ||
      p.ids.some((_, j) => {
        const done = p.arms.filter((a) => a.rows[j]).length
        const anchor = (i ? long.arms : roster).find((a) => a.name === spec.reference)?.rows[j]
        return done === 0
          ? p.status === 'complete'
          : done !== decoders.length ||
              !anchor ||
              p.arms.some(
                (a) => a.rows[j].sequence !== anchor.sequence || a.rows[j].baseChoice !== anchor.choice,
              )
      })
    )
      return null
  }
  const [a, b] = report.panels
  if (
    (a.status !== 'complete' && long.arms.some((x) => x.rows.some(Boolean))) ||
    (b.status !== 'queued' && long.status !== 'complete')
  )
    return null
  const join = (base, p, current) => ({
    ...base,
    arms: [...base.arms, ...p.arms],
    decoder: p,
    ...(current
      ? {
          status: p.status,
          active: p.active == null ? null : base.arms.length + p.active,
          item: p.item,
          generated: p.generated,
        }
      : {}),
  })
  const atShort = a.status !== 'complete'
  const atLong = b.status === 'running' || b.status === 'interrupted'
  const current = atShort || atLong
  const pending =
    atShort && long.status === 'interrupted'
      ? { ...long, status: 'queued', item: null, generated: 0, active: null }
      : long
  const shortPanel = join(prior, a, true)
  const longPanel = join(pending, b, long.status === 'complete')
  return {
    data: {
      ...data,
      panels: [core, longPanel, ...data.panels.slice(2)],
      ...(current
        ? {
            status: report.status,
            stage: 'score',
            resources: report.resources,
            updated: report.updated,
            error: report.error,
          }
        : {}),
    },
    extra: {
      ...short,
      status: a.status,
      panels: [shortPanel],
      ...(atShort ? { updated: report.updated, resources: report.resources, error: report.error } : {}),
    },
  }
}
