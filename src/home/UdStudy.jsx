import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronDown, FlaskConical, ListChecks } from 'lucide-react'
import { localRead } from '../unifiedView.js'
import { transferNames } from '../transfer.js'
import replay from '../../benchmark/ud-replay-v1.json' with { type: 'json' }
import plan from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import { pairedProgress } from './udDecisions.js'
import './udStudy.css'

function awaiting(id, t) {
  if (['H8', '347°', 'H23', 'H24-A', 'H24-B', 'H24-C'].includes(id))
    return t('Modifica di strato da ricostruire', 'Requires a native layer edit')
  if (id.startsWith('H33') || id === 'H36')
    return t('Verificatore da adattare', 'Requires a new verifier')
  if (id.startsWith('H34')) return t('Richiede nuove rotazioni', 'Needs rotated prompts')
  return t('Calibrazione da verificare', 'Check calibration')
}

function Development({ lang: { t, fmt } }) {
  const [data, set] = useState(null)
  const [error, fail] = useState(false)
  const [query, search] = useState('')
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const request = new AbortController()
    let timer
    async function read() {
      try {
        const { summary } = await localRead('bench/ud-development', request.signal)
        if (!request.signal.aborted) {
          set(summary)
          fail(false)
        }
        if (summary) return
      } catch {
        if (!request.signal.aborted) fail(true)
      }
      if (!request.signal.aborted) timer = setTimeout(read, 15000)
    }
    read()
    return () => { request.abort(); clearTimeout(timer) }
  }, [])
  const found = replay.roster.filter((id) => id.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="udDev">
      <p>{t(
        'Sei domande di sviluppo separate. Il replay misura su quanti prefissi il modello può campionare la chiusura del ragionamento. Una chiusura più probabile può anche essere prematura.',
        'Six separate development questions. Replay counts prefixes on which the model can sample a reasoning stop. A more likely stop can also be premature.',
      )}</p>
      <div className="udFilters">
        <b>{data ? data.rows.length + '/' + replay.roster.length + t(' simulate', ' replays') :
          error ? t('Dati locali non disponibili', 'Local data unavailable') :
            t('In attesa di dati verificati', 'Waiting for verified data')}</b>
        <input type="search" aria-label={t('Filtra per codice', 'Filter by code')} value={query} onChange={(e) => search(e.target.value)}
          placeholder={t('Filtra · H16, H31…', 'Filter · H16, H31…')} />
      </div>
      {data && <p>{fmt(data.positions)} {t('posizioni', 'positions')} · {fmt(data.probes)} {t('chiusure forzate', 'forced stops')} · {
        t('Entrate e uscite rispetto a Originale. P <80 stima la probabilità di chiusura anticipata sugli stessi prefissi.',
          'Entries and exits vs Original. P <80 estimates early stopping probability along the same prefixes.')}</p>}
      <div className="udScroll">
        <table>
          <thead><tr>
            <th>ID</th><th>{t('Metodo', 'Method')}</th><th>{t('Prefissi', 'Prefixes')}</th>
            <th>{t('Entrate', 'Entries')}</th><th>{t('Uscite', 'Exits')}</th><th>{'P <80'}</th>
          </tr></thead>
          <tbody>{found.map((id) => {
            const row = data?.rows.find((r) => r.id === id)
            return (
              <tr key={id}>
                <th scope="row">{id === 'Original' ? t('Originale','Original') :
                  <a href={'#hypotheses/' + encodeURIComponent(id) + t('/it','/en')}>{id}<ArrowUpRight /></a>}</th>
                {row ? <>
                  <td>{row.same ? '= ' + row.same : row.kind === 'route' ? t('Selettore','Selector') : 'Q6_K'}</td>
                  <td>{fmt(row.support)}</td><td>{fmt(row.entered)}</td><td>{fmt(row.removed)}</td>
                  <td>{row.earlyPpm > 0 && row.earlyPpm < 1000 ? t('<0,1', '<0.1') : fmt(row.earlyPpm / 10000, 1)}%</td>
                </> : <td colSpan={5}>{data ? awaiting(id, t) : t('In attesa','Pending')}</td>}
              </tr>
            )
          })}</tbody>
        </table>
        {!found.length && <p>{t('Nessuna corrispondenza', 'No matching IDs')}</p>}
      </div>
      {data && <p>H33 · {t('Copertura a 512 token', 'Coverage at 512 tokens')} · Top 1 {data.recall.top1}/6 · Top 2 {data.recall.top2}/6 · {
        t('Memoria', 'Memory')} {data.recall.recalled}/6. {t('Nessuna risposta verificata dal selettore.', 'No answers verified by this selector.')}</p>}
    </div>
  )
}

