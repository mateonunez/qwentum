import { ArrowRight, ChevronDown, Gauge } from 'lucide-react'
import pilot from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import { useRun } from './useRun.js'
import { suiteLabel } from '../transfer.js'
import { shortCap } from './benchWorkspace.js'
import { readTrace } from './benchTrace.js'
import useLocal from './useLocal.js'
import { budgetReadings, projectBudget, turnSummary } from './officialBudget.js'
import './officialBudget.css'

function hours(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const minutes = Math.round(seconds / 60)
  return Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' min'
}

function Reading({ reading, next, feed, plan, lang: { t, fmt }, inspect }) {
  const { job, grade, rate, deadline, state } = reading
  const trace = useLocal(grade?.turns && plan.capture ?
    'bench/' + plan.digest + '/turns/' + job.index : null, grade?.tag)
  const { items } = readTrace({ plan, feed, row: grade, trace })
  const turns = turnSummary(items, plan.turnCap)
  const outcome = {
    solved: t('Corretta','Solved'), failed: t('Errata','Wrong'), invalid: t('Formato','Invalid'),
    held: t('In pausa','On hold'), partial: t('Credito parziale','Partial credit'),
    running: t('In corso','In progress'), unverified: t('Da verificare','Needs review'),
  }[state]
  const end = {
    limit: t('Budget esaurito','Token cap reached'), timeout: t('Tempo scaduto','Timed out'),
    turns: t('Limite dei turni','Turn limit'), prefill: t('Limite di input','Input cap'),
  }[grade?.end]
  return <div className="obReading">
    <div className="obMeta">
      <b>{suiteLabel(job.suite,t)}</b>
      <span>{shortCap(job.cap)} · {end ?? outcome ?? t('Nessuna misura','No measurement')}</span>
      <span>{t('Tempo limite','Time limit')} {hours(deadline)}{rate && ' · ' + fmt(rate,2) + ' tok/s'}</span>
      {rate && deadline * rate < 262144 && <span className="obCeiling">
        ≈ {fmt(Math.floor(deadline * rate / 1024))}K {t('entro il limite a questo ritmo','within the limit at this rate')}
      </span>}
    </div>
    {[65536, 131072, 262144].map(cap => {
      const p = projectBudget(reading, cap, next)
      const label = {
        observed: t('Misurato', 'Measured'), estimate: t('Stima','Estimate'),
        over: t('Oltre il tempo','Over time limit'), unknown: t('Non misurato','Unmeasured'),
      }[p.state]
      return <div key={cap} className="obLevel" data-kind={p.state}>
        <span>{shortCap(cap)}</span>
        <b>{hours(p.seconds)}</b>
        <span>{label}</span>
        {p.state === 'observed' && p.generated < cap && <small>{fmt(p.generated)} tok</small>}
        <small>{p.state === 'observed' ? t('Punteggio ', 'Score ') + fmt(100 * p.score, 1) + '%' : '≥ ' + fmt(p.required,1) + ' tok/s'}</small>
      </div>
    })}
    {grade && <div className="obBreakdown">
      <span>{t('Ragionamento','Reasoning')} {fmt(grade.reasoning)} / {fmt(grade.generated)} tok</span>
      {turns && <>
        <span>{t('Turni al limite','Capped turns')} {turns.capped}/{turns.turns}</span>
        <span>{t('Azioni','Tool calls')} {turns.actions}</span>
        {turns.omitted != null && <span>{t('Turni con storico ridotto','Turns with shortened history')} {turns.omitted}</span>}
      </>}
      <button onClick={() => inspect(job)}>{t('Esamina turni', 'Inspect turns')} <ArrowRight /></button>
    </div>}
  </div>
}

export default function OfficialBudget({ plan, feed, onPick, visit, scope, lang }) {
  const { t, fmt } = lang
  const rows = budgetReadings(plan, feed, scope)
  const followup = useRun((!scope || scope === 'terminal') && plan.digest === pilot.source ? pilot : null)
  const [next] = budgetReadings(pilot, followup.feed)
  const inspect = job => { onPick(job); visit('reasoning') }
  return <section className="hmPanel obBudget">
    <div className="hmLine">
      <h2><Gauge />{t('Budget di Originale', 'Original budget')}</h2>
      {(!scope || scope === 'terminal') && <a className="hmBtn" href={'#home/ud-tasks-128' + t('/it','/en')}>
        {t('Piano Coq · 128K', 'Coq plan · 128K')} <ArrowRight />
      </a>}
    </div>
    <p>{t('Tempo per consumare il budget a ritmo costante, inclusi strumenti e verifica. Il modello potrebbe concludere prima.',
      'Time to use the full budget at a constant rate, including tools and grading. The model may finish earlier.')}</p>
    {rows.map(reading => <Reading key={reading.job.index} {...{ reading, next, feed, plan, lang, inspect }} />)}
    {(followup.error || followup.feed?.state === 'stale') && <p role="alert">
      {t('Misura Coq a 128K non disponibile. Restano visibili le stime.', '128K Coq result unavailable. Estimates remain visible.')}
    </p>}
    <details className="wsSchedule">
      <summary>{t('Come scegliamo il budget', 'How we choose the budget')} <ChevronDown /></summary>
      <p>{t('Usiamo solo prove di Originale valutate che hanno consumato tutto il budget. Il tempo stimato è il budget diviso per la velocità complessiva. La velocità minima serve a consumare tutti i token entro il limite.',
        'Only graded Original trials that used their full allowance inform estimates. We divide the cap by end-to-end throughput. The minimum rate is what it takes to exhaust that cap within the time limit.')}</p>
      <p>{t('Per turno', 'Per turn')} · {fmt(plan.context)} {t('in ingresso','input')} · {fmt(plan.turnCap)} {t('in uscita','output')}.{' '}
        {t('Alzare il totale lascia questi due limiti invariati. Ogni prova riparte da zero e il prompt mostra il budget residuo.',
          'A larger total leaves these two limits unchanged. Each trial starts fresh and its prompt shows the remaining budget.')}</p>
      <p>{t('Prima cerchiamo il budget più basso con consegna e verifica positiva. A 128K controlliamo anche omissioni, azioni e cicli. Valutiamo 256K solo con progressi osservabili e tempo sufficiente. Confermiamo su altri compiti prima di scegliere le varianti.',
        'Look for the lowest cap with a verified successful submission. At 128K inspect dropped history, actions and loops. Consider 256K only with observable progress and enough time. Confirm on other tasks before choosing variants.')}</p>
    </details>
  </section>
}
