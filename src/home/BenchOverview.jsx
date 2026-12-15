import {
  Activity, ArrowRight, BookOpen, Braces, ChevronRight, Clock3, FlaskConical,
  FolderGit2, Layers, ListChecks, Radar, Sigma, Trophy,
} from 'lucide-react'
import ResourceStrip from '../ResourceStrip.jsx'
import { suiteLabel } from '../transfer.js'
import budget from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import selection from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import first from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import { runStatus, suiteKind, shortCap } from './benchWorkspace.js'
import { overviewReport, screeningLink } from './benchSections.js'
import { WorkspaceNav } from './BenchNavigation.jsx'
import EveningPlan from './EveningPlan.jsx'
import { useRun } from './useRun.js'

const icons = { terminal: Sigma, deepswe: Braces, nl2repo: FolderGit2, 'gpqa-short': Clock3, 'gpqa-long': Layers }

function State({ state, t }) {
  return <span className="wsStatus" data-state={state}>
    {state === 'limit' ? t('Al limite','Token cap') : state === 'preview' ? t('Anteprima', 'Preview') : state === 'partial' ? t('Parziale','Partial') : runStatus(state,t)}
  </span>
}

function PanelRow({ panel, lang: { t, fmt }, href }) {
  const { suite, questions, caps, done, total, state } = panel
  const Icon = icons[suite]
  const detail = suite.startsWith('gpqa-')
    ? fmt(questions) + t(' domande', ' questions') : suiteKind(suite, t)
  return <a className="wsRow" href={href}>
    <Icon />
    <span><span className="wsRowTitle"><b>{suiteLabel(suite,t)}</b>
      {panel.limit ? <State state="limit" t={t} /> : ['paused','stale','review','power','storage','pressure','watchdog','running'].includes(state) &&
        <State state={state} t={t} />}</span><small>{detail} · {caps.map(shortCap).join(' / ')} tok
          {panel.score != null && ' · ' + t('Punteggio ', 'Score ') + fmt(panel.score * 100, panel.score % 1 ? 1 : 0) + '%'}
        </small></span>
    <div>
      <span>{done === null ? '—' : fmt(done)}<em> / {fmt(total)}</em></span>
      {done !== null && <progress aria-label={suiteLabel(suite,t)} value={done} max={total} />}
    </div>
    <ChevronRight />
  </a>
}

function WorkspaceCard({ official, lang, report, href, description, children, extra }) {
  const { t } = lang
  const { state, panels } = report
  const Icon = official ? Trophy : Radar
  const title = official ? t('Benchmark ufficiali','Official benchmarks') : t('Screening GPQA','GPQA screening')
  return <section className={'wsCard' + (official ? ' wsOfficial' : '')}>
    <header>
      <Icon /><h2>{title}</h2><State state={state} t={t} />
    </header>
    <div className="wsCardIntro">
      <strong>{official ? t('Matematica e coding','Math and coding') : 'Future · P112'}</strong>
      <p>{description}</p>
    </div>
    <div className="wsRows">
      {panels.map(panel => <PanelRow panel={panel} key={panel.suite} lang={lang} href={href(panel.suite)} />)}
      {children}
    </div>
    <footer>
      <a href={href()}>{report.active ? t('Segui live','Follow live') : official
        ? t('Budget e risultati','Budget and results') : t('Apri screening','Open screening')}<ArrowRight /></a>
      {extra}
      <span>{t('Valutate', 'Graded')} <b>{report.done ?? '—'}/{report.total}</b></span>
    </footer>
  </section>
}

function useProgress(plan) {
  const record = useRun(plan)
  return plan ? { ...overviewReport(plan, record, import.meta.env.DEV), record } : null
}

