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
import BenchOverview from './BenchOverview.jsx'
import OfficialBudget from './OfficialBudget.jsx'
import { WorkspaceNav, ScreenSelector, TaskSelector } from './BenchNavigation.jsx'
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
              aria-current={j.index === selected.index ? 'step' : undefined}
              onClick={() => {
                onPick(j)
                if (visit) visit(row?.turns ? 'reasoning' : 'questions')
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
        {plan.lanes[0].suite.startsWith('gpqa-') ? (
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
        <p className="bxHash">SHA-256 · {plan.digest}</p>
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
        <span className="bxAvailable">{plan.version === 8 ? t('Un solo compito, 131.072 token totali. Le altre suite e varianti restano fuori dal piano.',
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

function Board({ plan, plans, save, lang, section, blocked, queue }) {
  const { t, fmt } = lang
  const [dialog, open] = useState(null)
  const [, page, seedId] = section.split('/')
  const screening = page === 'gpqa'
  const fromLink = page === 'propose' || page === 'compare'
  const modal = fromLink ? (page === 'propose' ? 'intake' : 'plan') : dialog
  const [pin, pick] = useState(null)
  const [panel, showPanel] = useState(null)
  const linked = plan.digest === campaign.digest && !queue.extended && !!queue.state
  const source = linked ? series : plan
  const { feed, error, loaded, failed, pending, other, gpqaWorker, installation, refresh, request } = useRun(source)
  const list = useMemo(() => jobs(plan), [plan])
  const future = plan.version === 7
  const study = plan.version === 5 || future
  const followup = plan.version === 8
  const tasks = plan.version === 6 || followup
  const locked = study || tasks
  const ud = plan.version >= 4
  const gpqaHome = future ? 'ud-future' : study ? (plan.revision === 2 ? 'ud-all' : 'ud-study') : followup ? 'ud-tasks-128' : tasks ? 'ud-tasks' : 'ud-gpqa'
  const laneLink = (suite) => locked ? gpqaHome + '-' + suite.replace('gpqa-', '') : suite
  const gpqa = plan.lanes[0].suite.startsWith('gpqa-')
  const basic = plan.lanes[0].suite === 'baseline'
  const focused = !screening && (gpqa || tasks)
  const choices = [...plans, ...[baseline, unsloth].filter((next) =>
    !plans.some((p) => p.id === next.id && p.revision === next.revision),
  )]
  const names = locked ? {
    ...armNames(t),
    Original: 'UD-IQ3_XXS', H1: t('Contrasto','Contrast'),
    H2: t('Amplificazione','Amplification'), H3: t('Miscela','Blend'),
    ...(future && {
      H39: t('Ripristino dopo H37', 'Restore after H37'),
      'H39.1': t('Ripristino dopo H29', 'Restore after H29'),
      'H37-M': t('H37 · blocco seconda chiusura', 'H37 · mask second close'),
      'H29-M': t('H29 · blocco seconda chiusura', 'H29 · mask second close'),
    }),
  } : ud ? { Original: 'UD-IQ3_XXS' } : armNames(t)
  const scope = page !== 'baseline' && plan.lanes.find((l) => laneLink(l.suite) === page)?.suite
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
  const selected =
    subset.find((j) => j.index === pin) ?? current ?? held ?? last ?? progress.next?.job ?? subset[0]
  const onPick = (job) => {
    pick(job.index)
    if (scope && scope !== job.suite) window.location.hash = link(laneLink(job.suite))
  }
  const onFollow = () => {
    if (focused) showPanel('reasoning')
    if (page === 'baseline') pick(null)
    else go(focused ? gpqaHome : 'plans')
  }
  const live = ['running', 'power', 'preparing', 'checking'].includes(feed?.state)
  const title = future ? t('Future · Dopo la prima chiusura','Future · After the first close')
    : followup ? t('Coq · Originale a 128K', 'Coq · Original at 128K')
    : tasks ? t('Matematica e coding','Math and coding')
    : study ? (plan.revision === 1 ? t('Primo confronto','First comparison') : t('Selezione GPQA','GPQA selection'))
    : gpqa ? t('Originale · GPQA', 'Original · GPQA')
    : basic ? t('Originale · 12 domande', 'Original · 12 questions')
    : scope ? suiteLabel(scope, t) : t('Piano e live', 'Plan and live')
  const checking = import.meta.env.DEV && !loaded && !error
  const status = linked && feed?.state === 'complete' ? 'preparing' : error
    ? 'unavailable'
    : checking
      ? 'checking'
      : (feed?.state ?? (pending ? 'preparing' : 'planned'))
  const follow = feed?.state === 'running' && feed.current && (pin != null || scope) ? onFollow : null
  const laneStatus = laneState(progress, status)
  const budget = plan.version === 6
  const activePanel = panel ?? (budget && !live && (!scope || laneStatus === 'complete') ? 'budget'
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
    : null
  const shared = {
    lang,
    plan,
    jobs: scope && (study || plan.variants.length === 1) && plan.lanes.every((l) => l.caps.length === 1) ? subset : list,
    feed,
    selected,
    onPick,
    onFollow,
    following: !scope && pin == null,
    visit,
    names,
  }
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
      <WorkspaceNav t={t} section={sectionOf(page)} gpqaWorker={gpqaWorker} />
      <div className="hmMain">
        {screening ? (<>
          <div className="bxTop"><ScreenSelector t={t} run="gpqa" go={go} /></div>
          <Suspense fallback={<p role="status">{t('Caricamento…','Loading…')}</p>}>
            <Screening lang={lang} plan={plan} seed={seedId} />
          </Suspense>
        </>) : <>
        <div className="bxTop">
          {gpqa ? <ScreenSelector t={t} run={gpqaHome} scope={scope} go={go} /> :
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
          {import.meta.env.DEV && feed?.state !== 'complete' && (!locked || live) ? (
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
          ) : (
            <button className="hmBtn" onClick={() => open('tests')}>
              <CalendarDays />
              {t('Vedi i test', 'View tests')}
            </button>
          )}
        </div>
        {study && !future && linked && queue.state === 'waiting' && <p className="hmEmpty">
          {t('Le prime 124 prove sono condivise con il primo confronto.', 'The first 124 trials are shared with the first comparison.')}
        </p>}
        {locked && !future && ['stale','review','unavailable'].includes(queue.state) && <p role="alert">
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
            analysis: future || study || (gpqa && feed?.state === 'complete'), pilot: focused && plan.variants.length === 1,
            budget: budget && <OfficialBudget {...shared} scope={scope} />,
          } : null}
          kicker={ud ? 'QWEN4 UD-IQ3_XXS  /  HIGH' : undefined}
          subtitle={
            future ? t('H39 e H39.1 ripristinano il punteggio di chiusura originale. Il confronto include cinque controlli.',
              'H39 and H39.1 restore the original stop score. The comparison includes five controls.')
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
            scope && laneStatus === 'partial'
              ? t('Parziale', 'Partial')
              : (future || followup) && status === 'planned' && import.meta.env.DEV
                ? t('In attesa del via','Awaiting approval') : runStatus(scope ? laneStatus : status, t)
          }
          live={live && status === 'running' && (!scope || !!current)}
          count={checking || (error && !feed) || (focused && !import.meta.env.DEV) ? null : progress.done}
          total={subset.length}
          caption={
            <>
              <span>{t('Prove valutate', 'Graded trials')}</span>
              <span>
                {scope
                  ? t('Piano', 'Plan') +
                    ' · ' +
                    (checking || (error && !feed) || (focused && !import.meta.env.DEV) ? '—' : graded.length) +
                    '/' +
                    list.length
                  : feed?.updated
                    ? new Date(feed.updated).toLocaleTimeString(t('it-IT', 'en-GB'))
                    : t('Intero piano', 'Whole plan')}
              </span>
            </>
          }
          participants={
            <>
              <Workline
                focused={focused}
                status={status}
                visit={visit}
                lang={lang}
                plan={plan}
                jobs={list}
                feed={feed}
                scope={scope}
                go={(target) => go(focused ? (target === 'live' ? gpqaHome : laneLink(target)) : target === 'live' ? 'plans' : target)}
                onPick={onPick}
                unavailable={checking || error || feed?.state === 'stale' || (focused && !import.meta.env.DEV)}
              />
              {!focused && <Participants plan={plan} names={names} t={t}
                edit={basic ? tests : () => open('plan')} ideas={() => open('ideas')} />}
            </>
          }
          resources={
            import.meta.env.DEV ? (
              <ResourceStrip lang={lang} pilot={{ current: feed?.state === 'running' ? feed.current : null, context: gpqa && (study || plan.revision === 2) ? 6144 : ud ? metal.window : plan.context + plan.turnCap }} />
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
          reasoning={
            <Reasoning
              {...shared}
              plan={source}
              key={
                selected.index + '-' + (feed?.current?.index === selected.index ? feed.current.tag : 'stored')
              }
              tests={tests}
            />
          }
          questions={<RunQuestions {...shared} missingResults={missingResults} />}
          ranking={<RunRanking {...shared} missingResults={missingResults} />}
          analysis={<>
            {gpqa && <OriginalHealth cells={progress.cells.filter(c => c.job.variant === 'Original')} t={t} fmt={fmt} />}
            {study && scope && !future && <p className="hmEmpty">{t('La selezione tiene conto di entrambi i gruppi.', 'Selection considers both panels.')}</p>}
            {future ? <FuturePairs lang={lang} feed={feed} scope={scope} /> :
              study ? <UdStudy lang={lang} feed={feed} planVersion={plan} /> :
              <div className="udStudy"><ChoiceReview original lang={lang} /></div>}
            {study && queue.research && <Development t={t} progress={queue.research} />}
          </>}
          plan={<>
            {future ? <FuturePlan t={t} /> :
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
        <Tests {...shared} close={close} />
      ) : modal === 'review' || modal === 'pause' ? (
        <Review {...shared} plan={source} close={close} refresh={refresh} pause={modal === 'pause'} />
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
  const queue = useCampaign()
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
  if (!queue) return <p role="status">…</p>
  if (section === 'home/live') return <>
    <UltimaTips key={section} />
    <BenchOverview lang={lang} queue={queue} saved={planForSection(repo, 'home/live')} blocked={blocked} />
  </>
  if (section.split('/')[1] === 'decisions') return <Suspense fallback={<p role="status">…</p>}>
    <Decisions lang={lang} selected={section.split('/')[2]} />
  </Suspense>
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
        key={plan.digest}
        plan={plan}
        plans={repo.plans}
        save={save}
        blocked={blocked || problem}
      />
    </>
  )
}
