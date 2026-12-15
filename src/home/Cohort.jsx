import { useState } from 'react'
import replay from '../../benchmark/ud-replay-v1.json' with { type: 'json' }
import { ArrowRight, ArrowUpRight, Check, FlaskConical, Layers, SlidersHorizontal } from 'lucide-react'
import { futureLink } from '../../research/screen/futureProposals.js'
import { arm } from './benchWorkspace.js'
import { choices, priorWork, shortDecision, shortPlan } from './cohort.js'
import { addLink, currentGroup, requiredParent, requiresAdapter } from './stagePlan.js'
import './cohort.css'

const go = (t, path) => '#home/' + path + t('/it','/en')
export function cohortNames(t) {
  return {
    Original: t('Riferimento', 'Reference'), P119: t('Prima divergenza','First divergence'),
    H1: t('Contrasto','Contrast'), H2: t('Amplificazione','Amplification'), H3: t('Miscela','Blend'),
    'H16.1': t('Protezione iniziale','Early protection'), 'H16.5': t('Segnale temporale','Temporal signal'),
    'H16.2': t('Protezione del prompt','Prompt protection'), 'H16.3': t('Equilibrio temporale','Temporal balance'),
    H29: t('Margine robusto','Robust margin'), H37: t('Chiusura adattata','Adaptive close'),
    H39: t('Ripristino su H37','Restore on H37'), 'H39.1': t('Ripristino su H29','Restore on H29'),
    'H37-M': t('Controllo H37','H37 control'), 'H29-M': t('Controllo H29','H29 control'),
  }
}

function ProbeSummary({ report, lang: { t, fmt }, complete }) {
  return <div className="crProbe">
    <div className="crHead"><h3><FlaskConical /> P106.v2 · {t('Quarta alternativa','Fourth option')}</h3>
      <a href={futureLink('P106',t('it','en'))}>{t('Metodo','Method')} <ArrowUpRight /></a></div>
    <p>{t('Su Originale verifichiamo la scelta e un’alternativa in entrambi gli ordini. Il controllo usa la seconda opzione del modello. Queste letture restano fuori classifica.',
      'We check the original choice against a rival in both orders. The control uses the runner-up. These reads are outside the ranking.')}</p>
    {!report || !report.graded ? <small>{complete || report === null ? t('Letture non disponibili','Readout unavailable') : t('In attesa di Originale','Awaiting Original')}</small>
      : <><div className="crProbeList">
        <span>{t('Idonee','Eligible')} <b>{report.eligible}/{report.graded}</b></span>
        {report.eligible > 0 && <>
          <span>{t('Originale','Original')} <b>{report.base}/{report.eligible}</b></span>
          {['fourth','terminal'].map(name => <span key={name}>{name === 'fourth' ? 'P106' : t('Controllo','Control')}
            <b>{report[name].correct}/{report.eligible}</b> · +{report[name].fixed} / −{report[name].lost}</span>)}
          <span>{t('Extra','Extra')} <b>{fmt(report.wall,1)} s</b></span>
        </>}
      </div>
      {report.eligible > 0 && <small>{t('Corrette sulle sole idonee · + errori risolti / − corrette perse. Costo extra di entrambe le letture con caricamento.',
        'Correct on eligible items only · + fixes / − losses. Extra time includes both policies and loading.')}</small>}</>}
  </div>
}

function verdict(row, t) {
  const r = row.result
  if (!r) return t('In attesa','Pending')
  if (!r.scanned) return t('Verifica traccia','Check trace')
  if (r.qualified) return t('Superata','Passed')
  const problems = [
    r.lost && t('Perse ','Lost ') + r.lost,
    r.wrong && t('Nuove errate ','New wrong ') + r.wrong,
    r.invalid && t('Nuove invalide ','New invalid ') + r.invalid,
  ].filter(Boolean)
  if (problems.length) return problems.join(' · ')
  if (r.awaitingGroup || !r.complete) return t('In corso','In progress')
  return t('Nessun guadagno','No gain')
}

function PairedDetail({ row, t }) {
  const { result } = row
  if (!result?.changes.length) return verdict(row,t)
  const status = {
    correct:t('Corretta','Correct'), wrong:t('Errata','Wrong'),
    invalid:t('Invalida','Invalid'), unfinished:t('Incompleta','Unfinished'),
  }
  const decision = shortDecision(result)
  const label = verdict(row,t)
  return <details className="crChanges">
    <summary data-result={decision}>{label}</summary>
    {decision === 'failed' && <b>{t('Sotto soglia · Nuovi errori per domanda', 'Below threshold · New errors by question')}</b>}
    {result.changes.map(({ id,before,after }) =>
      <div key={id}><code>{id}</code> {status[before]} → {status[after]}</div>)}
  </details>
}

