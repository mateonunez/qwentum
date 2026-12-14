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
  if (!raw) return fallback
  const { plans, active } = JSON.parse(raw)
  if (!Array.isArray(plans) || plans.length > 500) throw Error('Invalid library')
  const repo = (await Promise.all(plans.map(validate))).reduce(addPlan, fallback)
  return { ...repo, active: repo.plans.some((p) => p.digest === active) ? active : preset.digest }
}

export function revision(plan, plans) {
  const { digest, ...draft } = structuredClone(plan)
  draft.revision = Math.max(...plans.filter((p) => p.id === plan.id).map((p) => p.revision)) + 1
  return { ...draft, ...currentRegistry }
}

// A catalog link only prepares a draft. It must not remove an existing selection.
export function planDraft(plan, plans, requested) {
  const draft = revision(plan, plans)
  if (requested && variants.includes(requested) && !draft.variants.includes(requested)) {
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
    terminal: t('Matematica · Coq', 'Mathematics · Coq'),
    deepswe: t('Coding · Manutenzione', 'Coding · Maintenance'),
    nl2repo: t('Coding · Creazione', 'Coding · Creation'),
  })[suite]
export const shortCap = (n) => n / 1024 + 'K'
export const arm = (id, t) => (id === 'Original' ? t('Originale', 'Original') : id)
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
    available: variants.filter((id) => !plan.variants.includes(id)),
  }
}
