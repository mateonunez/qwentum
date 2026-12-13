import { families } from '../unifiedGroups.js'
import { shortFamilies } from '../shortFamilies.js'
import { temporalPlans } from '../temporalGpqa.js'
import { finalFamilies } from '../finalGpqa.js'
import { ultimaStandings } from '../confirmationStats.js'
import { pairedShort } from '../gpqaFocus.js'

export const outcomes = ['correct', 'wrong', 'unfinished', 'invalid', 'pending']
export const marks = ['✓', '×', '…', '!', '·']
export const rate = (row) => (row?.ms > 0 ? (1000 * row.emitted) / row.ms : null)
export const grade = (row) => outcomes.indexOf(row?.status ?? 'pending')
export const letter = (row) => (Number.isInteger(row?.choice) ? 'ABCD'[row.choice] : '—')
export const countRows = (p) => p.arms.reduce((n, a) => n + a.rows.filter(Boolean).length, 0)
export const active = (p) => ['running', 'starting'].includes(p?.status)
export const liveArm = (p) => p?.arms[p.active]?.name
export const progress = (p) => ({ count: countRows(p), total: p.ids.length * p.arms.length })
export function labels(t) {
  const result = {}
  for (const g of [...families(t), ...shortFamilies(t), ...finalFamilies(t)])
    for (const [id] of g.items) result[id] = g.title
  for (const p of temporalPlans)
    for (const [id, info] of Object.entries(p.info)) result[id] = t(...info.title)
  return {
    ...result,
    Original: t('Riferimento', 'Baseline'),
    Min: t('Norma minima', 'Minimum norm'),
    '347°': t('Rotazione', 'Rotation'),
    Selective: t('Interferenza selettiva', 'Selective interference'),
    Timer: t('Soglia di 200 token', '200-token threshold'),
    'H4-A': 'Riemann',
    'H4-B': t('Equidistanti', 'Uniform spacing'),
    'H4-C': t('Casuali', 'Random spectrum'),
    'H4-D': t('Frequenze native', 'Native spectrum'),
    'H5-3D': t('Spettro 3D', '3D spectrum'),
    'H5-315': t('Periodo 315', '315-token period'),
    'H5-Mirror': t('Specchio', 'Mirror'),
    'H5.3-A': t('Specchio protetto ×2', 'Protected mirror ×2'),
    'H5.3-B': t('315 protetta ×2', 'Protected 315 ×2'),
    'H5.3-C': t('Specchio protetto ×1', 'Protected mirror ×1'),
    'H6-A': t('Differenza dei centroidi', 'Centroid difference'),
    'H6-B': t('Discriminante di Fisher', 'Fisher discriminant'),
    'H7.1': t('Vincoli 2D', '2D constraints'),
    'H7-3D': t('Vincoli 3D', '3D constraints'),
    'H7.2-D66': t('Vincoli Diamond 66', 'Diamond 66 constraints'),
    'H7.2': t('Chiusure forzate', 'Forced stops'),
    'H12-S': t('Piano permutato', 'Shuffled plane'),
    'H12-R': t('Piano casuale', 'Random plane'),
    'H18+': t('Rotazione positiva', 'Positive rotation'),
    'H18-': t('Rotazione negativa', 'Negative rotation'),
    'H18-R': t('Rotazione casuale', 'Random rotation'),
    'H24-A': t('Fase relativa ++', 'Relative phase ++'),
    'H24-B': t('Fase relativa +−', 'Relative phase +−'),
    'H24-C': t('Fase relativa −+', 'Relative phase −+'),
    'H33.1': t('Rivale storica', 'Historical rival'),
    'H33.3': t('Rivale in vantaggio', 'Prior leader'),
    'H33.4': t('Lettura nativa', 'Native readout'),
    'H33-Top2': t('Due finaliste', 'Final two'),
    'H33-Review': t('Seconda verifica', 'Second review'),
    'H34-Control': t('Ordine invariato', 'Original order'),
  }
}
export function leaderboard(panel, short, long, both, ref) {
  const panels = both ? [pairedShort(short, long), long] : [panel]
  const names = panels[0].arms.map((a) => a.name)
  const lanes = panels.map((p) => ({ name: p.name, ids: p.ids, calibration: [] }))
  return { names, ...ultimaStandings(lanes, panels, names, Math.max(0, names.indexOf(ref))) }
}
// Supplement scores always stay on their own board with their declared controls.
export function boards(short, long, temporal) {
  const list = [
    { id: 'short', panel: short },
    { id: 'long', panel: long },
  ]
  for (const batch of temporal?.batches ?? []) {
    if (!batch) continue
    batch.report.panels.forEach((p, i) => {
      const controls = batch.plan.controls.map((name) => batch.sources[i].arms.find((a) => a.name === name))
      if (!controls.every(Boolean)) return
      list.push({
        id: 'v' + batch.plan.id.split('v').at(-1) + '-' + p.name,
        supplement: batch.plan.arms,
        panel: {
          ...p,
          arms: [...controls, ...p.arms],
          active: p.active == null ? null : p.active + controls.length,
        },
        progress: progress(p),
      })
    })
  }
  return list
}

// gpqa_focus publishes the H33 cursor before it publishes grades. Only the
// verification pass writes rows, in groups of five. Never synthesize a grade.
export function decoderProgress(panel) {
  const members = panel.decoder?.arms
  if (
    !members?.length ||
    !active(panel) ||
    !['replay', 'verify'].includes(panel.phase) ||
    !members.some((a) => a.name === liveArm(panel))
  )
    return null
  const anchor = panel.arms.find((a) => a.name === 'H16.3')
  if (!anchor) return null
  const verifying = panel.phase === 'verify'
  const graded = panel.ids.filter((_, i) => members.every((a) => a.rows[i])).length
  const replayed = panel.ids.filter(
    (_, i) => verifying || i < panel.item || members.every((a) => a.rows[i]),
  ).length
  function state(name, i) {
    const member = members.find((a) => a.name === name)
    if (!member || member.rows[i]) return null
    if (i === panel.item) return verifying ? 'checking' : 'playing'
    return verifying || i < panel.item ? 'replayed' : 'queued'
  }
  return { state, anchor, verifying, graded, replayed, members }
}
