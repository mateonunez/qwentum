import { lazy, Suspense, useState, useEffect, useMemo } from 'react'
import {
  Activity,
  ArrowUpRight,
  Braces,
  CalendarDays,
  BookOpen,
  LibraryBig,
  CircleCheck,
  FolderGit2,
  FlaskConical,
  Radar,
  Pause,
  Plus,
  ShieldCheck,
  Sigma,
  SlidersHorizontal,
} from 'lucide-react'
import ResourceStrip from '../ResourceStrip'
import Reasoning from './BenchReasoning.jsx'
import { localRead } from '../unifiedView.js'
import { transferNames } from '../transfer.js'
import { locale } from '../Confirmation'
import UltimaTips from '../UltimaTips.jsx'
import '../unified.css'
import '../live-layout.css'
import RunBoard, { jump } from './RunBoard'
import { Workline, SummaryDownload, ReceiptCosts, Capacity } from './RunOverview'
import { scheduleSummary, cutoffs } from './runReport.js'
import { RunQuestions, RunRanking } from './RunResults.jsx'
import { Editor, Review, Tests } from './BenchEditor'
import { jobs } from './contracts.js'
import { armNames } from './variants.js'
import {
  addPlan,
  participants,
  storeKey,
  restore,
  fallback,
  arm,
  shortCap,
  fresh,
  runStatus,
  suiteKind,
} from './benchWorkspace.js'
import './home.css'
import './bench.css'

const Screening = lazy(() => import('./GpqaScreen.jsx'))

