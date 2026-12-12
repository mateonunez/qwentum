// The local development server returns only the selected prompt or one system sample.
export async function localRead(path, signal) {
  const response = await fetch('/__ultima/' + path, {
    headers: { 'X-Qwentum': 'dashboard' },
    cache: 'no-store',
    signal,
  })
  if (!response.ok) throw Error('Local data unavailable')
  return response.json()
}

export function currentSample(sample, now, period) {
  const age = now - sample?.sampledAt
  return age >= 0 && age < period * 3000 ? sample : null
}

export function duration(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const minutes = Math.floor(seconds / 60)
  const pad = (n) => String(Math.floor(n) % 60).padStart(2, '0')
  return (minutes >= 60 ? Math.floor(minutes / 60) + ':' : '') + pad(minutes) + ':' + pad(seconds)
}

export const questionPrefix = ['E', 'E', 'M', 'P']
export const laneLabels = (t) => [
  t('GPQA · Breve', 'GPQA · Short'),
  t('GPQA · Esteso', 'GPQA · Long'),
  t('Matematica', 'Math'),
  'Python',
]
