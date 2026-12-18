import { useEffect, useState } from 'react'
import { ArrowLeft, ChartNoAxesColumn, FlaskConical } from 'lucide-react'
import ResourceStrip from '../ResourceStrip.jsx'
import { localRead, duration } from '../unifiedView.js'
import { suiteLabel } from '../transfer.js'
import { WorkspaceNav } from './BenchNavigation.jsx'
import RunBoard from './RunBoard.jsx'
import { ReceiptCosts, Workline } from './RunOverview.jsx'
import { RunQuestions, RunRanking } from './RunResults.jsx'
import { scheduleSummary } from './runReport.js'
import { runMatrix, runStandings } from './runResults.js'
import { arm, runStatus } from './benchWorkspace.js'
import { armNames } from './variants.js'
import { summarize } from './budgetResults.js'

function usePilot(historical) {
  const [record, set] = useState()
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const controller = new AbortController()
    let timer, pending = false
    async function read() {
      if (pending || controller.signal.aborted) return
      clearTimeout(timer)
      if (document.hidden) return
      pending = true
      let delay = 5000
      try {
        const data = await localRead(historical ? 'bench/technical-pilot/v1' : 'bench/technical-pilot', controller.signal)
        if (controller.signal.aborted) return
        set(data)
        if (data?.feed.state === 'running') delay = 1500
        if (data?.feed.state === 'complete') delay = null
      } catch {
        if (!controller.signal.aborted) set({error:true})
      } finally {
        pending = false
        if (delay && !controller.signal.aborted) timer = setTimeout(read, delay)
      }
    }
    read()
    document.addEventListener('visibilitychange', read)
    return () => {
      controller.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', read)
    }
  }, [historical])
  return record
}

