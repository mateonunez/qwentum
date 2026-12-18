import { lazy, Suspense, useState, useEffect, useMemo } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  BookOpen,
  CircleCheck,
  ChevronDown,
  Pause,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import ResourceStrip from '../ResourceStrip'
import Reasoning from './BenchReasoning.jsx'
import { useRun } from './useRun.js'
import RunSchedule, { WindowRange, slotLabel } from './RunSchedule.jsx'
import { BatchAnalysis, BatchLinks, cohortNames, Selection } from './Cohort.jsx'
import { currentPanel, shortPlan } from './cohort.js'
import { archivedWorkspace } from '../routes.js'
import { useCohort } from './useCohort.js'
import { OfficialChecks, OfficialReview } from './OfficialStage.jsx'
import { additions, overviewBoard, stageOf, stageReady } from './stagePlan.js'
import { useStage } from './useStage.js'
import BenchOverview from './BenchOverview.jsx'
import OfficialBudget from './OfficialBudget.jsx'
import { ArchiveLink, WorkspaceNav, ScreenSelector, TaskSelector } from './BenchNavigation.jsx'
import { defaultPanel, laneState, sectionOf } from './benchSections.js'
import { suiteLabel } from '../transfer.js'
import { locale } from '../Confirmation'
import UltimaTips from '../UltimaTips.jsx'
import '../unified.css'
import '../live-layout.css'
import RunBoard, { jump } from './RunBoard'
import { Workline, OriginalHealth, SummaryDownload, ReceiptCosts, Capacity } from './RunOverview'
import { scheduleSummary, cutoffs } from './runReport.js'
import { RunQuestions, RunRanking } from './RunResults.jsx'
import { Editor, Review, Tests } from './BenchEditor'
import { useCampaign, campaignPlan, Development } from './UdCampaign'
import campaign from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import UdStudy, { ChoiceReview } from './UdStudy'
import { FuturePlan, FuturePairs } from './UdFuture.jsx'
import divergence from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import Divergence from './Divergence.jsx'
import divergenceLong from '../../benchmark/bench-ud-divergence-long-v1.json' with { type: 'json' }
import { useDivergence } from './useDivergence.js'
import series from '../../benchmark/bench-ud-series-v1.json' with { type: 'json' }
import udGpqa from '../../benchmark/bench-ud-gpqa-fit.json' with { type: 'json' }
import baseline from '../../benchmark/bench-baseline-plan.json' with { type: 'json' }
import unsloth from '../../benchmark/bench-ud-pilot.json' with { type: 'json' }
import metal from '../../benchmark/bench-ud-v1.json' with { type: 'json' }
import { jobs } from './contracts.js'
import { armNames } from './variants.js'
import {
  addPlan,
  participants,
  planForSection,
  storeKey,
  restore,
  fallback,
  arm,
  runStatus,
  suiteKind,
} from './benchWorkspace.js'
import './home.css'
import './bench.css'
import './benchWorkspace.css'

const TechnicalPilot = lazy(() => import('./TechnicalPilot.jsx'))
const Decisions = lazy(() => import('./Decisions.jsx'))
const Screening = lazy(() => import('./GpqaScreen.jsx'))

