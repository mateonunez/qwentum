import { confirmFamily, freezeConfirmation } from '../../research/screen/confirmation.js'
import { assessEndpoints } from '../../research/screen/confirmationEndpoints.js'

export async function reviewSubmission(manifest, input) {
  const report = await confirmFamily(manifest, input)
  const diagnostics = assessEndpoints(manifest, input)
  if (diagnostics)
    for (const [i, result] of report.results.entries()) result.diagnostic = diagnostics[i]
  return report
}

// Keep submitted rows transient. Only the validated manifest and the scorer's
// aggregate result may reach the view. A precomputed verdict is never evidence.
export async function reviewFile(file, locked = null) {
  if (file.size > 64 * 1024 * 1024) throw Error('size')
  const input = JSON.parse(await file.text())
  if (!locked) return { manifest: input, seal: await freezeConfirmation(input) }
  return reviewSubmission(locked.manifest, input)
}

// Never echo input, identifiers, paths or parser messages into the UI.
export function problem(error, t) {
  if (error instanceof SyntaxError) return t('JSON non valido.', 'Invalid JSON.')
  const message = error?.message ?? ''
  if (message === 'missing')
    return t('Nessuna conferma v3 disponibile sul Mac.', 'No v3 confirmation available on this Mac.')
  if (message === 'local')
    return t('Controlla i file locali e le ricevute v3.', 'Check the local v3 files and receipts.')
  if (message === 'size') return t('Limite per file di 64 MiB.', 'File limit is 64 MiB.')
  if (/exposure|coverage/.test(message))
    return t(
      'Controlla i gruppi, le sovrapposizioni e il registro delle domande già usate.',
      'Check group coverage, overlap and the record of previously used questions.',
    )
  if (/seal|attestation|receipt/.test(message))
    return t(
      'Controlla l’impronta del piano, l’attestazione e le ricevute distinte.',
      'Check the plan digest, attestation and distinct receipts.',
    )
  if (/runtime|implementation|run identity/.test(message))
    return t(
      'Controlla il motore e le versioni del protocollo.',
      'Check runtime support and protocol versions.',
    )
  if (/budget|time|setup/.test(message))
    return t('Controlla i limiti di token e i tempi.', 'Check token limits and recorded times.')
  return t(
    'File incompatibile. Apri prima il piano v3, poi le misure native abbinate.',
    'Incompatible file. Open the v3 plan first, then its paired native measurements.',
  )
}

export function reviewLabels(t) {
  return {
    review: t('Da valutare', 'For review'),
    isolated: t('Isolata', 'Isolated'),
    inconclusive: t('Inconcludente', 'Inconclusive'),
    rejected: t('Scartata', 'Rejected'),
  }
}

export function reviewReasons(t) {
  return {
    passed: t('Soglie superate, serve revisione', 'Thresholds met, review required'),
    gpqaOnly: t('Solo scelta multipla', 'Multiple choice only'),
    uncertain: t('Evidenza insufficiente dopo Holm', 'Insufficient evidence after Holm'),
    single: t('Il vantaggio dipende da una domanda', 'One question drives the gain'),
    incomplete: t('Misure incomplete', 'Incomplete measurements'),
    control: t('Nessun vantaggio sul controllo', 'No gain over control'),
    sequence: t('Sequenza diversa', 'Changed sequence'),
    lost: t('Risposte corrette perse', 'Lost correct answers'),
    early: t('Chiusura prematura errata', 'Early answer error'),
    errors: t('Aumento degli errori', 'More errors'),
    mixed: t('Risparmio con più errori', 'Savings with more errors'),
    fixes: t('Poche correzioni', 'Too few corrections'),
    time: t('Soglia di tempo mancata', 'Time threshold missed'),
    activeTime: t('Risparmio di tempo attivo insufficiente', 'Insufficient active time saved'),
    clockCost: t('Costo di Fixed Clock fuori tolleranza', 'Fixed Clock cost outside tolerance'),
    tokens: t('Risparmio di token insufficiente', 'Insufficient token savings'),
    reasoning: t('Risparmio di ragionamento insufficiente', 'Insufficient reasoning savings'),
    retained: t('Nessun risparmio sulle corrette mantenute', 'No time saved on retained correct answers'),
    payback: t('Costo iniziale non recuperato', 'Setup cost unrecovered'),
    prefix: t('Sequenza incompleta', 'Incomplete sequence'),
    loop: t('Ripetizione rilevata', 'Loop detected'),
    stop: t('Arresto diverso', 'Different stop'),
    newErrors: t('Nuovi errori o prove incomplete', 'New errors or unfinished answers'),
  }
}
