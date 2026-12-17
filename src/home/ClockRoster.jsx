import { useRef, useState } from 'react'
import { Check, Layers } from 'lucide-react'
import results from '../../docs/results/2026-12-17.json' with { type: 'json' }
import { candidates, family } from '../../research/screen/clockFamily.js'
import { cohortNames, Lineup, VersionCells, VersionFilters } from './Cohort.jsx'
import { matchesVersion } from './rosterFilter.js'
import { choices } from './cohort.js'

function prior(id, lane) {
  const score = results.gpqa.panels[lane].variants[id]?.strict
  return score ? score.correct + '/' + Object.values(score).reduce((a,b) => a+b, 0) : '—'
}

export default function ClockRoster({ lang: { t, fmt }, plan, clock, initial, draft, change, refresh }) {
  const [query, search] = useState('')
  const [filter, setFilter] = useState('all')
  const [state, setState] = useState('')
  const searchBox = useRef(null)
  const conflict = draft && (draft.expected !== clock?.seal || (clock && clock.state !== 'prepared'))
  const working = state === 'saving'
  const canSave = import.meta.env.DEV && clock?.seal && clock.state === 'prepared'
  const enabled = !working && !conflict && (!clock || canSave)
  const names = { ...cohortNames(t), Deadline:t('Riserva per la risposta','Answer reserve') }
  for (const id of plan.controls) if (!names[id]) names[id] = t('Soglia fissa','Fixed threshold')
  const goals = { speed:t('Velocità','Speed'), quality:t('Qualità','Quality') }
  const picked = plan.picked
  const visible = [...new Set([...initial, ...candidates, ...choices])].filter(id => matchesVersion(id,names[id],query,'confirmation') &&
    (filter === 'all' || (filter === 'picked' ? picked.includes(id) : family.members[id]?.goal === filter)))
  function update(ids) {
    setState('')
    change(ids && ids.join() !== initial.join() ? { expected: clock?.seal, ids } : null)
  }
  function toggle(id, include) {
    update(candidates.filter(k => k === id ? include : picked.includes(k)))
  }
  async function save() {
    setState('saving')
    try {
      const response = await fetch('/__ultima/bench/confirmation', {
        method:'POST', headers:{ 'Content-Type':'application/json', 'X-Qwentum':'dashboard' },
        body: JSON.stringify({expected:draft.expected,picked}),
      })
      if (!response.ok) throw Error()
      const receipt = await response.json()
      if (receipt.state !== 'prepared' || receipt.revision !== clock.revision + 1 ||
          receipt.picked.join() !== picked.join() || receipt.total !== plan.trials) throw Error()
      change(null)
      setState('saved')
    } catch {
      setState('failed')
    }
    refresh()
  }
  const heading = t('Conferma','Confirmation')
  const roster = {stage:'confirmation',plan,enabled,toggle}
  const timing = id => Object.values(family.members[id].timing).map(r => fmt(r.fixed)).join(' / ')
  return <section className="crPane crRoster cvRoster">
    <div className="crHead">
      <h3><Layers /> {t('Versioni','Versions')} {clock?.revision && <small>r{clock.revision}</small>}</h3>
      <div className="crTally" role="status">
        <span>{t('Candidate','Candidates')} <b>{picked.length}</b></span>
        <span>{t('Controlli','Controls')} <b>{plan.controls.length}</b></span>
        <span className="crCount">{plan.variants.length} {t('incluse','selected')}</span>
      </div>
    </div>
    <Lineup {...{roster, controls:plan.controls,names,t,searchBox}} />
    <div className="crReference">
      <b>{t('Originale','Original')} · GPQA</b>
      <span>{t('Breve','Short')} <b>{prior('Original','short')}</b></span>
      <span>{t('Esteso','Long')} <b>{prior('Original','long')}</b></span>
      <span>{t('Risultati precedenti · 37 strati','Previous results · 37 layers')}</span>
    </div>
    <div className="crActions">
      <VersionFilters {...{t,searchBox,query,search,filter,setFilter}}>
        {Object.entries(goals).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
      </VersionFilters>
      {enabled && <button className="hmBtn" disabled={picked.join() === family.defaults.join()}
        onClick={() => update(family.defaults)}>{t('Usa le suggerite','Use suggested')}</button>}
      {draft && <div className="crSave">
        <button className="hmBtn" disabled={working} onClick={() => update(null)}>{t('Annulla','Cancel')}</button>
        {canSave && <button className="hmBtn bxPrimary" disabled={!enabled || !picked.length} onClick={save}>
          <Check />{working ? t('Salvataggio…','Saving…') : t('Salva nuovo giro','Save new round')}</button>}
      </div>}
    </div>
    {conflict || state === 'failed' ? <p role="alert">{t('Impossibile confermare il salvataggio. Annulla e verifica la revisione sul Mac.',
      'Save could not be confirmed. Cancel and check the revision on the Mac.')}</p> :
      <p className="crNote" role="status">{!picked.length ? t('Seleziona almeno una candidata.','Select at least one candidate.') :
        draft ? canSave ? t('Bozza · Salva una nuova revisione senza avviare il modello.','Draft · Save a new revision without starting the model.')
          : t('Simulazione locale. Per salvare serve il piano preparato sul Mac.','Preview only. Saving requires a prepared plan on the Mac.') :
        state === 'saved' ? t('Giro salvato. Nessuna prova avviata.','Round saved. No trials launched.') :
        clock && !enabled ? t('Selezione bloccata.','Selection locked.') :
        clock ? t('Confronto con Originale e il controllo indicato. Puoi cambiare le candidate fino al primo avvio.',
          'Compared with Original and the indicated control. You can change candidates until the first start.') :
        t('Anteprima modificabile. Per salvare serve il piano preparato sul Mac.',
          'Editable preview. Saving requires a prepared plan on the Mac.')}</p>}
    <div className="crScroll" tabIndex={0} role="region" aria-label={t('Confronto delle versioni','Version comparison')}>
      <table className="crTable"><thead><tr>
        <th>{t('Includi','Include')}</th><th>{t('Versione','Version')}</th><th>{t('Obiettivo','Goal')}</th>
        <th>GPQA {t('Breve','Short')}</th><th>GPQA {t('Esteso','Long')}</th><th>{t('Controllo','Control')}</th>
      </tr></thead><tbody>
        {visible.map(id => {
          const item = family.members[id]
          const selected = picked.includes(id)
          return <tr key={id} data-picked={selected}>
            <VersionCells {...{id,heading,names,t,toggle}} disabled={!enabled || !item} picked={selected} />
            <td data-title={t('Obiettivo','Goal')}>{goals[item?.goal] ?? '—'}</td>
            <td data-title={'GPQA '+t('Breve','Short')}>{prior(id,'short')}</td>
            <td data-title={'GPQA '+t('Esteso','Long')}>{prior(id,'long')}</td>
            <td data-title={t('Controllo','Control')}>{item ? <>
              {item.goal === 'speed' ? 'Fixed Clock' : item.control}
              {item.goal === 'speed' && <small>{timing(id)} tok</small>}
              {plan.controls.includes(id) && <small>{t('Resta come controllo','Retained as control')}</small>}
            </> : <small>{t('Serve un decodificatore dedicato','Requires a dedicated decoder')}</small>}</td>
          </tr>
        })}
      </tbody></table>
      {!visible.length && <p role="status">{t('Nessuna versione.','No versions.')} <button className="hmBtn"
        onClick={() => { search(''); setFilter('all'); searchBox.current?.focus() }}>{t('Mostra tutte','Show all')}</button></p>}
    </div>
    {!!clock?.history?.length && <details className="crRules">
      <summary>{t('Revisioni del piano','Plan revisions')} · {clock.history.length}</summary>
      {clock.history.map(r => <p key={r.revision}><b>r{r.revision}</b> · {r.picked.join(' · ')}</p>)}
      <small>{t('Solo l’ultima revisione può partire, dopo il controllo indipendente e il via.',
        'Only the latest revision can run, after independent review and approval.')}</small>
    </details>}
  </section>
}
