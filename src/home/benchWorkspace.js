import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import udGpqa from '../../benchmark/bench-ud-gpqa-fit.json' with { type: 'json' }
import baseline from '../../benchmark/bench-baseline-plan.json' with { type: 'json' }
import unsloth from '../../benchmark/bench-ud-pilot.json' with { type: 'json' }
import preset from '../../benchmark/bench-tonight-v2.json' with { type: 'json' }
import { currentRegistry, validate, variants } from './contracts.js'

export const storeKey = 'qwentum.bench.v2'
export const fallback = { plans: [preset], active: preset.digest }

export function addPlan(repo, next) {
  if (repo.plans.some((p) => p.digest === next.digest)) return { ...repo, active: next.digest }
  if (repo.plans.some((p) => p.id === next.id && p.revision === next.revision)) throw Error('conflict')
  return { plans: [...repo.plans, next], active: next.digest }
}

export async function restore(raw) {
  await validate(preset)
  await validate(unsloth)
  await validate(baseline)
  await validate(udGpqa)
  await validate(series)
  if (!raw) return addPlan(addPlan(fallback, unsloth), baseline)
  const { plans, active } = JSON.parse(raw)
  if (!Array.isArray(plans) || plans.length > 500) throw Error('Invalid library')
  const repo = (await Promise.all(plans.map(validate))).reduce(addPlan, fallback)
  return { ...repo, active: repo.plans.some((p) => p.digest === active) ? active : preset.digest }
}

export function planForSection(repo, section) {
  if (['home/ud-gpqa', 'home/gpqa-short', 'home/gpqa-long'].includes(section)) return udGpqa
  if (['home/ud-study', 'home/ud-study-short', 'home/ud-study-long'].includes(section)) return series
  if (section === 'home/baseline') return baseline
  const active = repo.plans.find((p) => p.digest === repo.active)
  // Catalog links target Compact edits. Leave the persisted pilot unchanged until the user saves.
  if (section.startsWith('home/compare/') && active.version >= 4)
    return repo.plans.findLast((p) => p.version < 4) ?? preset
  return active
}

export function revision(plan, plans) {
  const { digest, ...draft } = structuredClone(plan)
  draft.revision = Math.max(plan.revision, ...plans.filter((p) => p.id === plan.id).map((p) => p.revision)) + 1
  return plan.version >= 4 ? draft : { ...draft, ...currentRegistry }
}

// A catalog link only prepares a draft. It must not remove an existing selection.
export function planDraft(plan, plans, requested) {
  const draft = revision(plan, plans)
  if (draft.version < 4 && requested && variants.includes(requested) && !draft.variants.includes(requested)) {
    draft.variants.push(requested)
    draft.mode = 'comparison'
  }
  return draft
}

export function updateSuite(plan, suite, key, value) {
  let lane = plan.lanes.find((l) => l.suite === suite)
  if (!lane) lane = { suite, ids: [], caps: preset.lanes.find((l) => l.suite === suite).caps }
  const items = lane[key]
  const next = {
    ...lane,
    [key]: items.includes(value) ? items.filter((v) => v !== value) : [...items, value],
  }
  const lanes = plan.lanes.some((l) => l.suite === suite)
    ? plan.lanes.map((l) => (l.suite === suite ? next : l))
    : [...plan.lanes, next]
  return { ...plan, lanes: lanes.filter((l) => l.ids.length) }
}

export function fresh(report, digest, now = Date.now()) {
  if (!report || report.digest !== digest) return null
  if (
    ['running', 'checking', 'preparing', 'power'].includes(report.state) &&
    (!(now - report.updated < 45000) || report.updated > now + 5000)
  )
    return { ...report, state: 'stale', current: null }
  return report
}

export const suiteKind = (suite, t) =>
  ({
    'redux-short': t('Breve', 'Short'),
    'redux-long': t('Esteso', 'Long'),
    'gpqa-short': t('Breve', 'Short'),
    'gpqa-long': t('Esteso', 'Long'),
    baseline: t('Controllo locale', 'Local check'),
    terminal: t('Matematica · Coq', 'Mathematics · Coq'),
    deepswe: t('Coding · Manutenzione', 'Coding · Maintenance'),
    nl2repo: t('Coding · Creazione', 'Coding · Creation'),
  })[suite]
export const shortCap = (n) => n / 1024 + 'K'
export const arm = (id, t) => (id === 'Original' ? t('Originale', 'Original') : id === 'FixedClock' ? 'Fixed Clock' : id)
export const runStatus = (state, t) =>
  ({
    running: t('In esecuzione', 'Running'),
    preparing: t('Preparazione', 'Preparing'),
    checking: t('Controlli', 'Checking'),
    power: t('Attesa alimentazione', 'Waiting for power'),
    storage: t('Spazio insufficiente', 'Storage hold'),
    pressure: t('Pressione memoria', 'Memory hold'),
    paused: t('In pausa', 'Paused'),
    complete: t('Completato', 'Complete'),
    loop: t('Ripetizione da verificare', 'Loop review required'),
    watchdog: t('Arresto di sicurezza', 'Safety stop'),
    review: t('Da verificare', 'Review needed'),
    stale: t('Ultimo dato salvato', 'Last saved update'),
    error: t('Errore', 'Error'),
    stopped: t('Fermato', 'Stopped'),
    interrupted: t('Interrotto', 'Interrupted'),
    blocked: t('Bloccato', 'Blocked'),
    pending: t('In attesa', 'Pending'),
    planned: t('Pianificato', 'Planned'),
    unavailable: t('Dati non disponibili', 'Data unavailable'),
  })[state] ?? '—'

// Original is always the reference. Only registered edits in this revision are entrants.
export function participants(plan) {
  return {
    included: plan.variants.filter((id) => id !== 'Original'),
    available: plan.version >= 4 ? [] : variants.filter((id) => !plan.variants.includes(id)),
  }
}