function score(result) {
  return result ? result.ok + '/' + result.pairs : '—'
}

export function Selection({ roster, lang: { t, fmt } }) {
  const { board, stage, plan, candidates, edit, enabled, working, state, conflict, save, update, toggle, cancel, slot } = roster
  const [filter, setFilter] = useState('all')
  const selected = plan.variants
  const official = stage === 'official'
  const first = stage === 'short'
  const atSave = plan.qualified ?? plan.winners ?? candidates
  const manual = first ? [] : roster.picked.filter(id => !atSave.includes(id))
  const next = first ? 'long' : 'official'
  const forwarded = !official && enabled && addLink(next, roster.picked, t('it','en'))
  const latestLong = currentGroup(board, 'long').plan
  const registeredLong = latestLong?.variants ?? board.variants
  const missing = !official && selected.length < 2
  const heading = official ? t('Ufficiali','Official') : first ? t('Breve','Short') : t('Esteso','Long')
  const rows = board.byId.filter(r => filter === 'all' || filter === 'picked' && selected.includes(r.id) ||
    filter === 'new' && r.group === 'current' || filter === shortDecision(r.result))
  // Keep the original display order during editing so a toggle never moves its own row.
  rows.sort((a,b) => Number(roster.initial.includes(b.id)) - Number(roster.initial.includes(a.id)))
  const names = cohortNames(t)
  const { unknown, seconds } = priorWork(board, selected)
  const references = [board.reference.selection,board.reference.future,board.baseline]
  const consistent = references.every(r => r?.pairs === shortPlan.lanes[0].ids.length && r.ok === references[0]?.ok)
  const durationMinutes = Math.round(seconds / 60)
  return <section className="crPane crRoster">
    <div className="crHead">
      <h2><Layers />{t('Versioni','Versions')}</h2>
      <span className="crCount" aria-live="polite">{board.valid
        ? selected.length + (selected.length === 1 ? t(' inclusa',' selected') : t(' incluse',' selected'))
        : board.loading ? t('Caricamento…','Loading…') : t('Anteprima','Preview')}</span>
    </div>
    {board.valid && <div className="crReference">
      <b>{arm('Original',t)}</b>
      {consistent && <span>{t('Breve','Short')} <b>{score(board.baseline)}</b></span>}
      {!official && <span>{t('Esteso precedente','Prior Long')} <b>{score(board.reference.priorLong)}</b></span>}
      <span>{t('Riferimento fisso','Fixed reference')}</span>
    </div>}
    <details className="crRules">
      <summary>{t('Criteri di selezione e tempi precedenti','Selection criteria and past timings')}</summary>
      {official ? <p>{t('Originale misura il budget. Per candidare una variante servono entrambi i gruppi, la revisione dei costi e una conferma. Puoi proporre eccezioni.',
        'Original measures the budget. Nominate variants after both panels, cost review and confirmation. You can propose exceptions.')}</p> :
      <p>{t('Per qualificarsi serve almeno una risposta corretta in più di Originale sullo stesso Breve, conservando tutte le sue corrette e senza nuove errate, invalide o ripetizioni lunghe. Puoi includere eccezioni.',
        'To qualify, a version must beat its matched Short reference by at least one correct answer, retain all correct answers and add no wrong, invalid or looping answers. You can include exceptions.')}</p>}
      {board.valid && !consistent && <p>{t('Originale per gruppo','Original by group')} · {t('Breve precedente ','Prior Short ')}{score(board.reference.selection)} · Future {score(board.reference.future)} · {t('Nuovo Breve ','New Short ')}{score(board.baseline)}</p>}
      <p>{t('Apri un esito per vedere le domande cambiate. Risolti indica gli errori corretti. Recuperi conta le risposte incomplete o invalide diventate corrette.',
        'Expand a decision to see changed questions. Fixes correct a wrong answer. Recoveries resolve an unfinished or invalid answer.')}</p>
      {board.valid && seconds != null && <p>{t('Esteso precedente','Prior Long')} · {selected.length - unknown.length}/{selected.length} {t('versioni','versions')} · {
        Math.floor(durationMinutes / 60)} h {durationMinutes % 60} min{unknown.length ?
        ' · ' + t('Tempo da misurare per ','No timing yet for ') + unknown.join(', ') : ''}</p>}
    </details>
    <div className="crActions">
      <label><SlidersHorizontal /> <select aria-label={t('Filtra versioni','Filter versions')} value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">{t('Tutte le versioni','All versions')}</option>
        <option value="picked">{t('Incluse','Selected')}</option>
        <option value="new">{t('Nuovo Breve','New Short')}</option>
        <option value="passed">{t('Breve superato','Passed Short')}</option>
        <option value="failed">{t('Sotto soglia','Below threshold')}</option>
        <option value="held">{t('Da rivedere','On hold')}</option>
        <option value="pending">{t('Da completare','Incomplete')}</option>
      </select></label>
      <button className="hmBtn" disabled={!enabled || !first && !candidates.length} onClick={() => update(candidates)}>
        {first ? t('Azzera varianti','Clear variants') : t('Solo qualificate','Qualified only')}
      </button>
      {edit ? <>
        <button className="hmBtn" disabled={working} onClick={cancel}>{t('Annulla','Cancel')}</button>
        <button className="hmBtn bxPrimary" onClick={save} disabled={!enabled || missing}>
          <Check />{working ? t('Salvataggio…','Saving…') : slot ? t('Salva selezione','Save selection') : t('Salva nuovo giro','Save new round')}</button>
      </> : !slot && <button className="hmBtn" disabled={!enabled} onClick={() => update(roster.picked,true)}>
        {t('Nuovo giro','New round')}</button>}
    </div>
    {(conflict || state === 'error') ? <p role="alert">{t('La selezione è cambiata o il salvataggio non è riuscito. Annulla e riprova.',
      'The selection changed or could not be saved. Cancel and retry.')}</p> :
      <p className="crNote" role="status">{state === 'saved' ? t('Salvato sul Mac. Nessuna prova avviata.','Saved on this Mac. No trials launched.')
        : edit?.incoming ? t('In bozza · ', 'In this draft · ') + edit.incoming.join(', ') +
          t('. Verifica la lista e salva.', '. Review the list and save.')
        : edit && missing ? t('Seleziona almeno una variante.', 'Select at least one candidate.')
        : edit ? t('Modifiche da salvare. I risultati precedenti restano invariati.','Unsaved changes. Earlier results are preserved.')
        : !board.valid ? t('Servono le ricevute locali per modificare la selezione.', 'Local receipts are required to edit this roster.')
        : first ? t('Seleziona le versioni per un nuovo giro. I punteggi riportano le prove precedenti.', 'Choose versions for a new round. Scores reflect prior trials.')
        : official ? t('+ indica una candidatura manuale. La prima prova resta su Originale.', '+ marks a manual nomination. The first pilot stays with Original.')
        : t('+ indica una scelta manuale. I controlli necessari sono inclusi automaticamente.',
        '+ marks a manual pick. Required controls are included automatically.')}</p>}
    <div className="crScroll" tabIndex={0} role="region" aria-label={t('Confronto delle versioni','Version comparison')}>
      <table className="crTable"><thead><tr>
        <th>{t('Includi','Include')}</th><th>{t('Versione','Version')}</th><th>{t('Breve','Short')}</th>
        <th>{t('Risolti','Fixes')}</th><th>{t('Recuperi','Recoveries')}</th><th>{t('Token Breve','Short tokens')}</th>
        <th>{official ? t('Esteso','Long') : t('Esteso prec.','Prior Long')}</th><th>{official ? t('Revisione','Review') : t('Esito Breve','Short decision')}</th>
      </tr></thead><tbody>
      {rows.map(r => {
        const { id, result: s } = r
        const picked = selected.includes(id)
        const dependency = !official && requiredParent(id,selected)
        const link = id === 'P119' ? futureLink(id,t('it','en')) : id.startsWith('H39') ? futureLink('P112',t('it','en')) : '#hypotheses/' + id + t('/it','/en')
        return <tr key={id} data-picked={picked}>
          <td><input type="checkbox" checked={picked} disabled={!enabled || dependency}
            aria-label={t('Includi in ','Include in ') + heading + ' ' + id} onChange={e => toggle(id,e.target.checked)} /></td>
          <th scope="row"><a href={link}>{id}{manual.includes(id) && <sup title={t('Scelta manuale','Manual pick')}>+</sup>} <ArrowUpRight /></a><small>{names[id]}</small></th>
          <td data-title={t('Breve','Short')}><b>{score(s)}</b>{r.shortRevision ? <small>r{r.shortRevision}</small> : s && !s.complete && <small>{t('Parziale','Partial')}</small>}</td>
          <td data-title={t('Risolti','Fixes')}>{s?.fixed ?? '—'}</td>
          <td data-title={t('Recuperi','Recoveries')}>{s?.recovered ?? '—'}</td>
          <td data-title={t('Token','Tokens')}>{s?.tokens != null ? fmt(s.tokens) : '—'}</td>
          <td data-title={official ? t('Esteso','Long') : t('Est. prec.','Prior Long')}>{score(official ? r.measured : r.history)}
            {official && (r.longRevision ? <small>r{r.longRevision}</small> : registeredLong.includes(id) && !r.measured && <small>{t('Nel piano','Planned')}</small>)}</td>
          <td data-pass={official ? !!r.review : !!s?.qualified}>{dependency && <small>{t('Controllo necessario','Required control')}</small>}
            {official && requiresAdapter(id) && <small>{t('Serve adattatore','Needs adapter')}</small>}
            {official ? <span>{r.review ? t('Soglie raggiunte','Targets met') : !r.measured?.complete
              ? t('Esteso da completare','Long incomplete') : t('Soglie non raggiunte','Below target')}</span> :
              <PairedDetail row={r} t={t} />}</td>
        </tr>
      })}
    </tbody></table>
    {!rows.length && <p>{t('Nessuna versione con questo filtro','No versions match this filter')}</p>}</div>
    {forwarded && <div className="crBump">
      <small>{edit ? t('Porta le scelte alla fase successiva senza salvare le modifiche a questo giro.',
        'Carry these picks forward without saving changes to this round.') :
        t('Apri una bozza con le varianti selezionate. Mantieni le scelte già presenti.', 'Open a draft with the selected variants and keep existing picks.')}</small>
      <a className="hmBtn" href={forwarded}>{first ? t('Aggiungi a Esteso','Add to Long') : t('Proponi per gli ufficiali','Nominate for official benchmarks')} <ArrowRight /></a>
    </div>}
  </section>
}

