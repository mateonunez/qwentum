import { useRef, useState } from 'react'
import replay from '../../benchmark/ud-replay-v1.json' with { type: 'json' }
import { ArrowRight, ArrowUpRight, Check, FlaskConical, Layers, LockKeyhole, Search, X } from 'lucide-react'
import { futureLink } from '../../research/screen/futureProposals.js'
import { arm } from './benchWorkspace.js'
import { choices, priorWork, shortDecision, shortPlan } from './cohort.js'
import { matchesVersion, proposalFor, rosterChanges } from './rosterFilter.js'
import { addLink, currentGroup, newPicks, requiredParent, requiresAdapter, rosterBreakdown, stagePaths, stageReady } from './stagePlan.js'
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
    <b>{t('Risolti','Fixes')} {result.fixed} · {t('Recuperi','Recoveries')} {result.recovered}</b>
    {result.changes.map(({ id,before,after }) =>
      <div key={id}><code>{id}</code> {status[before]} → {status[after]}</div>)}
  </details>
}

function score(result) {
  return result ? result.ok + '/' + result.pairs : '—'
}

export function VersionFilters({t,searchBox,query,search,filter,setFilter,children}) {
  return <>
    <label className="crSearch">
      <Search aria-hidden="true" />
      <input type="search" ref={searchBox} aria-label={t('Cerca versioni','Search versions')}
        placeholder={t('Codice o nome','ID or name')}
        value={query} onChange={e => search(e.target.value)} />
    </label>
    <select aria-label={t('Filtra versioni','Filter versions')} value={filter} onChange={e => setFilter(e.target.value)}>
      <option value="all">{t('Tutte le versioni','All versions')}</option>
      <option value="picked">{t('Incluse','Selected')}</option>
      {children}
    </select>
  </>
}

export function VersionCells({id,heading,names,t,toggle,picked,disabled,manual}) {
  const proposal = proposalFor(id)
  const link = proposal ? futureLink(proposal.id,t('it','en')) : '#hypotheses/' + id + t('/it','/en')
  return <>
    <td><input type="checkbox" checked={picked} disabled={disabled}
      aria-label={t('Includi in ','Include in ') + heading + ' ' + id} onChange={e => toggle(id,e.target.checked)} /></td>
    <th scope="row"><a href={link}>{id} <ArrowUpRight /></a>
      {manual && <span className="crManual">{t('Manuale','Manual')}</span>}
      <small>{names[id]}{proposal && ' · ' + proposal.revision}</small></th>
  </>
}

export function Lineup({ roster, controls, names, t, searchBox }) {
  const { stage, plan, enabled, toggle } = roster
  const official = stage === 'official'
  return <div className="crLineup" role="group" aria-label={t('Versioni incluse','Selected versions')}>
    {plan.variants.map(id => {
      const fixed = id === 'Original' || controls.includes(id) || (!official && requiredParent(id,plan.variants,plan.version))
      const label = arm(id,t).replace(/^FixedClock-?/, 'Fixed Clock ').trim()
      const info = label + ' · ' + names[id]
      if (fixed || !enabled) {
        const detail = fixed && id !== 'Original' ? info + ' · ' + t('Controllo necessario','Required control') : info
        return <span key={id} title={detail} data-control={controls.includes(id)}>
          {fixed && <LockKeyhole aria-hidden="true" />} {label}
        </span>
      }
      const remove = t('Rimuovi ','Remove ') + info
      return <button key={id} type="button" aria-label={remove} title={remove} onClick={e => {
        toggle(id,false)
        if (e.detail === 0) searchBox.current?.focus()
      }}>
        {label} <X aria-hidden="true" />
      </button>
    })}
  </div>
}

