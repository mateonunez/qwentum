import { useState } from 'react'
import { ArrowUpRight, GitFork, Pause } from 'lucide-react'
import { jobs as planJobs } from './contracts.js'
import { futureLink } from '../../research/screen/futureProposals.js'
import { arm, runStatus, suiteKind } from './benchWorkspace.js'
import { divergencePairs } from './divergence.js'
import { Review, Tests } from './BenchEditor.jsx'
import { RunQuestions } from './RunResults.jsx'
import { SummaryDownload } from './RunOverview.jsx'

function Comparison({ lang: { t, fmt }, pairs }) {
  if (!pairs) return null
  const metric = (n, d = 0) => Number.isFinite(n) ? fmt(n, d) : '—'
  return <>
    <div className="udScroll udPairs" role="region" tabIndex={0} aria-label={t('Domande in comune','Matched questions')}>
      <table>
        <thead><tr>
          <th>{t('Versione','Version')}</th><th>{t('Corrette','Correct')}</th>
          <th>{t('Errate','Wrong')}</th><th>{t('Non valide','Invalid')}</th>
          <th>{t('Incomplete','Unfinished')}</th><th>{t('Ragionamento','Reasoning')}</th>
          <th>{t('Token totali','Total tokens')}</th><th>{t('Attivo','Active')}</th>
          <th>{t('Totale','Elapsed')}</th>
        </tr></thead>
        <tbody>{[['Original',pairs.original],['P119',pairs.candidate]].map(([id,r]) =>
          <tr key={id}><th scope="row">{arm(id,t)}</th>
            <td>{r.solved}/{r.count}</td><td>{r.failed}</td><td>{r.invalid}</td><td>{r.limit}</td>
            <td>{metric(r.reasoning)}</td><td>{metric(r.generated)}</td>
            <td>{metric(r.active,1)} s</td><td>{metric(r.wall,1)} s</td>
          </tr>)}</tbody>
      </table>
    </div>
    <p>{t('Errori corretti','Wrong → correct')} <b>{pairs.fixed}</b>
      {' · '}{t('Non valide recuperate','Invalid → correct')} <b>{pairs.recoveredInvalid}</b>
      {' · '}{t('Incomplete recuperate','Unfinished → correct')} <b>{pairs.recoveredLimit}</b>
      {' · '}{t('Corrette perse','Correct answers lost')} <b>{pairs.lost}</b>
    </p>
    <p>{t('Solo domande in comune. Le due serie girano in momenti diversi. Il tempo include il costo della scelta.',
      'Matched grades only. The series run at different times. Timing includes the routing decision.')}</p>
  </>
}

export default function Divergence({ lang, plan, record, parent, queued, integrated = false }) {
  const { t, fmt } = lang
  const { feed, loaded, error, request, refresh } = record
  const [pin, pick] = useState(null)
  const [dialog, open] = useState(null)
  const jobs = planJobs(plan)
  const suite = plan.lanes[0].suite
  const selected = jobs[pin ?? feed?.current?.index ?? feed?.rows.at(-1)?.index ?? 0]
  const names = { Original: t('Riferimento','Baseline'), 'H16.3': t('Equilibrio temporale','Early/late balance'),
    P119: t('Prima divergenza','First divergence') }
  const shared = { lang, jobs, selected, plan, feed, names }
  const state = error ? 'unavailable' : feed?.state ?? (queued ? 'pending' : 'planned')
  const active = ['running','preparing','power'].includes(state)
  const preview = !import.meta.env.DEV
  const missingResults = preview ? t('Anteprima · senza dati locali','Preview · no local results')
    : error ? runStatus('unavailable',t) : !loaded ? t('Caricamento…','Loading…')
    : !queued && !feed ? t('Pianificato','Planned') : null
  const decision = !integrated && feed?.rows.find(r => r.index === selected.index)
  const close = () => open(null)
  return <div className="ufSupplement">
    <section className="udStudy hmPanel ufPairs" aria-labelledby={'p119-' + suite}>
      <div className="ufIntro">
        <h2 id={'p119-' + suite}><GitFork />P119 · {names.P119} · {suiteKind(suite, t)}</h2>
        <a href={futureLink('P119', t('it','en'))}>{t('Metodo e replay','Method and replay')} <ArrowUpRight /></a>
        <button className="hmBtn" onClick={() => open('tests')}>{t('Vedi i test','View tests')}</button>
        {active && <button className="hmBtn" disabled={!!request} onClick={() => open('pause')}>
          <Pause />{request ? t('Pausa richiesta','Pause requested') : t('Pausa P119','Pause P119')}
        </button>}
      </div>
      <div className="ufStatus" role="status">
        <b>{missingResults ?? (queued ? t('In coda dopo Breve','Queued after Short') : runStatus(state,t))}</b>
        <span>{missingResults ? '—' : feed?.rows.length ?? 0}/{jobs.length} · {fmt(plan.turnCap)} tok</span>
        {feed?.current && <b>{feed.current.id}</b>}
        {queued && <span>{t('Fino alle ','Until ')}{new Date(parent.supplement.deadline * 1000)
          .toLocaleTimeString(t('it-IT','en-GB'), {hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome'})} · Europe/Rome</span>}
      </div>
      <p>{t('Alla prima differenza P119 sceglie H16.3 solo se chiude il ragionamento mentre Originale continua. Negli altri casi mantiene Originale.',
        'At the first difference P119 chooses H16.3 only if it ends reasoning while Original continues. Otherwise it keeps Original.')}</p>
      <p>{integrated
        ? t('La scelta e i token coincidono con il replay su domande già viste. La conferma richiede domande nuove.',
          'The decision and tokens match replay on previously seen questions. Confirmation needs fresh questions.')
        : t('P119 entra in classifica solo con tutte le prove verificate e abbinate al gruppo di origine.',
          'P119 joins the ranking once every trial is verified and matched to its parent panel.')}</p>
      {integrated && <p>{t('Percorso scelto','Selected path')} · {[plan.edited,plan.reference].map(id =>
        arm(id,t) + ' × ' + feed.rows.filter(r => r.route === id).length).join(' · ')}</p>}
      {state === 'review' && <p role="alert">{t('Verifica interrotta. Controlla la prova prima di proseguire.',
        'Check interrupted. Inspect the trial before continuing.')}</p>}
      <Comparison lang={lang} pairs={divergencePairs(feed,parent)} />
      {decision && <p><b>{selected.id}</b> · {t('Percorso scelto','Selected path')} · {decision.route ?
        arm(decision.route,t) + ' · ' + t('token n. ','token #') + fmt(decision.decisionIndex + 1) : '—'}</p>}
      <SummaryDownload lang={lang} plan={plan} feed={feed} />
    </section>
    {!integrated && <RunQuestions {...shared} missingResults={missingResults} onPick={job => pick(job.index)}
      following={pin == null} onFollow={() => pick(null)} tracePlan={plan} tests={() => open('tests')} />}
    {dialog === 'tests' && <Tests {...shared} close={close} />}
    {dialog === 'pause' && <Review {...shared} pause close={close} refresh={refresh} />}
  </div>
}
