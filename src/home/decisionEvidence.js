import protocol from '../../research/screen/convergence-plan-v1.json' with { type: 'json' }
import replay from '../../research/screen/semantic-convergence-v1.json' with { type: 'json' }
import study from '../../research/screen/native-study-v1.json' with { type: 'json' }
import { readNativeStudy } from '../../research/screen/nativeStudy.js'
import { runStatus } from './benchWorkspace.js'
import { admitted, currentEvidence, currentGroup, rosterBreakdown } from './stagePlan.js'

const native = readNativeStudy(study, protocol, replay.plan)

// This is a read model. An observation can change the next useful action without
// changing the proposal, its research verdict or the list of executable revisions.
function nativeEvidence(revision, t) {
  if (!['P117.v1', 'P118.v1'].includes(revision)) return
  if (!native) return { label:t('Dati da verificare','Check evidence'), rows:[],
    next:t('Verifica lo studio nativo prima di decidere.', 'Verify the native study before deciding.') }
  if (revision === 'P117.v1') {
    const { parity, controls } = native.P117
    return {
      label: parity ? t('Da replicare','Repeat needed') : t('Sequenza diversa','Sequence changed'),
      rows: [
        [t('Prova nativa','Native test'),t('Una domanda di sviluppo, un seme','One development question, one seed')],
        [t('Prima divergenza','First difference'), ['signs','text'].map((key,i) =>
          (i ? t('Testo','Text') : t('Segni','Signs')) + ' · ' + (controls[key].firstDifference ?? '—')).join(' / ')],
      ],
      next:parity ? t('Serve una replica indipendente.', 'An independent repeat is required.')
        : t('Verificare il primo token diverso prima di confrontare i tempi. La sequenza esatta è un requisito.',
          'Resolve the first token mismatch before comparing times. Exact sequence parity is required.'),
    }
  }
  const { groups, policies, sameWithoutMotion } = native.P118
  const p = policies.freeze.pairs
  return {
    label:t('Pilot di sviluppo','Development pilot'),
    rows: [
      ['Semantic Freeze', p.correct + '/' + p.all + t(' corrette contro ',' correct vs ') + p.originalCorrect + '/' + p.all + t(' di Originale',' for Original')],
      [t('Esiti abbinati','Paired outcomes'),t('Guadagni ','Gains ') + p.strictGained + t(' · Perse ',' · Lost ') + p.strictLost],
      [t('Senza moto ortogonale','Without orthogonal motion'), sameWithoutMotion + '/' + p.all + t(' scelte invariate',' decisions unchanged')],
    ],
    next:t('I gruppi di sviluppo sono ', 'Development groups total ') + groups +
      t('. Le perdite impediscono di adottare l’uscita anticipata. Verificare su domande nuove se il controllo più semplice basta.',
        '. Losses rule out adopting early exit. Test whether the simpler control suffices on fresh questions.'),
  }
}

function diagnostic(board, t) {
  const d = board.short?.diagnostic
  if (!d?.graded) return
  const score = n => n + '/' + d.eligible
  return {
    label:t('Diagnostica','Diagnostic'),
    rows: [
      ['P106.v2',d.eligible + '/' + d.graded + t(' domande idonee',' eligible questions')],
      ...(d.eligible ? [[t('Risposte corrette','Correct answers'), t('Originale ','Original ') + score(d.base) +
        ' · P106 ' + score(d.fourth.correct) + t(' · Controllo ',' · Control ') + score(d.terminal.correct)]] : []),
    ],
    next:t('Letture aggiuntive su Originale nel primo Breve. Restano fuori classifica e non cambiano P106.v1.',
      'Additional reads on Original in the first Short round. They stay outside the ranking and leave P106.v1 unchanged.'),
  }
}

function resultLine(id, result, t) {
  const s = result
  const scores = s.ok + '/' + s.pairs + t(' contro ',' vs ') + s.baseline + '/' + s.pairs
  const changes = [
    [s.fixed, t('errori risolti','wrong fixed')], [s.recovered, t('recuperi','recovered')],
    [s.lost, t('corrette perse','correct lost')], [s.wrong, t('nuove errate','new wrong')],
    [s.invalid, t('nuove invalide','new invalid')], [s.unfinished, t('nuove incomplete','new unfinished')],
  ].filter(([n]) => n > 0).map(([n,label]) => label + ' ' + n)
  if (s.qualified) changes.push(t('nessuna corretta persa','no correct answers lost'))
  return [id, [scores, ...changes].join(' · ')]
}

