import index from './variantIndex.json' with { type: 'json' }
import { legacyVariants, variants } from './contracts.js'

export const panels = index.panels
export const entries = index.entries
export const recommended = legacyVariants.slice(1)
export const experiments = variants.filter((id) => !legacyVariants.includes(id))
export function registered(id) {
  return id !== 'Original' && variants.includes(id)
}
export function armNames(t) {
  return Object.fromEntries(
    Object.entries(entries).map(([id, { title }]) => [
      id,
      id === 'Original' ? t('Riferimento', 'Baseline') : t(title.it, title.en),
    ]),
  )
}
export function eligibility(id, t) {
  if (id === 'Original') return t('Riferimento', 'Baseline')
  if (recommended.includes(id)) return t('Candidata', 'Candidate')
  if (registered(id)) return t('Sperimentale', 'Experimental')
  if (id === 'H33.1') return t('Solo GPQA', 'GPQA only')
  return t('Fuori registro', 'Not registered')
}
export const gpqaOnly = (t) =>
  t(
    'H33.1 verifica due risposte A–D in entrambi gli ordini. Qui il modello consegna file, quindi serve un altro protocollo.',
    'H33.1 verifies two A–D choices in both orders. These tasks require file submissions, so a different protocol is needed.',
  )
const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function searchArms(query) {
  const text = normalize(query.trim())
  const ids = Object.keys(entries).filter((id) => id !== 'Original')
  const exact = ids.find((id) => normalize(id) === text)
  if (exact) return [exact]
  return ids.filter((id) => {
    const title = entries[id].title
    const words = normalize(id + ' ' + title.en + ' ' + title.it)
    return text.split(/\s+/).every((word) => words.includes(word))
  })
}