function RosterNotice({ roster, missing, t }) {
  const { board, stage, conflict, state, edit, schedule, plan } = roster
  if (conflict || state === 'error') return <p role="alert">{t('La selezione è cambiata o il salvataggio non è riuscito. Annulla e riprova.',
    'The selection changed or could not be saved. Cancel and retry.')}</p>
  let message
  if (!board.valid) message = t('Servono le ricevute locali per modificare la selezione.', 'Local receipts are required to edit this roster.')
  else if (state === 'saved') message = t('Salvato sul Mac. Nessuna prova avviata.','Saved on this Mac. No trials launched.')
  else if (edit) {
    const { added, removed } = rosterChanges(stage,roster.initial,plan.variants,plan.version)
    return <p className="crNote crDelta" role="status">
      <b>{t('Bozza','Draft')} r{plan.revision}</b>
      {!!added.length && <span>{t('Aggiunte','Added')} <b>{added.join(', ')}</b></span>}
      {!!removed.length && <span>{t('Rimosse','Removed')} <b>{removed.join(', ')}</b></span>}
      {!added.length && !removed.length && <span>{t('Stesse versioni','Same versions')}</span>}
      {missing ? t('Seleziona almeno una variante.', 'Select at least one candidate.') :
        schedule ? t('La programmazione esistente resta invariata.', 'The existing schedule stays unchanged.') :
          stage === 'official' ? t('Il salvataggio propone le versioni per la revisione.', 'Saving nominates these versions for review.') :
          t('Salva per rivedere il piano. L’avvio è separato.', 'Save to review this plan. Launch is separate.')}
    </p>
  }
  else if (schedule) message = t('Le modifiche creano una bozza separata. Il giro programmato resta invariato.',
    'Edits create a separate draft. The scheduled round stays unchanged.')
  else if (roster.archived) message = t('Giro archiviato. Le misure a 31 strati restano separate dal Giorno zero.',
    'Archived round. The 31-layer measurements remain separate from Day Zero.')
  else if (plan.version === 12 && !stageReady(board,plan)) message =
    t('Prima completa Breve r','Complete Short r') + plan.requiresShort.revision +
    t(' a 37 strati. Esteso richiederà un avvio separato.', ' at 37 layers first. Long requires a separate launch.')
  else if (plan.version === 12) message = t('Confronto a 37 strati. I punteggi compaiono solo dopo la verifica di ogni giro completo.',
    '37-layer comparison. Scores appear once each complete round has been verified.')
  else if (stage === 'short') message = t('Seleziona le versioni per un nuovo giro. I punteggi riportano le prove precedenti.', 'Choose versions for a new round. Scores reflect prior trials.')
  else if (stage === 'official') message = t('Il pilot parte da Originale. Le candidature richiedono una verifica separata.', 'The pilot starts with Original. Nominations need a separate check.')
  return message ? <p className="crNote" role="status">{message}</p> : null
}

