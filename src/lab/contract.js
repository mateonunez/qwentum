// Public and local routes use one vocabulary. Parameters never contain executable input.
export const screeningKey = 'qwentum.home.revisions.v1'

export function labLink(id, lang, settings = []) {
  return '#lab/view/' + [id, ...settings, lang].map(encodeURIComponent).join('/')
}

export const metrics = {
  reasoning: ['Token di ragionamento', 'Reasoning tokens'],
  emitted: ['Token generati', 'Output tokens'],
  ms: ['Tempo attivo (ms)', 'Active time (ms)'],
  accuracy: ['Corrette (%)', 'Correct (%)'],
}

export function validLab(lab) {
  if (!lab || typeof lab !== 'object' || Array.isArray(lab) || lab.version !== 1) return false
  if (lab.view === 'protocol') return Object.keys(lab).length === 2
  if (lab.view !== 'coverage' || typeof lab.metric !== 'string' || !Object.hasOwn(metrics, lab.metric))
    return false
  const limit = lab.metric === 'accuracy' ? 100 : 1e9
  return (
    Object.keys(lab).length === 6 &&
    [lab.baseline, lab.prediction, lab.threshold].every((x) => Number.isFinite(x) && x >= 0 && x <= limit)
  )
}

export function labFromEditor(data) {
  if (data.metric === undefined || data.metric === 'protocol') return { version: 1, view: 'protocol' }
  const parse = (s) => (typeof s === 'string' && /^\d{1,10}(\.\d{1,6})?$/.test(s) ? Number(s) : NaN)
  return {
    version: 1,
    view: 'coverage',
    metric: data.metric,
    baseline: parse(data.baseline),
    prediction: parse(data.prediction),
    threshold: parse(data.threshold),
  }
}

// A uniform treatment fraction is an assumption, never a measured effect.
export function projection(lab, pct) {
  if (!validLab(lab) || lab.view !== 'coverage' || !Number.isInteger(pct) || pct < 0 || pct > 100)
    throw Error('lab')
  const value = (lab.baseline * (100 - pct) + lab.prediction * pct) / 100
  const pass = lab.metric === 'accuracy' ? value >= lab.threshold : value <= lab.threshold
  return { value, pass }
}