function ReviewDetails({ original, lang: { t } }) {
  const [state, set] = useState(null)
  useEffect(() => {
    const req = new AbortController()
    localRead('bench/ud-development', req.signal).then(({ summary }) => {
      if (!req.signal.aborted) set(summary?.diagnostics || false)
    }).catch(() => { if (!req.signal.aborted) set(false) })
    return () => req.abort()
  }, [])
  if (!state) return <p>{state === null ? t('Lettura…', 'Loading…') :
    t('Nessuna analisi verificata disponibile.', 'No verified analysis available.')}</p>
  const answers = state.answers.filter((r) => !original || r.arm === 'Original')
  return (
    <>
      <p>{t(
        'Fotografia separata delle risposte invalide. Leggiamo solo una lettera isolata sulla prima riga dopo una chiusura e una fine naturale. Le spiegazioni extra restano invalide.',
        'Separate snapshot of invalid answers. We read only an isolated letter on the first line after one close and a natural stop. Additional explanations still fail strict grading.',
      )}</p>
      <div className="udScroll udPairs" role="region" aria-label={t('Scelta e formato', 'Choice and format')} tabIndex={0}>
        <table>
          <thead><tr>
            <th>GPQA</th><th>{t('Esaminate', 'Reviewed')}</th><th>{t('Invalide', 'Invalid')}</th>
            <th>{t('Lettera corretta', 'Correct letter')}</th><th>{t('Lettera errata', 'Wrong letter')}</th>
            <th>{t('Ambigue', 'Unclear')}</th><th>{t('Discordanti', 'Conflicting')}</th>
          </tr></thead>
          <tbody>{answers.map((r) =>
            <tr key={r.arm + r.suite}>
              <th scope="row">{r.arm === 'Original' ? t('Originale','Original') : r.arm} · {
                r.suite === 'gpqa-short' ? t('Breve','Short') : t('Esteso','Long')}</th>
              <td>{r.graded}</td><td>{r.invalid}</td>
              {[r.correct,r.wrong,r.unknown,r.conflicting].map((n,i) => <td key={i}>{r.invalid ? n : '—'}</td>)}
            </tr>)}</tbody>
        </table>
      </div>
      {!original && <>
        <p>{t('Sviluppo separato', 'Separate development set')} · {state.eligible}/{state.positions} {
          t('chiusure forzate valide. Quante volte proporremmo una risposta alternativa? Il verificatore non è stato eseguito.',
            'valid forced stops. How often would we propose an alternative? The verifier has not run.')}</p>
        <div className="udScroll udPairs" tabIndex={0} role="region" aria-label={t('Alternative', 'Alternatives')}>
          <table>
            <thead><tr>
              <th>{t('Selettore', 'Selector')}</th><th>{t('Proposte', 'Proposals')}</th>
              <th>{t('Alternative corrette a errori', 'Correct alternatives to wrong answers')}</th>
              <th>{t('Corrette messe in discussione', 'Correct answers challenged')}</th>
            </tr></thead>
            <tbody>{state.rivals.map((r) =>
              <tr key={r.arm}><th scope="row">{r.arm}</th><td>{r.proposed}</td>
                <td>{r.reachableWrong}</td><td>{r.exposedCorrect}</td></tr>)}</tbody>
          </table>
        </div>
      </>}
    </>
  )
}

export function ChoiceReview({ original = false, lang }) {
  const { t } = lang
  const [expanded, toggle] = useState(false)
  if (!import.meta.env.DEV) return null
  return (
    <details onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary><ListChecks />{t('Scelta e formato', 'Choice and format')}
        <small>{t('Punteggi invariati', 'Grades unchanged')}</small><ChevronDown /></summary>
      {expanded && <ReviewDetails original={original} lang={lang} />}
    </details>
  )
}