export function Selection({ roster, lang: { t, fmt } }) {
  const { board, stage, plan, candidates, edit, enabled, working, save, update, toggle, cancel, slot } = roster
  const [filter, setFilter] = useState('all')
  const [query, search] = useState('')
  const searchBox = useRef(null)
  function resetFilters() {
    search('')
    setFilter('all')
  }
  const selected = plan.variants
  const official = stage === 'official'
  const first = stage === 'short'
  const { qualified, manual, controls } = rosterBreakdown(plan)
  const next = first ? 'long' : 'official'
  const registeredLong = currentGroup(board, 'long').plan?.variants ?? board.variants
  const destination = first ? registeredLong :
    currentGroup(board,'official').plan?.variants ?? board.nomination?.candidates ?? []
  const added = newPicks(roster.picked, destination)
  const forwarded = !official && enabled && roster.picked.length > 0 &&
    (addLink(next, added, t('it','en')) ?? go(t,stagePaths[next] + '/plan'))
  const missing = !official && selected.length < 2
  const heading = official ? t('Ufficiali','Official') : first ? t('Breve','Short') : t('Esteso','Long')
  const names = cohortNames(t)
  const rows = board.byId.filter(r => {
    if (!matchesVersion(r.id,names[r.id],query,stage)) return false
    if (filter === 'all') return true
    if (filter === 'picked') return selected.includes(r.id)
    if (filter === 'manual') return manual.includes(r.id)
    if (official) return filter === 'passed' ? r.review : !r.review
    return filter === shortDecision(r.result)
  })
  // Keep the original display order during editing so a toggle never moves its own row.
  rows.sort((a,b) => Number(roster.initial.includes(b.id)) - Number(roster.initial.includes(a.id)))
  const showLong = official || board.dayZero && !roster.archived
  const { unknown, seconds } = priorWork(board, selected)
  const references = [board.reference.selection,board.reference.future,board.baseline]
  const consistent = references.every(r => r?.pairs === shortPlan.lanes[0].ids.length && r.ok === references[0]?.ok)
  const durationMinutes = Math.round(seconds / 60)
  return <section className="crPane crRoster">
    <div className="crHead">
      <h2><Layers />{official ? t('Versioni proposte','Nominated versions') : t('Versioni','Versions')}</h2>
      <div className="crTally" role="status">
        {board.valid && !first && selected.length > 1 && <>
          <span>{t('Riferimento','Reference')} <b>1</b></span>
          {!!qualified.length && <span>{t('Qualificate','Qualified')} <b>{qualified.length}</b></span>}
          {!!manual.length && <span>{t('Manuali','Manual')} <b>{manual.length}</b></span>}
          {!!controls.length && <span>{t('Controlli','Controls')} <b>{controls.length}</b></span>}
        </>}
        <span className="crCount">{board.valid
          ? selected.length + (selected.length === 1 ? t(' inclusa',' selected') : t(' incluse',' selected'))
          : board.loading ? t('Caricamento…','Loading…') : t('Anteprima','Preview')}</span>
      </div>
    </div>
    {board.valid && <Lineup {...{roster,controls,names,t,searchBox}} />}
    <details className="crRules">
      <summary>{t('Come leggere i risultati','How to read the results')}</summary>
      {board.valid && <div className="crReference">
        <b>{arm('Original',t)}</b>
        <span>{t('Riferimento fisso','Fixed reference')}</span>
        {(consistent || showLong) && <span>{t('Breve','Short')} <b>{score(board.baseline)}</b></span>}
        {!showLong && <span>{t('Esteso precedente','Prior Long')} <b>{score(board.reference.priorLong)}</b></span>}
        {controls.length > 0 && <span>{t('Controlli automatici','Automatic controls')} <b>{controls.join(', ')}</b></span>}
      </div>}
      {official ? <p>{t('Originale misura il budget. Per candidare una variante servono entrambi i gruppi, la revisione dei costi e una conferma. Puoi proporre eccezioni.',
        'Original measures the budget. Nominate variants after both panels, cost review and confirmation. You can propose exceptions.')}</p> :
      <p>{t('Per qualificarsi serve almeno una risposta corretta in più di Originale sullo stesso Breve, conservando tutte le sue corrette e senza nuove errate, invalide o ripetizioni lunghe. Puoi includere eccezioni.',
        'To qualify, a version must beat its matched Short reference by at least one correct answer, retain all correct answers and add no wrong, invalid or looping answers. You can include exceptions.')}</p>}
      {board.valid && !showLong && !consistent && <p>{t('Originale per gruppo','Original by group')} · {t('Breve precedente ','Prior Short ')}{score(board.reference.selection)} · Future {score(board.reference.future)} · {t('Nuovo Breve ','New Short ')}{score(board.baseline)}</p>}
      {!official && <p>{t('Apri un esito per vedere le domande cambiate. Risolti indica gli errori corretti. Recuperi conta le risposte incomplete o invalide diventate corrette.',
        'Expand a decision to see changed questions. Fixes correct a wrong answer. Recoveries resolve an unfinished or invalid answer.')}</p>}
      {board.valid && !official && seconds != null && <p>{t('Esteso precedente','Prior Long')} · {selected.length - unknown.length}/{selected.length} {t('versioni','versions')} · {
        Math.floor(durationMinutes / 60)} h {durationMinutes % 60} min{unknown.length ?
        ' · ' + t('Tempo da misurare per ','No timing yet for ') + unknown.join(', ') : ''}</p>}
    </details>
    <div className="crActions">
      <VersionFilters {...{t,searchBox,query,search,filter,setFilter}}>
        {!first && <option value="manual">{t('Scelte manuali','Manual picks')}</option>}
        {official ? <>
          <option value="passed">{t('Soglie raggiunte','Targets met')}</option>
          <option value="pending">{t('Da verificare','Needs review')}</option>
        </> : <>
          <option value="passed">{t('Breve superato','Passed Short')}</option>
          <option value="failed">{t('Sotto soglia','Below threshold')}</option>
          <option value="held">{t('Da rivedere','On hold')}</option>
          <option value="pending">{t('Da completare','Incomplete')}</option>
        </>}
      </VersionFilters>
      {board.valid && !roster.archived && (candidates.length > 0 || roster.picked.length > 0) &&
      <button className="hmBtn" disabled={!enabled || roster.picked.join() === candidates.join()}
        onClick={() => { resetFilters(); update(candidates) }}>
        {!candidates.length ? t('Azzera varianti','Clear variants') : t('Usa solo qualificate','Use qualified only')}
      </button>}
      {edit ? <div className="crSave">
        <button className="hmBtn" disabled={working} onClick={cancel}>{t('Annulla','Cancel')}</button>
        <button className="hmBtn bxPrimary" onClick={save} disabled={!enabled || missing}>
          <Check />{working ? t('Salvataggio…','Saving…') : slot ? t('Salva selezione','Save selection') : t('Salva nuovo giro','Save new round')}</button>
      </div> : board.valid && !slot && !roster.archived && <button className="hmBtn" disabled={!enabled} onClick={() => update(roster.picked,true)}>
        {t('Nuovo giro','New round')}</button>}
    </div>
    <RosterNotice {...{roster,missing,t}} />
    <div className="crScroll" tabIndex={0} role="region" aria-label={t('Confronto delle versioni','Version comparison')}>
      <table className="crTable"><thead><tr>
        <th>{t('Includi','Include')}</th><th>{t('Versione','Version')}</th><th>{t('Breve','Short')}</th>
        <th>{t('Token Breve','Short tokens')}</th>
        <th>{showLong ? t('Esteso','Long') : t('Esteso prec.','Prior Long')}</th><th>{official ? t('Revisione','Review') : t('Esito Breve','Short decision')}</th>
      </tr></thead><tbody>
      {rows.map(r => {
        const { id, result: s } = r
        const picked = selected.includes(id)
        const dependency = !official && requiredParent(id,selected,plan.version)
        return <tr key={id} data-picked={picked}>
          <VersionCells {...{id,heading,names,t,toggle,picked}} disabled={!enabled || dependency} manual={manual.includes(id)} />
          <td data-title={t('Breve','Short')}><b>{score(s)}</b>{r.shortRevision ? <small>r{r.shortRevision}</small> : s && !s.complete && <small>{t('Parziale','Partial')}</small>}</td>
          <td data-title={t('Token','Tokens')}>{s?.tokens != null ? fmt(s.tokens) : '—'}</td>
          <td data-title={showLong ? t('Esteso','Long') : t('Est. prec.','Prior Long')}>{score(showLong ? r.measured : r.history)}
            {official && (r.longRevision ? <small>r{r.longRevision}</small> : registeredLong.includes(id) && !r.measured && <small>{t('Nel piano','Planned')}</small>)}</td>
          <td data-pass={official ? !!r.review : !!s?.qualified}>{dependency && <small>{t('Controllo necessario','Required control')}</small>}
            {official && requiresAdapter(id) && <small>{t('Serve adattatore','Needs adapter')}</small>}
            {official ? <span>{r.review ? t('Soglie raggiunte','Targets met') : !r.measured?.complete
              ? t('Esteso da completare','Long incomplete') : t('Soglie non raggiunte','Below target')}</span> :
              <PairedDetail row={r} t={t} />}</td>
        </tr>
      })}
    </tbody></table>
    {!rows.length && <p role="status">{t('Nessuna versione con questo filtro.','No versions match this filter.')}
      {' '}<button type="button" className="hmBtn" onClick={() => { resetFilters(); searchBox.current?.focus() }}>{t('Mostra tutte','Show all')}</button></p>}</div>
    {forwarded && <div className="crBump">
      <small>{!added.length ? t('Le versioni selezionate sono già presenti nella fase successiva.', 'These versions are already in the next stage.') :
        <>{t('Da aggiungere','To add')} · <b>{added.join(', ')}</b><br />
          {edit ? t('La bozza successiva non salva le modifiche a questo giro.', 'Opening the next draft leaves this round unchanged.') :
            t('Le altre scelte restano invariate.', 'Existing picks are preserved.')}</>}</small>
      <a className="hmBtn" href={forwarded}>{!added.length
        ? first ? t('Vedi Esteso','View Long') : t('Vedi ufficiali','View official plan')
        : first ? t('Aggiungi a Esteso','Add to Long') : t('Proponi per gli ufficiali','Nominate for official benchmarks')} <ArrowRight /></a>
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
  const short = plan.lanes[0].suite === 'gpqa-short'
  return <>
    <section className="crPane"><div className="crHead"><h2>{t('Passaggio di fase','Stage review')}</h2>
      <a href={go(t,short ? 'ud-round-long/plan' : 'decisions/confirmation')}>
        {short ? t('Selezione Esteso','Long selection') : t('Conferma indipendente','Independent confirmation')} <ArrowRight />
      </a></div>
      <p>{short
        ? t('A fine Breve rivedi le qualificate e le eccezioni manuali nel piano di Esteso.',
          'Once Short is complete, review qualified versions and manual picks in the Long plan.')
        : t('Le domande GPQA sono già note. Per confermare un risultato servono domande nuove e una replica. Scegli le candidate nel piano di conferma.',
          'These GPQA questions have been seen before. Confirmation requires fresh questions and replication. Choose candidates in the confirmation plan.')}</p>
    </section>
    {plan === shortPlan && <ProbeSummary lang={lang} report={feed?.diagnostic} complete={feed?.state === 'complete'} />}
  </>
}