export default function BenchOverview({ lang, queue, saved, blocked }) {
  const { t } = lang
  const href = path => '#home/' + path + t('/it','/en')
  const preliminary = !queue.extended && queue.state && queue.state !== 'unavailable'
  const reference = preliminary ? first : selection
  const previous = useProgress(reference)
  const screen = useProgress(future)
  const tasks = useProgress(queue.pilot)
  const followup = useProgress(budget)
  const distinct = useRun([reference.digest, future.digest, queue.pilot?.digest].includes(saved.digest) ? null : saved)
  const local = [screen, previous, tasks].find(item => item?.record.feed?.digest === saved.digest)?.record ?? distinct
  const priorRoute = preliminary ? 'ud-study' : 'ud-all'
  const gpqaWorker = local.gpqaWorker || screen.record.gpqaWorker
  const live = [
    [screen, 'ud-future', 'GPQA · Future'],
    [tasks, 'ud-tasks', t('Matematica e coding','Math and coding')],
    [followup, 'ud-tasks-128', 'Terminal-Bench · 128K'],
    [previous, priorRoute, 'GPQA · ' + (preliminary ? t('Primo confronto','First comparison') : t('Selezione','Selection'))],
    [overviewReport(saved, local, import.meta.env.DEV), 'plans', saved.id],
  ].find(([report]) => report?.active)
  const latest = live?.[0].current
  const activeQueue = !!queue.assigned
  return <div className="hmHome bxHome wsHome">
    <WorkspaceNav t={t} section="overview" gpqaWorker={gpqaWorker} />
    <div className="hmMain wsOverview">
      <div className="wsWelcome">
        <div>
          <h1>{t('Benchmark','Benchmarks')}</h1>
          <p>Qwen4 · Unsloth UD-IQ3_XXS <span>/</span> llama.cpp · Metal</p>
        </div>
        <a className="hmBtn" href={href('plans')}><ListChecks />{t('Gestisci piani','Manage plans')}</a>
      </div>
      {blocked && <p role="alert">{t('Archivio locale non leggibile. Salvataggio e avvio bloccati.',
        'Local storage unavailable. Saving and starting are disabled.')}</p>}
      {queue.state === 'unavailable' && <p role="alert">{t('Coda non disponibile. Riprovo tra 5 s.',
        'Queue unavailable. Retrying in 5 s.')}</p>}
      {live && <a className="wsActive" href={href(live[1])}>
        <Activity /><b>{live[2]}</b><span>{latest ? latest.variant + ' · ' + latest.id : runStatus(live[0].state,t)}</span>
        <strong>{t('Segui live','Follow live')} <ArrowRight /></strong>
      </a>}
      <EveningPlan lang={lang} pilot={queue.pilot} handoff={queue.state} tasks={tasks?.record} budget={followup.record}
        previous={previous.record} future={screen.record} />
      <div className="wsCards">
        <WorkspaceCard lang={lang} report={screen} href={suite => href(screeningLink('ud-future', suite))}
          description={t('H39 e H39.1 riducono le doppie chiusure senza perdere risposte corrette?',
            'Can H39 and H39.1 reduce repeated stops while preserving correct answers?')}>
          <a className="wsRow wsPrior" href={href(priorRoute)}>
            <FlaskConical />
            <span><b>{preliminary ? t('Primo confronto', 'First comparison') : t('Selezione precedente','Previous selection')}</b>
              <small>{preliminary ? 'H1 · H2 · H3' : t('Originale e 7 varianti','Original and 7 variants')}{previous.done != null && ' · ' + previous.done + '/' + previous.total}</small></span>
            <State state={previous.state} t={t} /><ChevronRight />
          </a>
        </WorkspaceCard>
        {!tasks ? <section className="wsCard wsOfficial"><header><Trophy /><h2>{t('Benchmark ufficiali','Official benchmarks')}</h2></header><p className="hmEmpty">{t('Piano locale non disponibile','Local plan unavailable')}</p></section> : <WorkspaceCard official report={tasks} lang={lang}
          href={suite => href(suite ? 'ud-tasks-' + suite : 'ud-tasks')}
          extra={<a className="wsTrial" href={href('ud-tasks-128')}>Coq · 128K <ChevronRight /></a>}
          description={(activeQueue ? t('Pilota locale','Local pilot') : t('Anteprima del pilota','Pilot preview')) +
            t(' · Misuriamo il budget necessario a Originale su un compito per suite.',' · Measure the budget Original needs on one task per suite.')} />}
      </div>
      <div className="wsMore">
        <a href={href('gpqa')}><BookOpen />{t('Esplora Ultima su Compact Q8', 'Explore Ultima on Compact Q8')} <ChevronRight /></a>
        <a href={'#archivio' + t('/it','/en')}>{t('Archivio','Archive')} <ArrowRight /></a>
      </div>
      {import.meta.env.DEV && <ResourceStrip lang={lang} pilot={{ current: latest }} />}
    </div>
  </div>
}