function Schedule({ lang: { t, fmt }, jobs, plan, source, feed, onPick, selected, configure, scope, visit }) {
  const stats = scheduleSummary(jobs, feed)
  const total = stats.cap
  const [filter, show] = useState('all')
  const filters = [
    ['all', t('Tutte', 'All'), () => true],
    ['waiting', t('Da completare', 'Remaining'), (cell) => !cell.graded],
    ['graded', t('Valutate', 'Graded'), (cell) => cell.graded],
    ['cut', t('Al limite', 'At a limit'), (cell) => cell.graded && cutoffs.includes(cell.row.end)],
    [
      'help',
      t('Da verificare', 'Needs review'),
      (cell) => ['held', 'unverified'].includes(cell.state) || (cell.graded && cell.row.end === 'invalid'),
    ],
  ]
  const visible = stats.cells.filter(filters.find(([key]) => key === filter)[2])
  return (
    <section className="hmPanel bxSchedule">
      <div className="hmLine">
        <h2>
          <CalendarDays />
          {t('Piano di confronto', 'Comparison plan')}
          {scope && ' · ' + suiteLabel(scope, t)}
        </h2>
        {!visit && <button className="hmBtn" onClick={configure}>
          <SlidersHorizontal />
          {plan.version >= 5 || plan.lanes[0].suite.startsWith('gpqa-') ? t('Vedi prove', 'View tests') : t('Configura', 'Configure')}
        </button>}
      </div>
      <p>
        {t('Massimo', 'Up to')}{' '}
        <strong>
          {fmt(total)} {t('token generati', 'generated tokens')}
        </strong>{' '}
        ·{' '}
        {t(
          'Budget sperimentali, sommati su tutti i turni di ciascuna prova.',
          'Experimental budgets, counted across all turns of each trial.',
        )}
      </p>
      <Capacity list={jobs} lang={{ t, fmt }} />
      <ReceiptCosts summary={stats} lang={{ t, fmt }} />
      <details className="wsSchedule" open={!visit || jobs.length <= 6}>
        <summary>{t('Ordine delle prove', 'Trial order')} · {fmt(jobs.length)} <ChevronDown /></summary>
      <div className="hmPills qwFilters">
        {filters.map(([id, label, match]) => (
          <button type="button" key={id} onClick={() => show(id)} aria-pressed={filter === id}>
            {label} {stats.cells.filter(match).length}
          </button>
        ))}
      </div>
      {!visible.length && (
        <p role="status">{t('Nessuna prova con questo filtro.', 'No trials match this filter.')}</p>
      )}
      <div className="bxOrders">
        {visible.map(({ job: j, graded, row, state }) => {
          const status =
            j.index === feed?.current?.index ? feed.state : state === 'pending' ? 'pending' : 'review'
          return (
            <button
              key={j.index}
              aria-current={j.index === selected.index && j.variant === selected.variant ? 'step' : undefined}
              onClick={() => {
                onPick(j)
                if (visit) visit('questions')
                else jump('home-reasoning')
              }}
            >
              <span>{String(j.index + 1).padStart(2, '0')}</span>
              <b>{suiteLabel(j.suite, t)}</b>
              <span>{j.id}</span>
              <b>{arm(j.variant, t)}</b>
              <span>{fmt(j.cap)} tok</span>
              <span>
                {graded ? (
                  <>
                    {cutoffs.includes(row.end) ? (
                      t('Limite', 'Limit')
                    ) : row.end === 'invalid' ? (
                      t('Formato', 'Format')
                    ) : (
                      <CircleCheck />
                    )}
                    <b>{fmt(100 * row.reward, 1)}%</b>
                  </>
                ) : (
                  runStatus(status, t)
                )}
              </span>
            </button>
          )
        })}
      </div>
      </details>
      <SummaryDownload feed={feed} plan={source} lang={{ t }} />
      <details className="hmFoot">
        <summary>{t('Impostazioni e limiti', 'Settings and limits')}</summary>
        <p>
          {plan.version >= 4
            ? metal.model + ' · ' + metal.runtime + ' · High · EN · ' + metal.decoding
            : 'Qwen4-35B-A3B Compact · High · greedy · EN'}{' '}
          {plan.lanes[0].suite === 'terminal' &&
            t('Una prova alla volta in ambiente isolato.', 'One trial at a time in an isolated environment.')}
        </p>
        {plan.planningOnly ? <p>{t('In attesa della verifica del profilo a 128K sul Mac.',
          'The 128K profile still needs validation on this Mac.')}</p> : plan.lanes[0].suite.startsWith('gpqa-') ? (
          <p>{t(
            'Risposta singola A–D dopo una chiusura naturale. Un ciclo breve di almeno 256 token mette in pausa dopo il voto. I due gruppi sono distinti.',
            'One A–D answer after a natural close. A short cycle spanning at least 256 tokens pauses the run after grading. Panels are disjoint.',
          )}</p>
        ) : plan.lanes[0].suite === 'baseline' ? (
          <p>{t(
            'Un turno per domanda, senza strumenti. Il limite di 600 s comprende il caricamento. Una sola lettera A–D dopo la chiusura del ragionamento.',
            'One turn per question without tools. The 600 s timeout includes loading. A single letter A–D must follow the end of reasoning.',
          )}</p>
        ) : <>
        <p>
          {t(
            'Fino a 256 turni e 16 volte il budget in lettura. Tre azioni malformate consecutive fermano la prova.',
            'Up to 256 turns and 16 times the generation budget in input tokens. Three consecutive malformed actions end the trial.',
          )}
        </p>
        <p>
          {t(
            'Limite di sicurezza per tentativo, verifica inclusa. Matematica 30.500 s, coding 13.000 s.',
            'Safety cutoff per attempt including grading. Mathematics 30,500 s, coding 13,000 s.',
          )}
        </p>
        </>}
        {plan.digest && <p className="bxHash">SHA-256 · {plan.digest}</p>}
        {feed?.protocol && (
          <p className="bxHash">
            {t('Protocollo', 'Protocol')} · {feed.protocol}
          </p>
        )}
      </details>
    </section>
  )
}

function Participants({ plan, names, t, edit, ideas }) {
  if (plan.version >= 5) {
    return (
      <section className="bxRoster" aria-label={t('Confronto Q6_K', 'Q6_K comparison')}>
        <div className="bxEntrants">
          {plan.variants.map((id) => (
            <a key={id} href={id === 'Original' ? '#home/ud-gpqa' + t('/it','/en') : '#hypotheses/' + id + t('/it','/en')}>
              <b>{arm(id, t)}</b> {names[id]} <ArrowUpRight />
            </a>
          ))}
        </div>
        <span className="bxAvailable">{plan.version === 10 ? plan.lanes[0].ids.length + t(' domande · ',' questions · ') + plan.variants.length + t(' versioni · ordine a rotazione', ' versions · rotating order') : plan.version === 8 ? t('Un solo compito, 131.072 token totali. Le altre suite e varianti restano fuori dal piano.',
            'One task, 131,072 tokens total. All other suites and variants stay outside this plan.') :
          plan.version === 6 ? t('Prima misuriamo Originale. La scelta delle varianti richiede una revisione separata.',
            'Measure Original first. Variant selection requires a separate review.') :
          plan.revision === 1 ? t('31 risultati di riferimento · 93 confronti', '31 reference results · 93 comparisons') :
          t('124 prove iniziali · 124 aggiuntive', '124 initial trials · 124 additional trials')}
        </span>
      </section>
    )
  }
  if (plan.version === 4) {
    return (
      <section className="bxRoster" aria-label={t('Modello di riferimento', 'Reference model')}>
        <div className="bxEntrants">
          <strong>{arm('Original', t)} · {metal.model}</strong>
          <span>{metal.runtime}</span>
        </div>
        <span className="bxAvailable">
          {t('Solo Originale · Nessuna modifica ai pesi.', 'Original only · Unchanged weights.')}
        </span>
        <button className="hmBtn" onClick={edit}>
          <SlidersHorizontal />{(plan.lanes[0].suite === 'baseline' || plan.lanes[0].suite.startsWith('gpqa-')) ? t('Vedi prove', 'View tests') : t('Configura', 'Configure')}
        </button>
      </section>
    )
  }
  const { included, available } = participants(plan)
  return (
    <section className="bxRoster" aria-label={t('Ipotesi del piano', 'Plan hypotheses')}>
      <div className="bxEntrants">
        <span>{t('Ipotesi incluse', 'Included hypotheses')}</span>
        {included.length ? (
          <>
            {included.map((id) => (
              <a key={id} href={'#hypotheses/' + id + t('/it', '/en')}>
                <b>{id}</b> {names[id]} <ArrowUpRight />
              </a>
            ))}
            <span>vs {arm('Original', t)}</span>
          </>
        ) : (
          <strong>{t('Nessuna · solo Originale', 'None · Original only')}</strong>
        )}
      </div>
      {available.length > 0 && (
        <span className="bxAvailable">
          {available.length} {t('disponibili nel registro', 'available to add')}
        </span>
      )}
      <button className="hmBtn bxEvidence" onClick={ideas}>
        <BookOpen />
        {t('Idee e prove', 'Ideas & evidence')}
      </button>
      <button className="hmBtn" onClick={edit}>
        <SlidersHorizontal />
        {t('Scegli ipotesi', 'Choose hypotheses')}
      </button>
    </section>
  )
}

