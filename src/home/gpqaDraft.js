import { shuffleId } from './weightFormula.js'
import { directions, identity, nativeKind, newMix, runLimit } from './gpqaRun.js'

export function recipe(id, reference = 'Original') {
  const kind = id === null ? 'mix' : nativeKind(id)
  const base = id === reference ? 'Original' : reference
  const control =
    kind === 'registered'
      ? ['H16.3', ...directions].find((k) => k !== id && k !== base)
      : kind === 'mix'
        ? 'H37'
        : ''
  return { id, reference: base, control, strength: kind === 'registered' ? 100 : 75 }
}

// Remember only the editor choices. A preflight ticket belongs to the mounted review.
export function restoreDraft(text, seed, catalog) {
  try {
    const saved = JSON.parse(text)
    if (!saved || saved.seed !== seed || !Array.isArray(saved.drafts) || saved.drafts.length > runLimit)
      return null
    const seen = new Set()
    for (const draft of saved.drafts) {
      const { id, reference, control, strength } = draft
      if (id !== null && (seen.has(id) || !catalog.some((row) => row.id === id))) return null
      if (!['Original', 'H16.3'].includes(reference) || !['', ...directions].includes(control)) return null
      if (
        !Number.isInteger(strength) ||
        strength < 1 ||
        strength > 100 ||
        (nativeKind(id) === 'registered') !== (strength === 100)
      )
        return null
      seen.add(id)
    }
    return saved.drafts
  } catch {
    return null
  }
}

export function previewDraft(drafts, catalog) {
  const entries = [],
    forms = [],
    seen = new Set()
  for (const draft of drafts) {
    const { id, control, strength } = draft
    const row = catalog.find((r) => r.id === id)
    const formula = row?.template?.version === 3 ? row.template.formula : null
    const kind = formula ? 'formula' : id === null ? 'mix' : nativeKind(id)
    const reference = row?.template?.reference ?? draft.reference
    const code = id ?? newMix(control, strength)
    let issue
    if (kind === 'unsupported' || (kind === 'proposal' && !row?.template)) issue = 'unsupported'
    else if (!['Original', ...directions].includes(reference)) issue = 'reference'
    else if (formula) {
      const key = JSON.stringify([formula.tokens, formula.milliNorm])
      if (seen.has(key)) issue = 'duplicate'
      else {
        seen.add(key)
        entries.push({ id, reference, control: shuffleId(id), formula, revision: null })
      }
    } else if (control === reference || !directions.includes(control) || control === code) issue = 'control'
    else if (strength < 100 && seen.has(newMix(control, strength))) issue = 'duplicate'
    else {
      seen.add(newMix(control, strength))
      entries.push({ id: code, reference, control, strength, revision: null })
    }
    forms.push({ row, kind, reference, code, issue })
  }
  return {
    entries,
    forms,
    valid: drafts.length > 0 && drafts.length <= runLimit && drafts.length === entries.length,
  }
}

export async function sealEntries({ valid, entries, forms }) {
  if (!valid) throw Error('draft')
  return Promise.all(
    entries.map(async (e, i) => ({
      ...e,
      revision: ['proposal', 'formula'].includes(forms[i].kind)
        ? await identity(forms[i].row.template)
        : null,
    })),
  )
}
