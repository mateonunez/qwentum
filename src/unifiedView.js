import { promotedNames } from './longExtension.js'

// The local development server keeps prompts and machine state off public snapshots.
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

// A power interruption can leave the last saved answer in the "running" state.
// Only change the presentation. Keep the paired rows and all protocol data intact.
export function withCharge(data, charge, now) {
  if (!data || !charge || data.stage === 'selection' || Date.parse(data.updated) > charge.updated) return data
  const waiting = charge.state === 'waiting' && now - charge.updated < 45000
  if (!waiting && charge.state !== 'stopped' && charge.state !== 'waiting') return data
  const status = waiting ? 'waiting-power' : 'interrupted'
  const panel = data.panels[1]
  let arm = panel.arms[panel.active]
  // The old worker had entered H11 setup at the handoff, before grading any H11 answer.
  if (arm?.name === 'H11' && !arm.rows.some(Boolean) && panel.arms[0].rows.every(Boolean)) {
    const pending = promotedNames(data.longOrderChange)
      .map((name) => panel.arms.find((a) => a.name === name))
      .find((a) => a?.rows.some((r) => !r))
    if (pending) arm = pending
  }
  const next = arm?.rows.findIndex((r) => !r)
  return {
    ...data,
    status,
    charge: waiting ? { ...charge, next: next >= 0 ? arm.name + ' · E' + panel.ids[next] : null } : null,
    panels: data.panels.map((p, i) =>
      i === 1 ? { ...p, status, active: null, item: null, generated: 0 } : p,
    ),
  }
}

export function duration(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const minutes = Math.floor(seconds / 60)
  const pad = (n) => String(Math.floor(n) % 60).padStart(2, '0')
  return (minutes >= 60 ? Math.floor(minutes / 60) + ':' : '') + pad(minutes) + ':' + pad(seconds)
}

export const questionPrefix = ['E', 'E', 'M', 'P']

// Compare completed token streams, never a partial preview or just the final letter.
export function sequencePairs(panel, left, right) {
  const rows = (name) => panel.arms.find((arm) => arm.name === name)?.rows
  const a = rows(left)
  const b = rows(right)
  const same = []
  const different = []
  panel.ids.forEach((id, i) => {
    const x = a?.[i]?.sequence
    const y = b?.[i]?.sequence
    if (!x || !y) return
    if (x === y) same.push(id)
    else different.push(id)
  })
  return { same, different }
}

export const laneLabels = (t) => [
  t('GPQA · Breve', 'GPQA · Short'),
  t('GPQA · Esteso', 'GPQA · Long'),
  t('Matematica', 'Math'),
  'Python',
]