function StageBoard({ board, stage, ...props }) {
  const [, , part, proposal] = props.section.split('/')
  const incoming = part === 'add' ? additions(proposal) : []
  const requested = /^r[1-9]\d*$/.test(part) ? Number(part.slice(1)) : null
  const roster = useStage(board, stage, requested, incoming, props.lang.t)
  if (part === 'add' && !incoming.length) return <p role="alert">{props.lang.t(
    'Contratto non registrato. Rivedi le versioni disponibili.', 'Unregistered contract. Review the available versions.')}</p>
  if (roster.missing && roster.state === 'saved') return <p role="status">{props.lang.t('Aggiornamento…','Refreshing…')}</p>
  if (roster.missing) return <p role="alert">{props.lang.t('Giro non disponibile su questo Mac.','Round unavailable on this Mac.')}</p>
  return <Board {...props} plan={roster.plan} roster={roster} />
}

function Board({ plan, plans, save, lang, section, blocked, queue, roster }) {
  const { t, fmt } = lang
  const [dialog, open] = useState(null)
  const [, page, seedId, subview] = section.split('/')
  const screening = page === 'gpqa'
  const fromLink = page === 'propose' || page === 'compare'
  const modal = fromLink ? (page === 'propose' ? 'intake' : 'plan') : dialog
  const [pin, pick] = useState(null)
  const view = seedId === 'add' ? 'plan' : subview ?? seedId
  const [panel, showPanel] = useState(roster && ['analysis','questions','ranking','plan'].includes(view) ? view : null)
  const official = roster?.stage === 'official'
  const preview = !plan.digest || plan.planningOnly
  const [suite, filterSuite] = useState(null)
  const archived = roster?.archived || archivedWorkspace(section)
  const linked = plan.digest === campaign.digest && !queue.extended && !!queue.state
  const source = linked ? series : plan
  const run = useRun(preview ? null : source)
  const { feed, loaded, failed, pending, other, gpqaWorker, installation, refresh, request } = run
  const error = run.error || roster?.board.error
  const list = useMemo(() => jobs(plan), [plan])
  const future = plan.version === 7
  const grouped = !!roster && !official
  const study = plan.version === 5 || future || grouped
  const followup = plan.version === 8
  const tasks = plan.version === 6 || followup || official
  const locked = study || tasks
  const ud = plan.version >= 4
  const gpqaHome = grouped ? 'ud-round' : future ? 'ud-future' : study ? (plan.revision === 2 ? 'ud-all' : 'ud-study') : followup ? 'ud-tasks-128' : tasks ? 'ud-tasks' : 'ud-gpqa'
  const laneLink = (suite) => locked ? gpqaHome + '-' + suite.replace('gpqa-', '') : suite
  const gpqa = plan.lanes[0].suite.startsWith('gpqa-')
  const basic = plan.lanes[0].suite === 'baseline'
  const focused = !screening && (gpqa || tasks)
  const choices = [...plans, ...[baseline, unsloth].filter((next) =>
    !plans.some((p) => p.id === next.id && p.revision === next.revision),
  )]
  const names = locked ? {
    ...armNames(t),
    ...(roster && cohortNames(t)),
    Original: 'UD-IQ3_XXS', H1: t('Contrasto','Contrast'),
    H2: t('Amplificazione','Amplification'), H3: t('Miscela','Blend'),
    ...(future && {
      P119: t('Prima divergenza', 'First divergence'),
      H39: t('Ripristino dopo H37', 'Restore after H37'),
      'H39.1': t('Ripristino dopo H29', 'Restore after H29'),
      'H37-M': t('Blocco su H37', 'Mask on H37'),
      'H29-M': t('Blocco su H29', 'Mask on H29'),
    }),
  } : ud ? { Original: 'UD-IQ3_XXS' } : armNames(t)
  const scope = official ? suite : page !== 'baseline' && plan.lanes.find((l) => laneLink(l.suite) === page)?.suite
  const { short, long, supplements } = useDivergence(future, feed)
  const longPanel = scope === 'gpqa-long' || (!scope && (long.feed || long.error))
  const extra = longPanel ? long : short
  const extraPlan = longPanel ? divergenceLong : divergence
  const extraFeed = extra.feed
  const withSupplement = future && (!longPanel || !!extraFeed || !!extra.error)
  const included = supplements.filter(s => !scope || s.suite === scope)
  const integrated = included.some(s => s.plan === extraPlan)
  const added = included.reduce((n,s) => n + s.cells.length, 0)
  const addedTotal = supplements.reduce((n,s) => n + s.cells.length, 0)
  const queued = withSupplement && !longPanel && !extraFeed && !error && !extra.error &&
    feed?.supplement?.plan === divergence.digest && feed.state !== 'stale'
  const extraActive = ['running', 'power', 'preparing'].includes(extraFeed?.state)
  const extraLabel = extraFeed ? (extraActive ? 'Live · ' : '') + extraFeed.rows.length + '/' + extraPlan.lanes[0].ids.length
    : queued ? t('In coda','Queued') : null
  const link = (s) => '#home/' + s + t('/it', '/en')
  const go = (s) => {
    pick(null)
    if (page !== s) window.location.hash = link(s)
  }
  const subset = scope ? list.filter((j) => j.suite === scope) : list
  const progress = scheduleSummary(subset, feed)
  const current = subset.find((j) => j.index === feed?.current?.index)
  const graded = feed?.rows ?? []
  const last = subset.filter((j) => graded.some((r) => r.index === j.index)).at(-1)
  const held = subset.find((j) => feed?.holds.some((r) => r.index === j.index))
  const pinnedJobs = included.find(s => s.variant === pin?.variant && s.suite === pin.suite)?.jobs ?? subset
  const selected = pinnedJobs.find((j) => j.index === pin?.index && j.variant === pin.variant && j.suite === pin.suite && j.id === pin.id) ??
    current ?? held ?? last ?? progress.next?.job ?? subset[0]
  const onPick = (job) => {
    pick(job)
    if (scope && scope !== job.suite) {
      if (official) filterSuite(job.suite)
      else window.location.hash = link(laneLink(job.suite))
    }
  }
  const onFollow = () => {
    if (focused) {
      showPanel('questions')
      if (scope && !current && !roster) go(gpqaHome)
      else pick(null)
    } else if (page === 'baseline') pick(null)
    else go('plans')
  }
  const live = ['running', 'power', 'preparing', 'checking'].includes(feed?.state)
  const schedulable = grouped && !preview && roster.board.valid && !roster.edit &&
    (plan.version >= 11 || roster.stage === 'long') && stageReady(roster.board,plan) &&
    (!feed || ['paused','pressure','storage','watchdog'].includes(feed.state))
  const schedule = roster?.schedule
  const releasable = schedulable && !roster.board.scheduleError && !roster.timing.busy &&
    (!schedule || schedule.state === 'failed')
  const title = official ? t('Benchmark ufficiali','Official benchmarks')
    : grouped ? (roster.stage === 'short' ? t('GPQA Breve','GPQA Short') : t('GPQA Esteso','GPQA Long')) : added ? t('Future · Screening GPQA','Future · GPQA screening')
    : future ? t('Future · Dopo la prima chiusura','Future · After the first close')
    : followup ? t('Coq · Originale a 128K', 'Coq · Original at 128K')
    : tasks ? t('Matematica e coding','Math and coding')
    : study ? (plan.revision === 1 ? t('Primo confronto','First comparison') : t('Selezione GPQA','GPQA selection'))
    : gpqa ? t('Originale · GPQA', 'Original · GPQA')
    : basic ? t('Originale · 12 domande', 'Original · 12 questions')
    : scope ? suiteLabel(scope, t) : t('Piano e live', 'Plan and live')
  const checking = !preview && import.meta.env.DEV && !loaded && !error
  const status = linked && feed?.state === 'complete' ? 'preparing' : error
    ? 'unavailable'
    : checking
      ? 'checking'
      : (feed?.state ?? (pending ? 'preparing' : 'planned'))
  const following = pin == null && (!scope || !!current)
  const follow = feed?.state === 'running' && feed.current && !following ? onFollow : null
  const laneStatus = laneState(progress, status)
  const budget = plan.version === 6
  const activePanel = integrated && (panel === 'supplement' || (!panel && !pin && (!live || scope))) ? 'ranking'
    : panel ?? (pin != null ? 'questions' : extraActive ? 'supplement' : budget && !live && (!scope || laneStatus === 'complete') ? 'budget'
    : defaultPanel(scope ? laneStatus : status, progress.done))
  const visit = focused ? (target) => {
    showPanel(target)
    requestAnimationFrame(() => {
      const strip = document.getElementById('ws-views')
      if (strip && document.activeElement === document.body)
        strip.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true })
      if (strip && strip.getBoundingClientRect().top < 0) strip.scrollIntoView({ block: 'start' })
    })
  } : null
  const tests = () => open('tests')
  const missingResults = feed ? null : checking ? t('Caricamento…', 'Loading…')
    : error ? runStatus('unavailable', t)
    : focused && !import.meta.env.DEV ? t('Anteprima · senza dati locali', 'Preview · no local results')
    : official ? t('Piano in revisione','Plan under review')
    : preview ? t('Prova pianificata','Planned trial') : null
  const shared = {
    lang,
    plan,
    supplements,
    jobs: scope && (roster || study || plan.variants.length === 1) && plan.lanes.every((l) => l.caps.length === 1) ? subset : list,
    feed,
    selected,
    onPick,
    onFollow,
    following,
    visit,
    names,
  }
  const reader = included.find(s => s.variant === selected.variant && s.suite === selected.suite)
  const close = () => {
    open(null)
    if (fromLink) window.location.replace(link('live'))
  }
  const otherPlan = plans.find((p) => p.digest === other)
  const unavailable = !!(error || blocked || other)
  function changePlan(next) {
    if (next.digest === campaign.digest) return go('ud-all')
    if (next.digest === series.digest) return go('ud-study')
    if (next.digest === udGpqa.digest) return go('ud-gpqa')
    try {
      save(next)
    } catch {
      if (modal) throw Error('storage')
      return
    }
    open(null)
    go('plans')
  }
  return (
    <div className={'hmHome bxHome wsHome' + (locked ? ' udCampaign' : '') + (focused ? ' wsFocused' : '')}>
      <WorkspaceNav t={t} section={archived ? 'archive' : sectionOf(page)} gpqaWorker={gpqaWorker} />
      <div className="hmMain">
        {screening ? (<>
          <div className="bxTop"><ScreenSelector t={t} run="gpqa" go={go} /></div>
          <Suspense fallback={<p role="status">{t('Caricamento…','Loading…')}</p>}>
            <Screening lang={lang} plan={plan} seed={seedId} />
          </Suspense>
        </>) : <>
        <div className="bxTop">
          {archived && <ArchiveLink t={t} />}
          {roster ? <>
            {grouped && <BatchLinks lang={lang} long={roster.stage === 'long'} />}
            {roster.groups.length > 0 && <select aria-label={t('Giro','Round')} value={roster.revision}
              disabled={!!roster.edit} onChange={event => roster.navigate(Number(event.target.value))}>
              {[1,...roster.groups.map(g => g.plan.revision)].map(n =>
                <option key={n} value={n}>{grouped && roster.board.dayZero && n === 1
                  ? t('Archivio · 31 strati','Archive · 31 layers') : t('Giro ','Round ') + n}</option>)}
            </select>}
            {!roster.archived && activePanel !== 'plan' && <button className="hmBtn" onClick={() => {
              if (!roster.edit && roster.enabled && feed?.state === 'complete') roster.update(roster.picked,true)
              visit('plan')
            }}>
              <SlidersHorizontal />{roster.edit ? t('Modifiche da salvare','Unsaved changes') :
                roster.enabled && feed?.state === 'complete' ? t('Nuovo giro','New round') : t('Scegli versioni','Choose versions')}
            </button>}
          </> : gpqa ? <ScreenSelector t={t} run={gpqaHome} scope={scope} go={go} /> :
            tasks ? <TaskSelector t={t} followup={followup} go={go} /> :
            choices.length > 1 ? (
            <select
              aria-label={t('Piano', 'Plan')}
              value={plan.digest}
              onChange={(e) => changePlan(choices.find((p) => p.digest === e.target.value))}
            >
              {choices.map((p) => (
                <option key={p.digest} value={p.digest}>
                  {p.id} · r{p.revision} · {p.version >= 4 ? 'Unsloth' : 'Compact'}
                </option>
              ))}
            </select>
          ) : (
            <button className="hmBtn" onClick={() => open('plan')} title={t('Configura piano','Configure plan')} aria-label={t('Configura piano','Configure plan')+' · '+plan.id+' · r'+plan.revision}>
              <SlidersHorizontal /> {plan.id} · r{plan.revision}
            </button>
          )}
          {choices.length > 1 && !basic && !gpqa && !tasks && (
            <button className="hmBtn bxEditPlan" onClick={() => open('plan')} aria-label={t('Configura piano', 'Configure plan')}>
              <SlidersHorizontal />
            </button>
          )}
          {!focused && <span>
            {gpqa ? 'GPQA · EN' : basic ? t('Controllo locale', 'Local check') : plan.mode === 'pilot' ? t('Pilota budget', 'Budget pilot') : t('Confronto', 'Comparison')} ·{' '}
            {plan.lanes.length} benchmark{t('', plan.lanes.length > 1 ? 's' : '')}
          </span>}
          {!ud && !live && !pending && !plans.some((p) => p.id === baseline.id) && (
            <button className="hmBtn" disabled={blocked} onClick={() => changePlan(baseline)}>
              <Plus /> {t('Apri pilota Unsloth', 'Open Unsloth pilot')}
            </button>
          )}
          {roster && <button className="hmBtn crTests" onClick={tests} title={t('Vedi i test','View tests')}
            aria-label={t('Vedi i test','View tests')}><CalendarDays /><span>{t('Vedi i test','View tests')}</span></button>}
          {import.meta.env.DEV && feed?.state !== 'complete' && (!locked || live || releasable) ? (
            <button
              className="hmBtn bxPrimary"
              disabled={unavailable || !loaded || !!request || (!live && pending)}
              onClick={() => open(live ? 'pause' : 'review')}
            >
              {live ? <Pause /> : <ShieldCheck />}
              {request
                ? request.pause
                  ? t('Pausa richiesta', 'Pause requested')
                  : t('Avvio richiesto', 'Start requested')
                : live
                  ? t('Pausa', 'Pause')
                  : pending
                    ? t('Avvio…', 'Starting…')
                    : feed
                      ? t('Verifica e riprendi', 'Check and resume')
                      : t('Verifica e avvia', 'Check and start')}
            </button>
          ) : !roster && (
            <button className="hmBtn" onClick={() => open('tests')}>
              <CalendarDays />
              {t('Vedi i test', 'View tests')}
            </button>
          )}
        </div>
        {study && !future && linked && queue.state === 'waiting' && <p className="hmEmpty">
          {t('Le prime 124 prove sono condivise con il primo confronto.', 'The first 124 trials are shared with the first comparison.')}
        </p>}
        {locked && !grouped && !future && ['stale','review','unavailable'].includes(queue.state) && <p role="alert">
          {t('Verifica lo stato della coda prima di proseguire.', 'Review the queue status before continuing.')}
        </p>}
        {ud && installation && !installation.staged && (
          <div className="hmLine bxNotice">
            <span>
              {t('Preparazione del modello', 'Model setup')} · {fmt(installation.bytes / 1e9, 2)} /{' '}
              {fmt(installation.total / 1e9, 2)} GB
            </span>
            <progress
              aria-label={t('File locali del modello', 'Local model files')}
              max={installation.total}
              value={installation.bytes}
            />
            <small>{t('Avvio separato dopo la verifica.', 'Start separately after verification.')}</small>
          </div>
        )}
        {other && (
          <div className="hmLine bxNotice" role="status">
            {gpqaWorker ? (
              <a className="hmBtn" href={link('gpqa/runs-' + gpqaWorker)}>
                {t('Segui GPQA in esecuzione','Follow active GPQA')} →
              </a>
            ) : <span>{t('Un’altra revisione è in esecuzione.', 'Another revision is running.')}</span>}
            {otherPlan && (
              <button className="hmBtn" onClick={() => changePlan(otherPlan)}>
                {t('Segui live', 'Follow live')} · {otherPlan.id} r{otherPlan.revision}
              </button>
            )}
          </div>
        )}
        {blocked && (
          <p role="alert">
            {t(
              'Piani locali non leggibili. Salvataggio e avvio bloccati.',
              'Local plan data unavailable. Saving and starting are disabled.',
            )}
          </p>
        )}
        {error && (
          <p role="alert">
            {t(
              'Aggiornamento locale non disponibile. Riprovo tra 5 s.',
              'Local update unavailable. Retrying in 5 s.',
            )}
          </p>
        )}
        {failed && !live && (!feed || feed.state === 'stale') && (
          <p role="alert">
            {t(
              'Il processo si è fermato. Verifica prima di riprendere.',
              'Worker stopped. Check before resuming.',
            )}
          </p>
        )}
        {status === 'review' && (
          <p role="alert">
            {t(
              'Esamina l’ambiente o la verifica prima di riprovare.',
              'Review the environment or grading before retrying.',
            )}
          </p>
        )}
        <RunBoard
          lang={lang}
          title={title}
          workspace={focused ? { activePanel, visit, status: scope ? laneStatus : status,
            analysis: !!roster || future || study || (gpqa && feed?.state === 'complete'), pilot: !roster && focused && plan.variants.length === 1,
            budget: budget && <OfficialBudget {...shared} scope={scope} />,
            supplement: withSupplement && !integrated && {
              id: 'P119',
              label: extraLabel ? 'P119 · ' + extraLabel : 'P119',
              content: <Divergence lang={lang} plan={extraPlan} record={extra} parent={feed} queued={queued} />,
            },
          } : null}
          kicker={plan.version === 12 ? t('GIORNO ZERO','DAY ZERO') + '  /  UD-IQ3_XXS  /  METAL 37/42'
            : roster?.archived ? t('ARCHIVIO','ARCHIVE') + '  /  UD-IQ3_XXS  /  METAL 31/42'
            : ud ? 'QWEN4 UD-IQ3_XXS  /  HIGH' : undefined}
          subtitle={
            official ? t('Matematica e coding · Originale per primo · Contesto richiesto ', 'Math and coding · Original first · Requested context ') + fmt(plan.context)
            : grouped ? plan.lanes[0].ids.length + t(' domande · ', ' questions · ') +
              fmt(plan.turnCap) + t(' token a risposta', ' tokens per answer') + (plan === shortPlan ? t(' · P106 in Analisi', ' · P106 in Analysis') : '')
            : added ? t('P112 e P119 · Le classifiche confrontano le versioni sulle stesse domande e allo stesso budget.',
              'P112 and P119 · Rankings compare versions on the same questions and token budget.')
            : future ? t('H39 e H39.1 con cinque controlli.', 'H39 and H39.1 with five controls.') +
              (withSupplement ? t(' P119 ha 11 prove separate su Breve.', ' P119 has 11 separate Short trials.') : '')
            : followup ? t('Terminal-Bench 4.1 · Stesso compito e stesso profilo del pilota a 64K. Ripartiamo da zero con un budget doppio.',
                'Terminal-Bench 4.1 · Same task and profile as the 64K pilot. A fresh attempt with twice the total allowance.')
            : tasks ? (queue.assigned
              ? t('Pilota locale · Un’attività per suite e versione. I risultati riguardano solo questi test.',
                  'Local pilot · One task per suite and version. Results cover these tasks only.')
              : t('Anteprima del pilota con Originale · Scelta delle varianti dopo lo screening.',
                  'Pilot preview with Original · Variant selection follows screening.'))
            : study ? (plan.revision === 1
              ? t('Originale a confronto con H1, H2 e H3.', 'Original compared with H1, H2 and H3.')
              : t('Originale e sette varianti. Include le 124 prove del primo confronto.',
                  'Original and seven variants. Includes the 124 trials from the first comparison.'))
            : gpqa ? t('Riferimento su due gruppi distinti di domande in inglese.',
                'Baseline on two distinct sets of English questions.')
            : scope ? suiteKind(scope, t)
            : basic ? t('Matematica, logica e Python · un turno da 1.024 token · senza strumenti',
                'Math, logic and Python · one 1,024-token turn · no tools')
            : ud ? t('Pilota locale · campionamento con seed fisso · risultati separati da Compact',
                'Local pilot · seeded sampling · results separate from Compact')
            : t('Confronto esplorativo · stesse prove e stessi budget', 'Exploratory comparison · matched tasks and budgets')
          }
          status={
            roster?.edit ? t('Bozza','Draft') : schedule && !live && !error && !feed ? slotLabel(schedule,official,t) :
            official ? t('Da validare','Unverified')
              : grouped && !roster.board.valid && !error ? t('Anteprima','Preview') :
            plan.requiresShort && plan.version === 12 && status === 'planned' && !stageReady(roster.board,plan)
              ? t('In attesa di Breve','Waiting for Short') + ' r' + plan.requiresShort.revision :
            grouped && status === 'planned' && import.meta.env.DEV && roster.board.valid ? t('In attesa del via','Awaiting approval') :
            scope && laneStatus === 'partial'
              ? t('Parziale', 'Partial')
              : (future || followup) && status === 'planned' && import.meta.env.DEV
                ? t('In attesa del via','Awaiting approval') : runStatus(scope ? laneStatus : status, t)
          }
          live={live && status === 'running' && (!scope || !!current)}
          planned={preview}
          count={preview || checking || (error && !feed) || (focused && !import.meta.env.DEV) ? null : progress.done + added}
          total={roster?.stage === 'long' && !roster.board.valid && preview ? null : subset.length + added}
          caption={
            <>
              <span>{preview ? t('Prove previste','Planned trials') : t('Prove valutate', 'Graded trials')}</span>
              <span>
                {scope && !grouped
                  ? (addedTotal ? t('Totale', 'Total') : t('Piano', 'Plan')) +
                    ' · ' +
                    (checking || (error && !feed) || (focused && !import.meta.env.DEV) ? '—' : graded.length + addedTotal) +
                    '/' +
                    (list.length + addedTotal)
                  : feed?.updated
                    ? new Date(Math.max(feed.updated, ...included.map(s => s.feed.updated))).toLocaleTimeString(t('it-IT', 'en-GB'))
                    : t('Intero piano', 'Whole plan')}
              </span>
            </>
          }
          participants={
            <>
              {roster?.board.scheduleError && <p role="alert">{t('Programmazione non disponibile. Riprovo tra 5 s.',
                'Schedule unavailable. Retrying in 5 s.')}</p>}
              {import.meta.env.DEV && roster?.board.valid && !roster.board.scheduleError && !roster.edit &&
                !live && feed?.state !== 'complete' && (official || schedulable || schedule) &&
                <RunSchedule key={roster.schedulePlan.digest ?? 'draft'} plan={roster.schedulePlan}
                  stage={roster.stage} schedule={schedule} schedules={roster.board.schedules} t={t} fmt={fmt}
                  disabled={!roster.schedulePlan.digest || blocked || error || (!official && (!schedulable || !loaded || pending))}
                  busy={roster.working} error={roster.timing.error} onChange={roster.reschedule} />}
              {live && schedule?.state === 'running' && <div className="qsStrip"><CalendarDays aria-hidden="true" />
                <strong>{t('Finestra attiva','Active window')}</strong><WindowRange slot={schedule} t={t} /></div>}
              <Workline
                focused={focused}
                supplements={supplements}
                onFollow={onFollow}
                status={status}
                visit={visit}
                lang={lang}
                plan={plan}
                jobs={list}
                feed={feed}
                scope={scope}
                go={(target) => {
                  if (official) { pick(null); filterSuite(target === 'live' ? null : target) }
                  else go(focused ? (target === 'live' ? gpqaHome : laneLink(target)) : target === 'live' ? 'plans' : target)
                }}
                onPick={onPick}
                unavailable={preview || checking || error || feed?.state === 'stale' || (focused && !import.meta.env.DEV)}
              />
              {!focused && <Participants plan={plan} names={names} t={t}
                edit={basic ? tests : () => open('plan')} ideas={() => open('ideas')} />}
            </>
          }
          resources={
            import.meta.env.DEV ? (
              <ResourceStrip lang={lang} pilot={{ current: extraFeed?.state === 'running' ? extraFeed.current :
                feed?.state === 'running' ? feed.current : null, context: roster ? plan.context : gpqa && (study || plan.revision === 2) ? 6144 : ud ? metal.window : plan.context + plan.turnCap }} />
            ) : (
              <p className="hmEmpty">
                {t(
                  'Anteprima del piano. Per avviare e seguire le prove serve il server locale.',
                  'Plan preview. Start and follow trials on the local server.',
                )}
              </p>
            )
          }
          follow={follow}
          viewTests={!focused && import.meta.env.DEV ? tests : undefined}
          reasoning={!focused &&
            <Reasoning
              {...shared}
              plan={source}
              key={
                selected.index + '-' + (feed?.current?.index === selected.index ? feed.current.tag : 'stored')
              }
              tests={tests}
            />
          }
          questions={<RunQuestions {...shared} missingResults={missingResults}
            tracePlan={focused ? source : null} tests={tests} />}
          ranking={<RunRanking {...shared} missingResults={missingResults} />}
          analysis={<>
            {included.map(s => <Divergence key={s.suite} plan={s.plan} lang={lang}
              record={s.plan === divergence ? short : long} parent={feed} integrated />)}
            {gpqa && <OriginalHealth cells={progress.cells.filter(c => c.job.variant === 'Original')} t={t} fmt={fmt} />}
            {study && scope && !future && !grouped && <p className="hmEmpty">{t('La selezione tiene conto di entrambi i gruppi.', 'Selection considers both panels.')}</p>}
            {official ? <OfficialReview roster={roster} {...{t,fmt}} /> :
              grouped ? <BatchAnalysis lang={lang} plan={plan} feed={feed} /> : future ? <FuturePairs lang={lang} feed={feed} scope={scope} /> :
              study ? <UdStudy lang={lang} feed={feed} planVersion={plan} /> :
              <div className="udStudy"><ChoiceReview original lang={lang} /></div>}
            {study && !grouped && queue.research && <Development t={t} progress={queue.research} />}
          </>}
          plan={<>
            {roster ? <>
              <Selection {...{roster,lang}} />
              {official && <OfficialChecks roster={roster} {...{t,fmt}} />}
            </> : future ? <FuturePlan t={t} supplements={included} visit={visit} scope={scope} /> :
              focused && <Participants plan={plan} names={names} t={t} edit={tests} />}
            <Schedule
              key={plan.digest + '-' + (scope || 'all')}
              {...shared}
              source={source}
              jobs={subset}
              scope={scope}
              configure={gpqa || tasks ? tests : () => open('plan')}
            />
          </>}
        />
        </>}
      </div>
      {modal === 'tests' ? (
        <Tests key={source.digest ?? source.variants.join()} {...shared} {...(reader && { plan: reader.plan, feed: reader.feed, jobs: reader.jobs })} close={close} />
      ) : modal === 'review' || modal === 'pause' ? (
        <Review key={source.digest} {...shared} plan={source} close={close} refresh={refresh} pause={modal === 'pause'} />
      ) : modal ? (
        <Editor
          key={section}
          {...shared}
          plans={plans}
          close={close}
          tab={modal}
          save={changePlan}
          seedId={page === 'propose' ? seedId : undefined}
          requested={page === 'compare' ? seedId : undefined}
        />
      ) : null}
    </div>
  )
}

