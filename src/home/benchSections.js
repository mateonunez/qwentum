import { jobs } from './contracts.js'
import { scheduleSummary } from './runReport.js'

export const sections = {
  overview: 'live',
  decisions: 'decisions',
  screening: 'ud-round',
  official: 'official',
  plans: 'plans',
}

export function sectionOf(page) {
  if (page === 'decisions') return 'decisions'
  if (page === 'live') return 'overview'
  if (page === 'official' || page === 'ud-tasks' || page.startsWith('ud-tasks-')) return 'official'
  if (page === 'gpqa' || /^gpqa-(short|long)$/.test(page) || /^ud-(gpqa|all|study|future|round)(-|$)/.test(page)) return 'screening'
  return 'plans'
}

export function screeningRuns(t) {
  return [
    ['ud-round', t('Gruppo attuale','Current group')],
    ['ud-future', 'Future · P112 / P119'],
    ['ud-all', t('Selezione · 7 varianti', 'Selection · 7 variants')],
    ['ud-study', t('Primo confronto · H1–H3', 'First comparison · H1–H3')],
    ['ud-gpqa', t('Solo Originale', 'Original only')],
    ['gpqa', 'Compact Q8 · Ultima'],
  ]
}

// The Original run predates the named study routes. Preserve the selected panel across runs.
export function screeningLink(run, suite) {
  if (!suite || run === 'gpqa') return run
  return run === 'ud-gpqa' ? suite : run + '-' + suite.slice('gpqa-'.length)
}

export function laneState(summary, state) {
  if (['unavailable', 'checking', 'stale', 'preview'].includes(state)) return state
  if (summary.done === summary.total && summary.total) return 'complete'
  if (summary.active) return 'running'
  if (!summary.done && summary.next?.job.index === 0 &&
      ['paused', 'storage', 'pressure', 'power', 'watchdog', 'preparing', 'review'].includes(state)) return state
  if (summary.waiting) return ['paused', 'storage', 'pressure', 'power', 'watchdog'].includes(state) ? state : 'review'
  if (summary.done) return 'partial'
  return state === 'planned' ? 'planned' : 'pending'
}

// Never imply that a stale, missing or different release has graded this plan.
export function overviewReport(plan, record, local, supplements = []) {
  const feed = record.feed?.digest === plan.digest ? record.feed : null
  const state = !local ? 'preview'
    : record.error || (record.feed && !feed) ? 'unavailable'
    : !record.loaded ? 'checking'
    : feed?.state ?? (record.failed ? 'error' : record.pending ? 'preparing' : 'planned')
  const known = !['unavailable', 'checking', 'preview', 'stale'].includes(state)
  const list = jobs(plan)
  const summary = scheduleSummary(list, feed)
  const included = supplements.filter(s => known && feed && s.parent === feed)
  const panels = plan.lanes.map(({ suite, ids, caps }) => {
    const row = scheduleSummary(list.filter(j => j.suite === suite), feed)
    const added = included.find(s => s.suite === suite)?.cells.length ?? 0
    const single = known && row.total === 1 && row.done === 1 ? row.cells[0].row : null
    return { suite, questions: ids.length, caps, done: known ? row.done + added : null, total: row.total + added,
      limit: single?.end === 'limit', score: single?.reward ?? null,
      state: laneState(row, state) }
  })
  const added = included.reduce((n,s) => n + s.cells.length, 0)
  return { state, done: known ? summary.done + added : null, total: summary.total + added, panels,
    active: ['running','preparing','power'].includes(state), current: feed?.current }
}

export function defaultPanel(state, done) {
  if (state === 'complete') return 'ranking'
  if (done || ['running','power','preparing','paused','review','storage','pressure','watchdog'].includes(state)) return 'questions'
  return 'plan'
}