function gpqa(entries, board, t) {
  const short = currentGroup(board, 'short')
  const long = currentGroup(board, 'long')
  const official = currentGroup(board,'official').plan?.picked ?? board.nomination?.candidates ?? []
  const planned = long.plan?.variants ?? board.variants
  const manual = long.plan ? rosterBreakdown(long.plan).manual : board.draft.include
  const rows = []
  const qualified = []
  const measured = []
  const pending = []
  const included = []
  for (const row of entries) {
    const { id, result, shortRevision, longRevision } = row
    if (result?.complete && !result.awaitingGroup) {
      rows.push(resultLine(id + t(' · Breve',' · Short') + (shortRevision ? ' r' + shortRevision : ''), result,t))
      if (result.qualified) qualified.push(id)
    } else pending.push(id)
    if (row.measured?.complete && (longRevision || board.long?.state === 'complete' && board.frozen?.variants.includes(id))) {
      measured.push(id)
      rows.push(resultLine(id + t(' · Esteso',' · Long') + ' r' + (longRevision ?? 1),row.measured,t))
    }
    if (planned.includes(id) && long.report?.state !== 'complete') {
      included.push(id)
    }
  }
  const repeating = short.report?.state === 'complete' ? [] :
    entries.filter(r => short.plan?.picked?.includes(r.id)).map(r => r.id)
  if (repeating.length) rows.push([t('Breve','Short') + ' r' + short.plan.revision,
    repeating.join(', ') + ' · ' + runStatus(short.report?.state ?? 'planned',t)])
  const nominations = entries.filter(r => official.includes(r.id)).map(r => r.id)
  if (included.length) rows.push([t('Esteso','Long'), included.map(id => id +
    (manual.includes(id) ? t(' · Manuale',' · Manual') : t(' · Qualificata',' · Qualified'))).join(' / ')])
  if (nominations.length) rows.push([t('Candidature','Nominations'),nominations.join(', ')])
  const base = { rows, paired:true }
  if (repeating.length && (!included.length || short.plan.version === 12)) return {
    ...base, stage:'short', label:t('Nuovo Breve','New Short'),
    next:t('Attendi il giro completo. Gli eventuali esiti precedenti restano separati.',
      'Wait for the round to finish. Earlier results stay separate.'),
  }
  if (included.length) return {
    ...base, stage:'long', label:long.report ? t('Esteso · ','Long · ') + runStatus(long.report.state,t) : t('Nel piano Esteso','In Long plan'),
    next:long.report ? t('Segui il giro. La decisione richiede il confronto completo.', 'Follow the round. The decision needs the full comparison.')
      : t('Controlla le versioni e l’ora di pausa prima di confermare l’avvio.',
        'Review the roster and pause time before confirming launch.'),
  }
  if (measured.length) {
    const eligible = entries.filter(r => r.review).map(r => r.id)
    return {
      ...base, stage:'official', label:eligible.length ? t('Da confermare','Needs confirmation') : t('Esteso valutato','Long evaluated'),
      next:eligible.length ? eligible.join(', ') + t(' · Verificare costi, validazione indipendente e replica prima degli ufficiali.',
        ' · Check costs, independent validation and repeat before official benchmarks.')
        : t('Le soglie di trasferimento non sono tutte soddisfatte. Esamina costi e regressioni per versione.',
          'Transfer thresholds are not all met. Check costs and regressions by version.'),
    }
  }
  if (qualified.length) return { ...base, stage:'long', label:t('Breve superato','Passed Short'),
    next:qualified.join(', ') + t(' · Valuta l’inclusione in Esteso.', ' · Consider for Long.') }
  if (pending.length) return { ...base, stage:'short', label:t('Breve da completare','Short incomplete'),
    next:t('Manca un confronto completo con Originale per ', 'A complete comparison with Original is missing for ') + pending.join(', ') + '.' }
  if (entries.some(r => !r.result.scanned)) return {
    ...base, stage:'short', label:t('Tracce da verificare','Check traces'),
    next:t('Verifica la presenza di ripetizioni nelle tracce prima di proporre il passaggio.',
      'Check the traces for repetitions before considering advancement.'),
  }
  const previous = entries.every(r => r.group === 'future' && !r.shortRevision)
  return { ...base, stage:'short', previous, tone:'below', label:t('Breve sotto soglia','Below Short threshold'),
    next:t('Rivedi le risposte cambiate prima di ripetere il Breve. Il passaggio a Esteso richiede una scelta manuale.',
      'Review changed answers before repeating Short. Long requires a manual pick.') }
}

// Keep unresolved handoffs prominent. The review order is not a performance ranking.
function priority(item) {
  if (item.origin === 'agent' && ['pending','develop'].includes(item.state)) return 0
  if (item.state === 'screen') return 1
  if (item.origin !== 'catalog') return 2
  if (item.evidence || item.state === 'pending') return 3
  return 4
}

export function decisionActivity(list, source, t) {
  const board = source?.valid && !source.error ? currentEvidence(source) : null
  return list.map(item => {
    if (item.origin !== 'catalog') return item
    const ids = admitted(item)
    let evidence
    if (board && ids.length) {
      const entries = board.byId.filter(r => ids.includes(r.id))
      if (entries.length === ids.length) evidence = gpqa(entries,board,t)
    } else if (item.revision === 'P106.v1' && board) evidence = diagnostic(board,t)
    else evidence = nativeEvidence(item.revision,t)
    return evidence ? { ...item, evidence } : item
  }).sort((a,b) => priority(a) - priority(b))
}