export function HistoricalReserve({ t }) {
  const reserve = replay.roster.filter(id => id !== 'Original' && !choices.includes(id))
  return <section className="crPane">
    <details className="crFold">
      <summary>{t('Varianti storiche fuori dal gruppo','Historical variants outside this group')} · {reserve.length}</summary>
      <p>{t('H16.4 è il confronto più vicino a H16.5. H31 e H38 richiedono un controllo delle chiusure premature. Le misure di Compact restano separate dal nuovo modello.',
         'H16.4 is the closest comparison to H16.5. H31 and H38 need a premature stop check. Compact results stay separate from the new model.')}</p>
      <div><div>{reserve.map(id => <a key={id} href={'#hypotheses/' + encodeURIComponent(id) + t('/it','/en')}>{id}</a>)}</div></div>
      <a href={go(t,'ud-all')}>{t('Sviluppo e risultati precedenti','Development and past results')} <ArrowRight /></a>
    </details>
  </section>
}

export function BatchLinks({ lang: {t}, long }) {
  return <div role="navigation" className="crLinks" aria-label={t('Fase GPQA','GPQA stage')}>
    {['short','long'].map((key,i) => <a key={key} href={go(t,'ud-round-' + key)} aria-current={!!i === long ? 'page' : undefined}>
      {i ? t('Esteso','Long') : t('Breve','Short')}
    </a>)}
  </div>
}

export function BatchAnalysis({ lang, feed, plan }) {
  const { t } = lang
  return <>
    <section className="crPane"><div className="crHead"><h2>{t('Passaggio di fase','Stage review')}</h2>
      <a href={go(t,plan.lanes[0].suite === 'gpqa-short' ? 'ud-round-long' : 'official')}>{plan.lanes[0].suite === 'gpqa-short' ? t('Selezione Esteso','Long selection') : t('Benchmark ufficiali','Official benchmarks')} <ArrowRight /></a></div>
      <p>{t('Applichiamo il filtro alla fine del gruppo. Le stesse domande sono state usate in precedenza. Una replica su domande nuove resta necessaria per confermare il risultato.',
      'We apply the filter once the group is complete. These items have been seen before. Confirmation requires a repeat on new questions.')}</p>
    </section>
    {plan === shortPlan && <ProbeSummary lang={lang} report={feed?.diagnostic} complete={feed?.state === 'complete'} />}
  </>
}