function Performance({ lang, plan, jobs, feed, scope }) {
  const { t, fmt } = lang
  return plan.lanes.filter(l => !scope || l.suite === scope).map(lane => {
    const list = jobs.filter(j => j.suite === lane.suite)
    const summary = scheduleSummary(list, feed)
    const {rows,shared} = runStandings(runMatrix({plan, jobs:list, feed}), false)
    const target = rows.find(r => r.group.variant === 'H16.3')?.generated
    const fixed = rows.find(r => r.group.variant === 'FixedClock')?.generated
    const gap = shared && target && fixed ? 100 * (fixed - target) / target : null
    return <section className="hmPanel" key={lane.suite}>
      <div className="hmLine">
        <h2><ChartNoAxesColumn />{suiteLabel(lane.suite,t)} · {summary.done}/{summary.total}</h2>
      </div>
      {!summary.done ? <p>{t('In attesa della prima valutazione.', 'Waiting for the first grade.')}</p> : <>
        <ReceiptCosts summary={summary} lang={lang} />
        {gap != null && <p><b>Fixed Clock / H16.3 · {gap > 0 ? '+' : ''}{fmt(gap,2)}%</b>
          {' · '}{shared}/{lane.ids.length} {t('domande comuni', 'matched questions')}
          {' · '}{t('Token generati', 'Emitted tokens')} {fmt(fixed)} / {fmt(target)}
          {' · '}{t('Tolleranza', 'Tolerance')} ±10%
        </p>}
        <p>{t('Totali su tutte le prove valutate. I tok/s usano il tempo attivo. Per confrontare le stesse domande usa Classifica.',
          'Totals cover all graded trials. Tokens per second use active time. Use Ranking for matched questions.')}</p>
        <div className="hmScroll rrRanking">
          <table aria-label={suiteLabel(lane.suite,t)}>
            <thead><tr>{[t('Versione','Version'), t('Valutate','Graded'), t('Ragionamento','Reasoning'),
              t('Generati','Generated'), 'tok/s', t('Attivo','Active'), t('Trascorso','Elapsed')].map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>{plan.variants.map(id => {
              const x = summarize(feed.rows.filter(r => r.suite === lane.suite && r.variant === id))
              return <tr key={id}><th scope="row">{arm(id,t)}</th>
                <td>{x.count}/{lane.ids.length}</td>
                <td>{x.count ? fmt(x.reasoning) : '—'}</td>
                <td>{x.count ? fmt(x.generated) : '—'}</td>
                <td>{x.active ? fmt(x.generated/x.active,1) : '—'}</td>
                <td>{duration(x.active)}</td><td>{duration(x.wall)}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
      </>}
    </section>
  })
}

function Monitor({ lang, record: {plan, jobs, feed} }) {
  const { t, fmt } = lang
  const [activePanel, visit] = useState('questions')
  const [pick, select] = useState(null)
  const [scope, filter] = useState(null)
  const live = feed.state === 'running'
  const list = scope ? jobs.filter(j => j.suite === scope) : jobs
  const selected = pick ?? list.find(j => j.index === feed.current?.index) ??
    list.findLast(j => j.index < feed.rows.length) ?? list[0]
  function go(suite) {
    filter(suite === 'live' ? null : suite)
    select(null)
  }
  function follow() {
    go('live')
    visit('questions')
  }
  const names = { ...armNames(t), Deadline:t('Riserva per la risposta','Answer reserve'), FixedClock:t('Chiusura a tempo fisso','Fixed closing time') }
  const props = {plan, jobs:list, feed, selected, lang, names, onPick:select, visit}
  const current = feed.current
  return <RunBoard lang={lang} kicker="QWEN4 · UD-IQ3_XXS / METAL 37"
    title={'MMLU-Redux 2.0 · ' + t('Pilot tecnico','Technical pilot') + ' v' + plan.pilotRevision}
    subtitle={'Fixed Clock ' + plan.clocks.join(' / ') + ' tok · ' + plan.lanes[0].ids.length + t(' domande · ', ' questions · ') + plan.lanes.length +
      t(' budget · ', ' budgets · ') + plan.variants.length + t(' versioni. Risultati diagnostici separati dalla conferma sulle 500 domande.',
        ' versions. Diagnostic results separate from the 500-question study.')}
    status={runStatus(feed.state,t)} live={live}
    count={feed.rows.length} total={jobs.length}
    caption={<><span>{t('Valutate','Graded')}</span><span>{new Date(feed.updated).toLocaleTimeString(t('it-IT','en-GB'))}</span></>}
    participants={<Workline {...props} jobs={jobs} focused scope={scope} go={go} onFollow={follow} status={feed.state} />}
    resources={live && <ResourceStrip lang={lang} pilot={{current, context:plan.context}} />}
    workspace={{activePanel, visit, status:feed.state, analysis:true, analysisLabel:'Performance'}}
    follow={live ? follow : null}
    questions={<RunQuestions {...props} tracePlan={plan} following={!pick && (!scope || scope === current?.suite) && live} onFollow={follow} />}
    ranking={<RunRanking {...props} />}
    analysis={<Performance {...props} jobs={jobs} scope={scope} />}
    plan={<section className="hmPanel">
      <div className="hmLine"><h2><FlaskConical />{t('Piano del pilot','Pilot plan')}</h2></div>
      <p>{t('Le versioni si alternano sulla stessa domanda e con lo stesso seme. Prima 1.024 token, poi 4.096. Le tracce si aggiornano ogni 128 token o alla fine della risposta. Tempi e velocità arrivano con la valutazione.',
        'Versions rotate on each question with the same seed. First 1,024 tokens, then 4,096. Traces update every 128 tokens or at the end of the answer. Timing and speed appear after grading.')}</p>
      <p>{t('La classifica locale non seleziona le candidate. Le chiavi di risposta restano riservate.',
        'The local ranking does not select candidates. Answer keys stay private.')}</p>
      <div className="hmPills">{plan.variants.map(id => <button type="button" key={id} onClick={() => {
        select(list.find(j => j.variant === id && j.id === selected.id && j.suite === selected.suite))
        visit('questions')
      }}><b>{arm(id,t)}</b>{names[id] && <span> · {names[id]}</span>}</button>)}</div>
    </section>} />
}

export default function TechnicalPilot({ lang, historical }) {
  const { t } = lang
  const record = usePilot(historical)
  return <div className="hmHome bxHome wsHome udCampaign wsFocused">
    <WorkspaceNav section="decisions" t={t} />
    <div className="hmMain">
      <div className="bxTop"><a className="hmBtn" href={'#home/decisions/confirmation/' + t('it','en')}>
        <ArrowLeft />{t('Conferma e controlli', 'Confirmation and checks')}
      </a>
        {record?.plan?.pilotRevision === 2 && <a className="hmBtn" href={'#home/decisions/pilot-v1/' + t('it','en')}>
          {t('Pilot precedente · 12 domande','Previous pilot · 12 questions')}
        </a>}
        {historical && <a className="hmBtn" href={'#home/decisions/pilot/' + t('it','en')}>
          {t('Pilot attuale','Current pilot')}
        </a>}
      </div>
      {!import.meta.env.DEV || record === null ? <p>{t('Il pilot richiede registrazioni locali sul Mac.',
        'Pilot results require local records on the Mac.')}</p> :
        record?.error ? <p role="alert">{t('Impossibile verificare il pilot. Riprovo tra 5 s.',
          'Cannot verify pilot records. Retrying in 5 s.')}</p> :
        record ? <Monitor key={record.plan.digest} lang={lang} record={record} /> :
          <p role="status">{t('Caricamento…','Loading…')}</p>}
    </div>
  </div>
}