function useRun(plan) {
  const [record, set] = useState(null)
  const [cycle, update] = useState(0)
  const [request, requested] = useState(null)
  const digest = plan.digest
  useEffect(() => {
    if (!import.meta.env.DEV) return
    let timer,
      reading = false
    const req = new AbortController()
    async function read() {
      if (reading || req.signal.aborted) return
      reading = true
      try {
        const { live, pending, failed, other, gpqaWorker } = await localRead('bench/' + digest, req.signal)
        if (req.signal.aborted) return
        const feed = fresh(live, digest)
        set({ digest, feed, pending, failed, other, gpqaWorker, loaded: true })
        requested((prev) =>
          prev &&
          (Date.now() - prev.at > 30000 ||
            (prev.pause ? feed?.state === 'paused' : pending || feed?.state === 'running'))
            ? null
            : prev,
        )
      } catch {
        if (req.signal.aborted) return
        set((prev) => ({
          digest,
          error: true,
          feed: prev?.digest === digest && prev.feed ? { ...prev.feed, state: 'stale', current: null } : null,
        }))
      } finally {
        reading = false
        if (!req.signal.aborted) timer = setTimeout(read, document.hidden ? 30000 : 5000)
      }
    }
    function resume() {
      if (!document.hidden) {
        clearTimeout(timer)
        read()
      }
    }
    document.addEventListener('visibilitychange', resume)
    read()
    return () => {
      req.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [digest, cycle])
  const refresh = (pause) => {
    requested({ pause, at: Date.now() })
    update((c) => c + 1)
  }
  return { ...(record?.digest === digest ? record : {}), refresh, request }
}

function Schedule({ lang: { t, fmt }, jobs, plan, feed, onPick, selected, configure, scope }) {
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
          {scope && ' · ' + transferNames[scope]}
        </h2>
        <button className="hmBtn" onClick={configure}>
          <SlidersHorizontal />
          {t('Configura', 'Configure')}
        </button>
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
                jump('home-reasoning')
              }}
            >
              <span>{String(j.index + 1).padStart(2, '0')}</span>
              <b>{transferNames[j.suite]}</b>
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
      <SummaryDownload feed={feed} plan={plan} lang={{ t }} />
      <details className="hmFoot">
        <summary>{t('Impostazioni e limiti', 'Settings and limits')}</summary>
        <p>
          Qwen4-35B-A3B Compact · High · greedy · EN ·{' '}
          {t('Una prova alla volta in ambiente isolato.', 'One trial at a time in an isolated environment.')}
        </p>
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

function Board({ plan, plans, save, lang, section, blocked }) {
  const { t, fmt } = lang
  const [dialog, open] = useState(null)
  const [, page, seedId] = section.split('/')
  const screening = page === 'gpqa'
  const fromLink = page === 'propose' || page === 'compare'
  const modal = fromLink ? (page === 'propose' ? 'intake' : 'plan') : dialog
  const [pin, pick] = useState(null)
  const { feed, error, loaded, failed, pending, other, gpqaWorker, refresh, request } = useRun(plan)
  const list = useMemo(() => jobs(plan), [plan])
  const names = armNames(t)
  const scope = plan.lanes.find((l) => l.suite === page)?.suite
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
    if (scope && scope !== job.suite) window.location.hash = link(job.suite)
  }
  const onFollow = () => go('live')
  const live = ['running', 'power', 'preparing', 'checking'].includes(feed?.state)
  const title = scope ? transferNames[scope] : t('Piano e live', 'Plan and live')
  const checking = import.meta.env.DEV && !loaded && !error
  const status = error
    ? 'unavailable'
    : checking
      ? 'checking'
      : (feed?.state ?? (pending ? 'preparing' : 'planned'))
  const follow = feed?.state === 'running' && feed.current && (pin != null || scope) ? onFollow : null
  const laneStatus =
    progress.done === progress.total
      ? 'complete'
      : current || held || checking || error || !feed
        ? status
        : progress.done
          ? 'partial'
          : 'pending'
  const tests = () => open('tests')
  const shared = {
    lang,
    plan,
    jobs: scope && plan.variants.length === 1 && plan.lanes.every((l) => l.caps.length === 1) ? subset : list,
    feed,
    selected,
    onPick,
    onFollow,
    following: !scope && pin == null,
    names,
  }
  const close = () => {
    open(null)
    if (fromLink) window.location.replace(link('live'))
  }
  const otherPlan = plans.find((p) => p.digest === other)
  const unavailable = !!(error || blocked || other)
  function changePlan(next) {
    try {
      save(next)
    } catch {
      if (modal) throw Error('storage')
      return
    }
    if (!fromLink) go('live')
    close()
  }
  return (
    <div className="hmHome bxHome">
      <aside className="hmRail" aria-label="Home">
        <strong>Home</strong>
        <div role="navigation" className="hmMenu bxNavigation" aria-label="Home">
          <a href={link('live')} aria-current={!scope && !screening ? 'page' : undefined} onClick={() => pick(null)}>
            <Activity />
            {t('Piano e live', 'Plan and live')}
            {live && screening && <i className="bxActiveDot" aria-label="Live" />}
          </a>
          <a href={link('gpqa')} aria-current={screening ? 'page' : undefined}>
            <Radar />
            {t('Screening GPQA','GPQA screening')}
            {gpqaWorker && <i className="bxActiveDot" aria-label="Live" />}
          </a>
        </div>
        <div className="hmMenu bxLanes">
          <small>{screening ? t('Altri benchmark','Other benchmarks') : 'Benchmark'}</small>
          {plan.lanes.map((l) => {
            const Icon = { terminal: Sigma, deepswe: Braces, nl2repo: FolderGit2 }[l.suite]
            return (
              <a
                className="hmRailItem"
                key={l.suite}
                href={link(l.suite)}
                onClick={() => pick(null)}
                aria-current={scope === l.suite ? 'page' : undefined}
              >
                <Icon />
                <span>
                  {transferNames[l.suite]}
                  <em>
                    {graded.filter((r) => r.suite === l.suite).length}/
                    {list.filter((j) => j.suite === l.suite).length} · {l.caps.map(shortCap).join(' / ')}
                  </em>
                </span>
              </a>
            )
          })}
        </div>
        <div className="hmMenu bxVersions">
          <small>{screening ? t('Piano di trasferimento','Transfer plan') : t('Nel piano', 'In this plan')}</small>
          {plan.variants.map((id) => (
            <a key={id} href={'#hypotheses/' + id + t('/it', '/en')}>
              <span>
                {arm(id, t)}
                <em>{names[id]}</em>
              </span>
              <ArrowUpRight />
            </a>
          ))}
        </div>
        <div className="hmMenu bxStudy">
          <small>{t('Ricerca', 'Research')}</small>
          <a
            href={'#hypotheses/research' + t('/it', '/en')}
            aria-label={t('Studi e fonti', 'Papers & sources')}
            title={t('Studi e fonti', 'Papers & sources')}
          >
            <LibraryBig />
            <span>{t('Studi e fonti', 'Papers & sources')}</span>
          </a>
          {!screening && <a className="hmBtn" href={link('gpqa/create')}>
            <FlaskConical />
            <span>{t('Nuova ipotesi', 'New hypothesis')}</span>
          </a>}
          <button
            className="hmBtn"
            onClick={() => screening ? go('propose') : open('intake')}
            aria-label={t('Nuova proposta', 'New proposal')}
          >
            <Plus />
            <span>{t('Nuova proposta', 'New proposal')}</span>
          </button>
        </div>
      </aside>
      <div className="hmMain">
        {screening ? (
          <Suspense fallback={<p role="status">{t('Caricamento…','Loading…')}</p>}>
            <Screening lang={lang} plan={plan} seed={seedId} />
          </Suspense>
        ) : <>
        <div className="bxTop">
          {plans.length > 1 ? (
            <select
              aria-label={t('Piano', 'Plan')}
              value={plan.digest}
              onChange={(e) => changePlan(plans.find((p) => p.digest === e.target.value))}
            >
              {plans.map((p) => (
                <option key={p.digest} value={p.digest}>
                  {p.id} · r{p.revision}
                </option>
              ))}
            </select>
          ) : (
            <button className="hmBtn" onClick={() => open('plan')} title={t('Configura piano','Configure plan')} aria-label={t('Configura piano','Configure plan')+' · '+plan.id+' · r'+plan.revision}>
              <SlidersHorizontal /> {plan.id} · r{plan.revision}
            </button>
          )}
          {plans.length>1&&<button className="hmBtn bxEditPlan" onClick={()=>open('plan')} aria-label={t('Configura piano','Configure plan')}><SlidersHorizontal /></button>}
          <span>
            {plan.mode === 'pilot' ? t('Pilota budget', 'Budget pilot') : t('Confronto', 'Comparison')} ·{' '}
            {plan.lanes.length} benchmark{t('', plan.lanes.length > 1 ? 's' : '')}
          </span>
          {import.meta.env.DEV && feed?.state !== 'complete' ? (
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
              {t('Vedi prove', 'View tests')}
            </button>
          )}
        </div>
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
          subtitle={
            scope
              ? suiteKind(scope, t) +
                ' · ' +
                plan.lanes
                  .find((l) => l.suite === scope)
                  .caps.map((n) => fmt(n))
                  .join(' / ') +
                ' tok'
              : plan.mode === 'pilot'
                ? t(
                    'Calibrazione locale dei budget · un tentativo per configurazione',
                    'Local budget calibration · one attempt per configuration',
                  )
                : t(
                    'Confronto esplorativo · stesse prove e stessi budget',
                    'Exploratory comparison · matched tasks and budgets',
                  )
          }
          status={
            scope && laneStatus === 'partial'
              ? t('Parziale', 'Partial')
              : runStatus(scope ? laneStatus : status, t)
          }
          live={live && status === 'running' && (!scope || !!current)}
          count={checking || (error && !feed) ? null : progress.done}
          total={subset.length}
          caption={
            <>
              <span>{t('Prove valutate', 'Graded trials')}</span>
              <span>
                {scope
                  ? t('Piano', 'Plan') +
                    ' · ' +
                    (checking || (error && !feed) ? '—' : graded.length) +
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
                lang={lang}
                plan={plan}
                jobs={list}
                feed={feed}
                scope={scope}
                go={go}
                onPick={onPick}
                unavailable={checking || error || feed?.state === 'stale'}
              />
              <Participants
                plan={plan}
                names={names}
                t={t}
                edit={() => open('plan')}
                ideas={() => open('ideas')}
              />
            </>
          }
          resources={
            import.meta.env.DEV ? (
              <ResourceStrip lang={lang} pilot={{ ...feed, context: plan.context + plan.turnCap }} />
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
          viewTests={import.meta.env.DEV ? tests : undefined}
          reasoning={
            <Reasoning
              {...shared}
              key={
                selected.index + '-' + (feed?.current?.index === selected.index ? feed.current.tag : 'stored')
              }
              tests={tests}
            />
          }
          questions={<RunQuestions {...shared} />}
          ranking={<RunRanking {...shared} />}
          plan={
            <Schedule
              key={plan.digest + '-' + (scope || 'all')}
              {...shared}
              jobs={subset}
              scope={scope}
              configure={() => open('plan')}
            />
          }
        />
        </>}
      </div>
      {modal === 'tests' ? (
        <Tests {...shared} close={close} />
      ) : modal === 'review' || modal === 'pause' ? (
        <Review {...shared} close={close} refresh={refresh} pause={modal === 'pause'} />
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
  const plan = repo.plans.find((p) => p.digest === repo.active)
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
