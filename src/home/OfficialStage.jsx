import { currentGroup } from './stagePlan.js'
import { ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react'
import { cohortNames } from './Cohort.jsx'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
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
      <p className="crNote">{t('Le aggiunte manuali seguono gli stessi criteri. I controlli restano nel confronto GPQA. Per P119 e H39 serve anche un adattatore per risposte aperte.',
        'Manual picks follow the same criteria. Controls stay in GPQA. P119 and H39 also require an open-answer adapter.')}</p>
      {latest.report?.state === 'complete' && <a className="hmBtn" href={'#home/decisions/confirmation' + t('/it','/en')}>{t('Conferma','Confirmation')} <ArrowRight /></a>}
    </> : <p>{t('In attesa della selezione verificata sul Mac.','Waiting for the verified local selection.')}</p>}
  </section>
}


export function OfficialChecks({ roster, t, fmt }) {
  const { board, picked } = roster
  const complete = currentGroup(board,'long').report?.state === 'complete'
  return <section className="crPane">
    <div className="crHead">
      <h2><ShieldCheck />{t('Prima dell’avvio','Before launch')}</h2>
      <span className="crCount">{t('Da validare','Unverified')}</span>
    </div>
    <p>{t('Originale esegue per primo un compito per suite. Le candidature richiedono una verifica separata.',
        'Original runs one task per suite first. Nominations require a separate check.')}</p>
    <details className="crRules">
      <summary>{t('Contesto, isolamento e conferma','Context, isolation and confirmation')}</summary>
        <div className="crRows">
          <div><b>{t('Esteso','Long')}</b><span>{complete ? t('Confronto concluso','Comparison complete') : t('Completare il gruppo selezionato','Finish the selected group')}</span><b>{complete ? '✓' : '—'}</b></div>
          <div><b>{t('Candidature','Candidates')}</b><span>{picked.length ? picked.join(' · ') :
            t('Approvazione dopo l’analisi per domanda','Approval after question-level review')}</span><b>{picked.length || '—'}</b></div>
          <div><b>{t('Contesto','Context')}</b><span>{t('Profilo attuale','Existing profile')} {fmt(policy.profile.context)} → {fmt(target.modelContext)} · {t('prova di memoria necessaria','memory test required')}</span><b>{t('Da validare','Unverified')}</b></div>
          <div><b>{t('Ambiente','Environment')}</b><span>{t('Verifica isolamento e strumenti sul nuovo profilo','Check isolation and tools on the new profile')}</span><b>—</b></div>
        </div>
        <p className="crNote">{t('Il budget copre tutti i turni. La finestra richiesta deve contenere fino a 122.880 token in ingresso e 8.192 in uscita per turno. Nessun avvio automatico.',
          'The output budget spans all turns. The requested context must fit up to 122,880 input and 8,192 output tokens per turn. No automatic launch.')}</p>
        </details>
  </section>
}
