import { currentGroup, requiresAdapter, rosterBreakdown } from './stagePlan.js'
import { ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react'
import { cohortNames } from './Cohort.jsx'
import snapshot from '../../docs/results/2026-12-17.json' with { type: 'json' }
import calibration from './officialCalibration.json' with { type: 'json' }
import { calibrationReview, clockFinding } from './officialBudget.js'
import { reviewReasons } from './confirmationReview.js'
import { shortCap } from './benchWorkspace.js'
import { suiteLabel } from '../transfer.js'
import useLocal from './useLocal.js'
import policy from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }

function panelVerdict(result, t) {
  if (!result?.complete || result.awaitingGroup) return t('In attesa','Pending')
  if (result.transfer) return t('Soglie raggiunte','Targets met')
  if (!result.scanned) return t('Verifica tracce','Check traces')
  if (result.lost || result.wrong || result.invalid) return t('Regressioni','Regressions')
  if (result.costs.includes(null)) return t('Costi incompleti','Incomplete costs')
  return t('Risparmio insufficiente','Savings below target')
}

function PairedCosts({ row, name, t, percent }) {
  const { result, measured } = row
  const { reasoningSavings, tokenSavings, activeSavings } = policy.gates
  const goals = [
    [t('Ragionamento','Reasoning'),reasoningSavings],
    [t('Token generati','Generated tokens'),tokenSavings],
    [t('Tempo attivo','Active time'),activeSavings],
  ]
  const marks = [
    [t('Corrette perse','Correct answers lost'),'lost'],
    [t('Nuove errate','New wrong'),'wrong'],
    [t('Nuove invalide','New invalid'),'invalid'],
    [t('Nuove incomplete','New unfinished'),'unfinished'],
    [t('Errori risolti','Wrong answers fixed'),'fixed'],
    [t('Recuperi','Recoveries'),'recovered'],
  ]
  const panels = [result,measured]
  const labels = [t('Breve','Short'),t('Esteso','Long')]
  return <details className="crCosts">
    <summary>
      <span><b>{row.id}</b><small>{name}</small></span>
      {panels.map((value,i) => <span key={labels[i]}>
        {labels[i]} <b>{value ? value.ok + '/' + value.pairs : '—'}</b>
        <small data-clear={value?.transfer && !value.awaitingGroup}>{panelVerdict(value,t)}</small>
      </span>)}
      <ChevronDown aria-hidden="true" />
    </summary>
    <table aria-label={row.id + ' · ' + t('Rispetto a Originale','Compared with Original')}>
      <thead><tr><th scope="col">{t('Rispetto a Originale','Compared with Original')}</th>
        {labels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row">{t('Corrette di Originale','Original correct')}</th>
          {panels.map((value,i) => <td key={labels[i]}>{value ? value.baseline + '/' + value.pairs : '—'}</td>)}
        </tr>
        {goals.map(([label,goal],index) => <tr key={label}>
          <th scope="row">{label} <small>≥ {percent(goal)}</small></th>
          {panels.map((value,i) => {
            const saved = value?.costs[index]
            return <td key={labels[i]} data-clear={saved != null && saved >= goal}>{percent(saved)}</td>
          })}
        </tr>)}
        {marks.map(([label,key]) => <tr key={key}>
          <th scope="row">{label}</th>
          {panels.map((value,i) => <td key={labels[i]}>{value?.[key] ?? '—'}</td>)}
        </tr>)}
      </tbody>
    </table>
  </details>
}

export function OfficialReview({ roster, t, fmt }) {
  const { board, picked } = roster
  const latest = currentGroup(board,'long')
  const longIds = latest.plan?.variants ?? board.variants
  const members = board.byId.filter(r => longIds.includes(r.id) || picked.includes(r.id) || r.longRevision)
  const names = cohortNames(t)
  const percent = value => value == null ? '—' : fmt(100 * value,1) + '%'
  const { reasoningSavings, tokenSavings, activeSavings } = policy.gates
  return <section className="crPane">
    <div className="crHead"><h2>{t('Criteri di efficienza','Efficiency criteria')}</h2>
      <a href={'#home/ud-round-long' + t('/it','/en')}>{t('Vedi Esteso','View Long')} <ArrowRight /></a></div>
    <p>{t('Su entrambi i gruppi, conserva le corrette senza nuove errate, invalide o cicli lunghi. Risparmi minimi rispetto a Originale',
      'On each panel retain correct answers with no new wrong answers, invalids or long loops. Minimum savings against Original')}
      {' · '}{percent(reasoningSavings)} {t('ragionamento','reasoning')} · {percent(tokenSavings)} {t('token','tokens')} · {percent(activeSavings)} {t('tempo attivo','active time')}.</p>
    {board.valid ? <>
      <details className="crRules" open={latest.report?.state === 'complete'}>
      <summary>{t('Risparmi per versione','Savings by version')} · {members.length}</summary>
      <p className="crNote">{t('Apri una variante per confrontare i due gruppi. Le percentuali misurano il risparmio sulle domande abbinate. Un valore negativo indica un costo maggiore.',
        'Open a variant to compare both panels. Percentages measure savings on matched questions. A negative value means higher cost.')}</p>
      {members.map(row => <PairedCosts key={row.id} {...{row,t,percent}} name={names[row.id]} />)}
      </details>
      {members.length > 0 && members.every(row => row.result?.complete && !row.result.awaitingGroup && !row.result.transfer) &&
        <p className="crNote">{t('Nessuna variante selezionata raggiunge tutte le soglie di efficienza su Breve. Esteso misura anche la qualità. Il primo pilota resta su Originale.',
          'No selected version meets all efficiency criteria on Short. Long also tests quality. Original remains the first pilot.')}</p>}
      <p className="crNote">{t('Le aggiunte manuali seguono gli stessi criteri. I controlli restano nel confronto GPQA. Per P119, H39 e H39.1 serve anche un adattatore per risposte aperte.',
        'Manual picks follow the same criteria. Controls stay in GPQA. P119, H39 and H39.1 also require an open-answer adapter.')}</p>
      {latest.report?.state === 'complete' && <a className="hmBtn" href={'#home/decisions/confirmation' + t('/it','/en')}>{t('Conferma','Confirmation')} <ArrowRight /></a>}
    </> : <p>{t('In attesa della selezione verificata sul Mac.','Waiting for the verified local selection.')}</p>}
  </section>
}


export function OfficialChecks({ roster, t, fmt }) {
  const { board, picked } = roster
  const { plan, report } = currentGroup(board, 'long')
  const complete = board.valid && plan && report?.state === 'complete' && report.digest === plan.digest &&
    report.done === rosterBreakdown(plan).trials && !report.held && !report.current
  const inbox = useLocal(picked.length ? 'bench/research-inbox' : null, Math.floor((board.readAt ?? 0) / 15000))
  const reasons = reviewReasons(t)
  const { pilot } = snapshot
  const [control, longer, larger] = calibration.profiles
  const rows = calibrationReview()
  const labels = {
    pair: t('Manca il confronto a 128K', 'Awaiting the 128K comparison'),
    keep: t('Successo a 128K', 'Solved at 128K'),
    stop: t('Verifica la causa di arresto', 'Check why the trial stopped'),
    time: t('Tempo insufficiente o ignoto', 'Insufficient or unknown time'),
    progress: t('Verifica progressi e tempo', 'Review progress and time'),
  }
  return <>
    <section className="crPane">
      <div className="crHead">
        <h2><ShieldCheck />{t('4 · Calibrazione di Originale', '4 · Original calibration')}</h2>
        <span className="crCount">{t('Anteprima v2', 'v2 preview')}</span>
      </div>
      <p>{t('Parti da Coq. A parità di compito e di budget totale, più spazio per turno permette di completare un’azione?',
        'Start with Coq. On the same task and total budget, does a longer turn let the model finish an action?')}</p>
      <div className="crReference">
        <b>Metal · {calibration.gpuLayers}</b>
        <span>{t('Contesto','Context')} <b>{fmt(calibration.modelContext)}</b></span>
        <span>{t('Ingresso per turno','Input per turn')} <b>{fmt(calibration.inputLimit)}</b></span>
        <span>{t('Uscita per turno','Output per turn')} <b>{fmt(control.turnCap)} → {fmt(longer.turnCap)}</b></span>
        <span>{t('Totale generato per compito','Total output per task')} <b>{fmt(control.outputCap)}</b></span>
      </div>
      <div className="crRows">
        {rows.map(({ suite, deadline, next }) => <div key={suite}>
          <b>{suiteLabel(suite,t)}</b><span>{labels[next]} · {t('Limite','Time limit')} {fmt(deadline)} s</span>
          <b>{shortCap(larger.outputCap)} · {t('Sospeso','On hold')}</b>
        </div>)}
      </div>
      {rows.every(row => row.next === 'pair') && <p className="crNote">
        {t('Manca una velocità misurata con i profili v2 abbinati.', 'No matched v2 rate has been measured yet.')}
      </p>}
      <p>{t('Valuta 256K totali a contesto invariato solo se a 16K per turno Originale esaurisce 128K senza risolvere, fa progressi verificabili e il tempo basta. Con una soluzione verificata conserva il budget minore.',
        'Consider 256K total in the same context only if Original at 16K per turn exhausts 128K without solving, makes verifiable progress and has enough time. Keep the smaller budget if it works.')}</p>
      <details className="crRules">
        <summary>{t('Pilota precedente', 'Earlier pilot')} · {snapshot.date}</summary>
        <p>{t('Ingresso per turno','Input per turn')} {fmt(pilot.inputLimit)} · {t('Uscita per turno','Output per turn')} {fmt(pilot.turnCap)}.
          {' '}{t('Il diverso limite di ingresso richiede un nuovo controllo.', 'The different input limit requires a fresh control.')}</p>
        <div className="crRows">
          {rows.map(({ suite, id }) => {
            const task = pilot.tasks[suite]
            return <div key={suite}>
              <b>{id}</b>
              <span>{task.generated != null && fmt(task.generated) + ' tok · '}
                {task.end === 'limit' ? t('Budget esaurito','Token cap reached') :
                  task.end === 'paused' ? t('In pausa','Paused') :
                  task.end === 'not-started' ? t('Mai avviato','Not started') : '—'}</span>
              <b>{task.grade == null ? t('Senza voto','Ungraded') : t('Voto ','Score ') + fmt(task.grade)}</b>
            </div>
          })}
        </div>
        <p>{t('Coq ha eseguito solo','Coq ran only')} {pilot.tasks.terminal.actions.run} {t('comandi. Turni al limite pieno','commands. Turns at the full cap')} {pilot.tasks.terminal.fullTurnLimits}/{pilot.tasks.terminal.turns}.</p>
      </details>
      <p className="crNote">{complete ? t('Esteso concluso.', 'Long complete.') : t('Verifica il completamento di Esteso.', 'Verify completion of Long.')}
        {' '}{t('Rivedi le coppie, verifica il nuovo esecutore, memoria, isolamento e strumenti. Serve il via dell’operatore. La prenotazione salva solo gli orari.',
          'Review the pairs and check the new worker, memory, isolation and tools. Operator approval is required. A reservation only saves times.')}</p>
    </section>
    <section className="crPane">
      <div className="crHead">
        <h2>{t('5 · Confronto finale', '5 · Final comparison')}</h2>
        <a href={'#home/decisions/confirmation' + t('/it','/en')}>{t('Conferma indipendente','Independent confirmation')} <ArrowRight /></a>
      </div>
      <p>{t('La conferma Redux copre solo la scelta multipla. Ogni candidata richiede validazione e replica su gruppi distinti ai due budget, poi una verifica separata per i compiti aperti.',
        'Redux covers multiple choice only. Each nominee needs validation and replication on disjoint groups at both budgets, then a separate review for open-ended tasks.')}</p>
      {rows.every(row => row.next !== 'keep') &&
        <p className="crNote">{t('Nessuna suite ha ancora un budget verificato nel confronto v2.',
          'No suite has a verified budget in the v2 comparison yet.')}</p>}
      {picked.length ? <div className="crRows">
        {picked.map(id => <div key={id}><b>{id}</b>
          <span>{reasons[clockFinding(inbox?.data?.clock,id)] ?? t('Conferma non verificata','Confirmation unverified')}</span>
          <b>{requiresAdapter(id) ? t('Serve adattatore','Needs adapter') : t('Compatibilità da verificare','Check compatibility')}</b>
        </div>)}
      </div> : <p className="crNote">{t('Solo Originale nel piano.', 'Only Original in this plan.')}</p>}
      <details className="crRules" open>
        <summary>{t('Compiti fuori dal pilota precedente, da verificare', 'Tasks outside the previous pilot, pending review')}</summary>
        <p>{t('Tutti i dieci compiti della vecchia riserva erano nel pilota Compact. Li escludiamo anche in assenza di voto. Nessun compito è certificato per il confronto finale. L’esecutore attuale non ammette questi nuovi ID.',
          'All ten tasks in the old reserve were in the Compact pilot. We exclude them even without a grade. Zero tasks are certified for the final comparison. The current worker admits none of these additional IDs.')}</p>
        <div className="crRows">
          {rows.map(({ suite, screen, replication, withheld }) => <div key={suite}><b>{suiteLabel(suite,t)}</b>
            <span>Screening {screen} · {t('Replica','Replication')} {replication}
              {!withheld && t(' · Servono nuovi compiti',' · New tasks required')}</span>
            <b>{t('Totale','Total')} {withheld}</b></div>)}
        </div>
        <p>{t('Escludi i compiti di calibrazione. Fissa per suite il budget minimo verificato e lo stesso profilo per Originale e candidata. Registra voti e costi dei tentativi, inclusi i fallimenti. Serve un via separato per ogni confronto.',
          'Exclude calibration tasks. Freeze each suite’s smallest verified budget and use the same profile for Original and the candidate. Record grades and costs including failed attempts. Each comparison requires separate approval.')}</p>
      </details>
    </section>
  </>
}