function PairedPreview({ feed, target, lang: { t, fmt } }) {
  const values = pairedProgress(feed, target)
  if (!values.some((v) => v.matched)) return null
  const delta = (saving) => saving == null ? '—' :
    (saving < 0 ? '+' : saving > 0 ? '−' : '') + fmt(Math.abs(saving * 100), 1) + '%'
  const state = {
    pending: t('Incompleto', 'Incomplete'),
    hold: t('Fuori soglia', 'Below target'),
    review: t('Da verificare', 'Review'),
  }
  return (
    <>
      <p>{t(
        'Rispetto a Originale sulle stesse domande. I recuperi vengono da risposte invalide o incomplete. Una riduzione dei costi ha segno negativo.',
        'Compared with Original on the same questions. Recoveries come from invalid or unfinished answers. Negative cost changes are savings.',
      )}</p>
      <div className="udScroll udPairs" role="region" aria-label={t('Confronto a coppie', 'Paired comparison')} tabIndex={0}>
        <table>
          <thead><tr>
            <th>GPQA</th><th>{t('Coppie', 'Pairs')}</th><th>{t('Controllo', 'Check')}</th>
            <th>{t('Errori corretti', 'Errors fixed')}</th><th>{t('Recuperi', 'Recoveries')}</th>
            <th>{t('Perse', 'Lost')}</th><th>{t('Nuove errate', 'New wrong')}</th>
            <th>{t('Nuove invalide', 'New invalid')}</th><th>{t('Cicli lunghi', 'Long loops')}</th>
            <th>Δ {t('ragionamento', 'reasoning')}</th><th>Δ {t('token', 'tokens')}</th><th>Δ {t('tempo attivo', 'active time')}</th>
          </tr></thead>
          <tbody>{values.map((v) => (
            <tr key={v.suite + v.arm}>
              <th scope="row">{v.arm} · {v.suite === 'gpqa-short' ? t('Breve','Short') : t('Esteso','Long')}</th>
              <td>{v.matched}/{v.expected}</td>
              <td data-decision={v.decision}>{state[v.decision]}</td>
              <td>{v.corrected ?? '—'}</td><td>{v.recovered ?? '—'}</td>
              {[v.lost, v.newWrong, v.newInvalid, v.longLoops].map((n, i) =>
                <td key={i} data-alert={n > 0}>{n ?? '—'}</td>)}
              <td>{delta(v.reasoningSavings)}</td><td>{delta(v.tokenSavings)}</td><td>{delta(v.activeSavings)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}

export default function UdStudy({ lang, feed, planVersion }) {
  const { t, fmt } = lang
  const [visible, show] = useState(false)
  const expected = (planVersion.variants.length - 1) * planVersion.lanes.reduce((sum, lane) => sum + lane.ids.length, 0)
  const fresh = feed?.rows?.filter((row) => row.variant !== 'Original').length ?? 0
  return (
    <div className="udStudy">
      <details onToggle={(e) => show(e.currentTarget.open)}>
        <summary><FlaskConical />{t('Screening di sviluppo', 'Development screening')} · {replay.roster.length}
          <small>{t('Fuori classifica', 'Unranked')}</small><ChevronDown /></summary>
        {visible && <Development lang={lang} />}
      </details>
      <ChoiceReview lang={lang} />
      <details>
        <summary><ListChecks />{t('Prossime prove', 'Next trials')} · {t('Matematica e coding', 'Math and coding')}
          <small>{t('Criteri di selezione', 'Selection criteria')}</small><ChevronDown /></summary>
        <p>{t('Prima Originale. Le altre versioni richiedono entrambi i gruppi GPQA completi.', 'Original first. Each candidate needs both GPQA panels complete.')}
          {' '}{fresh}/{expected} {t('prove delle varianti valutate.', 'variant trials graded.')}</p>
        <PairedPreview feed={feed} target={planVersion.digest} lang={lang} />
        <div className="udScroll">
          <table><thead><tr><th>Benchmark</th><th>{t('Prova', 'Task')}</th><th>{t('Token per prova', 'Tokens per task')}</th></tr></thead>
            <tbody>{plan.pilotLanes.map(({ suite, ids, caps }) =>
              <tr key={suite}><th scope="row">{transferNames[suite]}</th><td>{ids[0]}</td><td>{fmt(caps[0])}</td></tr>)}</tbody>
          </table>
        </div>
        <p>{t(
          'Su ciascun gruppo richiediamo zero corrette perse, nessuna nuova risposta errata o invalida e nessun ciclo lungo. Obiettivo −15% di token totali e di ragionamento, −10% di tempo attivo. Controlli di memoria e isolamento prima dell’avvio.',
          'Each panel must retain all correct answers with no new wrong or invalid responses and no long loops. Target 15% fewer total and reasoning tokens and 10% less active time. Memory and isolation checks precede launch.',
        )}</p>
      </details>
    </div>
  )
}