export default function BenchHome({ section, english }) {
  const lang = locale(english)
  const queue = useCampaign(archivedWorkspace(section))
  const landing = section === 'home/ud-round'
  const stage = stageOf(section.split('/')[1])
  const board = useCohort(landing || !!stage)
  useEffect(() => {
    if (landing && !board.loading) {
      // Resolve only the navigation entry. Keep an explicit Short page pinned on completion.
      window.location.replace('#home/ud-round-' + currentPanel(overviewBoard(board)) + (english ? '/en' : '/it'))
    }
  }, [landing, board.loading, english, board.frozen, board.long, board.valid, board.short?.state, board.groups])
  const [repo, set] = useState(null)
  const [blocked, block] = useState(false)
  const [problem, conflict] = useState(false)
  useEffect(() => {
    let alive = true
    async function init() {
      try {
        const library = await restore(localStorage.getItem(storeKey))
        if (alive) set(library)
      } catch {
        if (alive) {
          set(fallback)
          block(true)
        }
      }
    }
    init()
    return () => {
      alive = false
    }
  }, [])
  if (!repo) return <p role="status">…</p>
  function save(next) {
    const updated = addPlan(repo, next)
    try {
      if (
        blocked ||
        updated.plans.length > 500 ||
        (localStorage.getItem(storeKey) && JSON.stringify(repo) !== localStorage.getItem(storeKey))
      )
        throw Error()
      localStorage.setItem(storeKey, JSON.stringify(updated))
    } catch {
      conflict(true)
      throw Error('storage')
    }
    set(updated)
  }
  if (landing || !queue) return <p role="status">…</p>
  if (section === 'home/live') return <>
    <UltimaTips key={section} />
    <BenchOverview lang={lang} saved={planForSection(repo, 'home/live')} blocked={blocked} />
  </>
  if (['home/decisions/pilot', 'home/decisions/pilot-v1'].includes(section)) return <Suspense fallback={<p role="status">…</p>}>
    <UltimaTips key={section} />
    <TechnicalPilot key={section} lang={lang} historical={section.endsWith('-v1')} />
  </Suspense>
  if (section.split('/')[1] === 'decisions') return <Suspense fallback={<p role="status">…</p>}>
    <Decisions lang={lang} selected={section.split('/')[2]} />
  </Suspense>
  if (stage) return <>
    <UltimaTips key={'tips-' + section} />
    {board.loading ? <p role="status">{lang.t('Caricamento…','Loading…')}</p>
      : <StageBoard key={section} {...{stage,board,section,queue,lang,save}} plans={repo.plans} blocked={blocked || problem} />}
  </>
  const plan = campaignPlan(queue, section, planForSection(repo, section))
  if (!plan) return <p role="alert">{lang.t('Piano locale non disponibile','Local plan unavailable')}</p>
  return (
    <>
      {problem && (
        <p role="alert">
          {lang.t(
            'Dati del browser modificati o non disponibili. Ricarica prima di salvare.',
            'Browser storage changed or is unavailable. Reload before saving.',
          )}
        </p>
      )}
      <UltimaTips key={section} />
      <Board
        section={section}
        queue={queue}
        lang={lang}
        key={plan.digest + (section.endsWith('/analysis') ? '-analysis' : '')}
        plan={plan}
        plans={repo.plans}
        save={save}
        blocked={blocked || problem}
      />
    </>
  )
}
