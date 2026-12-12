import { useState } from 'react'
import { Activity, ArrowUpRight, Check, ChevronDown, CirclePause, ListChecks, Rows3 } from 'lucide-react'
import { Cases, locale } from './Confirmation'
import { compareQuestions, liveCases } from './confirmationStats'
import LiveTotal from './LiveTotal'
import useReport from './useReport'
import useTabPreference from './useTabPreference'
import plan from '../benchmark/unified-plan.json'
import TestCatalog from './TestCatalog'
import { laneLabels as labels, questionPrefix as prefix } from './unifiedView'
import { families } from './unifiedGroups'
import './unified.css'

const { arms, lanes, generations } = plan
const count = (panel) => panel.arms.reduce((n, a) => n + a.rows.filter(Boolean).length, 0)
const questionCount = lanes.reduce((sum, l) => sum + l.ids.length, 0)
const stages = (t) => ({
  H4: t('Calibrazione H4', 'H4 calibration'),
  verify: t('Verifica dei pesi Q8', 'Checking Q8 weights'),
  states: t('H6 · Stati interni', 'H6 · Hidden states'),
  labels: t('H6 e H11 · Chiusure forzate', 'H6 and H11 · Forced stops'),
  fit: t('H6, H7, H11, H12 · Calibrazione', 'H6, H7, H11, H12 · Calibration'),
  layers: t('H8 · Misure per strato', 'H8 · Layer probes'),
  gate: t('H9 · Verifica indipendente', 'H9 · Independent gate'),
  score: t('Generazioni', 'Generations'),
  complete: t('Completato', 'Complete'),
})

function Coverage({ lang, data, h4, index, select }) {
  const { t } = lang
  const [detail, setDetail] = useState(null)
  const [expand, setExpand] = useState(false)
  const [mode, setMode] = useState('all')
  const groups = families(t)
  const available = groups.filter(
    (g) =>
      mode === 'all' ||
      (mode === 'dynamic'
        ? g.items.some(([n]) => plan.dynamic.includes(n))
        : g.items.some(([n]) => !plan.dynamic.includes(n))),
  )
  const progress = (items, i) => {
    const panel = data.panels[i]
    const done = items.reduce(
      (sum, [name]) => sum + panel.arms[arms.indexOf(name)].rows.filter(Boolean).length,
      0,
    )
    const active =
      panel.active != null &&
      items.some(([name]) => name === arms[panel.active]) &&
      ['running', 'starting'].includes(panel.status)
    const total = items.length * panel.n
    return (
      <td key={i} className={index === i ? 'uFocusCell' : ''}>
        <button
          type="button"
          className={'uCell ' + (active ? 'active' : done === total ? 'complete' : '')}
          onClick={() => select(i)}
          aria-label={items.map((a) => a[0]).join(', ') + ' · ' + labels(t)[i] + ' · ' + done + '/' + total}
        >
          {done === total ? <Check /> : active ? <Activity /> : <span />}
          {done}/{total}
        </button>
      </td>
    )
  }
  return (
    <section className="panel uCoverage">
      <div className="row">
        <h2>
          <Rows3 />
          {t('Ipotesi e controlli', 'Hypotheses and controls')}
        </h2>
        <div className="overallTools">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            aria-label={t('Tipo di intervento', 'Intervention type')}
          >
            <option value="all">
              {t('Tutte le versioni', 'All versions')} · {arms.length}
            </option>
            <option value="static">
              {t('Pesi statici', 'Static weights')} · {arms.length - plan.dynamic.length}
            </option>
            <option value="dynamic">
              {t('Adattive', 'Adaptive')} · {plan.dynamic.length}
            </option>
          </select>
          <button
            className="uLink"
            onClick={() => {
              setExpand(!expand)
              setDetail(null)
            }}
            aria-expanded={expand}
          >
            {expand ? t('Raggruppa', 'Group rows') : t('Mostra varianti', 'Show variants')}
          </button>
        </div>
      </div>
      <p>
        {t(
          'Ogni cella indica le generazioni completate sul totale previsto. Apri una famiglia per vedere i singoli metodi.',
          'Each cell shows completed generations out of those planned. Expand a family to see its methods.',
        )}
      </p>
      <div className="tableBox">
        <table className="uMatrix">
          <thead>
            <tr>
              <th>{t('Famiglia', 'Family')}</th>
              <th>{t('Metodo', 'Method')}</th>
              <th>{t('Versioni', 'Versions')}</th>
              {labels(t).map((s, i) => (
                <th className={index === i ? 'uFocusCell' : ''} key={s}>
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          {available.map(({ id, title, items: all }) => {
            const items = all.filter(
              ([n]) => mode === 'all' || (mode === 'dynamic') === plan.dynamic.includes(n),
            )
            const open = expand ? detail !== id : detail === id
            return (
              <tbody key={id}>
                <tr>
                  <th scope="row">
                    <button onClick={() => setDetail(detail === id ? null : id)} aria-expanded={open}>
                      <ChevronDown />
                      {id}
                    </button>
                  </th>
                  <td>
                    {title}
                    {id === 'H4' && h4?.status === 'running' && (
                      <span className="uDot" title={stages(t).H4} />
                    )}
                  </td>
                  <td>{items.length}</td>
                  {lanes.map((_, i) => progress(items, i))}
                </tr>
                {open &&
                  items.map(([name, about]) => (
                    <tr key={name} className="uVariant">
                      <th scope="row">{name === 'Original' ? lang.names[0] : name}</th>
                      <td colSpan="2">
                        {about}
                        {name === 'H9' && data.audit?.H9?.selected === false
                          ? t(' · Originale mantenuto', ' · Kept original')
                          : ''}
                      </td>
                      {lanes.map((_, i) => progress([[name, about]], i))}
                    </tr>
                  ))}
              </tbody>
            )
          })}
        </table>
      </div>
    </section>
  )
}

function usePilot() {
  const [math, mError] = useReport('/dimension-ultima-cycle-math.json')
  const [python, pError] = useReport('/dimension-ultima-cycle-python.json')
  if (!math || !python) return [null, mError || pError]
  const panels = [math, python]
  return [
    {
      panels,
      names: math.arms.map((a) => (a.name === 'timer' ? 'Timer' : a.name)),
      lanes: panels.map((p, i) => ({ ids: p.ids, name: lanes[i + 2].name, calibration: [] })),
      pilot: true,
    },
    false,
  ]
}

function Ranking({ lang, data, index }) {
  const { t } = lang
  const [single, choose] = useTabPreference('unified.selectedOnly', false, (v) => typeof v === 'boolean')
  const title = labels(t)[index]
  return (
    <LiveTotal
      lang={lang}
      names={arms}
      panels={single ? [data.panels[index]] : data.panels}
      lanes={single ? [lanes[index]] : lanes}
      title={
        single ? t('Classifica', 'Ranking') + ' · ' + title : t('Classifica complessiva', 'Overall ranking')
      }
      control={
        <select
          aria-label={t('Gruppo in classifica', 'Ranking scope')}
          value={single ? 'lane' : 'all'}
          onChange={(e) => choose(e.target.value === 'lane')}
        >
          <option value="all">{t('Tutte le lane', 'All panels')}</option>
          <option value="lane">{title}</option>
        </select>
      }
    />
  )
}

export function PilotHistory({ english }) {
  const lang = locale(english)
  const { t } = lang
  const [pilot, error] = usePilot()
  const [which, choose] = useState(0)
  if (!pilot)
    return (
      <p role="status">
        {error ? t('Storico non disponibile', 'History unavailable') : t('Caricamento…', 'Loading…')}
      </p>
    )
  const { panels } = pilot
  return (
    <div className="benchmark confirmation research uUnified">
      <h1>{t('Pilota H10 · 80 generazioni', 'H10 pilot · 80 generations')}</h1>
      <p>
        {t(
          'H10 ha prodotto le stesse 16 sequenze di H1. Queste misure sono escluse dal nuovo confronto.',
          'H10 produced the same 16 sequences as H1. These measurements are excluded from the new comparison.',
        )}
      </p>
      <LiveTotal {...pilot} lang={lang} title={t('Pilota completato', 'Completed pilot')} />
      <div className="rChoices">
        {labels(t)
          .slice(2)
          .map((s, i) => (
            <button key={i} onClick={() => choose(i)} aria-pressed={i === which}>
              {s}
            </button>
          ))}
      </div>
      <Questions key={which} lang={lang} panel={panels[which]} index={which + 2} scope="pilot" />
    </div>
  )
}

function Questions({ panel, lang, index, scope = 'unified' }) {
  const { t, fmt } = lang
  const [showAll, setAll] = useState(false)
  const visible = panel.arms.filter(
    (a, i) => showAll || i === 0 || i === panel.active || a.rows.some(Boolean),
  )
  const names = visible.map((a) => (a.name === 'Original' ? lang.names[0] : a.name))
  const all = compareQuestions({ ids: panel.ids, arms: visible })
  const h10 = visible.findIndex((a) => a.name === 'H10')
  return (
    <>
      {panel.arms.some((a) => !a.rows.some(Boolean)) && (
        <button className="uLink uAll" onClick={() => setAll(!showAll)}>
          {showAll
            ? t('Nascondi versioni in attesa', 'Hide pending versions')
            : t('Includi versioni in attesa', 'Include pending versions')}
        </button>
      )}
      <Cases
        cases={liveCases(all.cases)}
        lang={{ ...lang, names }}
        prefix={prefix[index]}
        scope={scope + '.' + index}
        followId={['starting', 'running'].includes(panel.status) ? panel.ids[panel.item] : null}
        renderExtra={(q) => {
          const r = q.rows[h10]
          if (!r) return null
          return (
            <p className="rNote">
              H10 → H{r.selected} ·{' '}
              {r.proposal == null
                ? t('H1 per prima', 'H1 first')
                : 't ' +
                  r.proposal +
                  ' · ' +
                  (r.signal
                    ? 'ρ ' + fmt(r.signal.r, 3) + ' · τ ' + r.signal.lag
                    : t('Storia insufficiente', 'Insufficient history'))}
            </p>
          )
        }}
      />
    </>
  )
}

function LivePlan({ lang, data, h4, index, active, select, pinned, done }) {
  const { t, fmt } = lang
  const titles = labels(t)
  const live = data.panels[active]
  const calibrating =
    data.status === 'calibrating' || (data.status === 'interrupted' && data.stage !== 'score')
  const panel = data.panels[index]
  const [showCoverage, setCoverage] = useState(false)
  const testUrl = '#ultima/tests/' + panel.name + t('/it', '/en')
  return (
    <>
      <section className="panel rBoard">
        <div className="row uHeading">
          <h2>
            <ListChecks />
            {t('Piano di confronto', 'Comparison plan')}
          </h2>
          <span>
            {arms.length} {t('versioni', 'versions')} × {questionCount} {t('domande', 'questions')}
          </span>
          <span className="uCount">
            <b>{fmt(done)}</b> / {fmt(generations)} {t('generazioni', 'generations')}
          </span>
        </div>
        <progress
          className="uTrack"
          aria-label={t('Generazioni valutate', 'Graded generations')}
          value={done}
          max={generations}
        />
        {(calibrating || live) && (
          <div className="uPhase" role="status">
            {calibrating ? (
              <span>
                {stages(t)[data.stage]} · {fmt(data.done ?? 0)}/{fmt(data.total ?? 0)}
              </span>
            ) : (
              <span className="gain">
                <Activity /> {titles[active]} · {arms[live.active]} · {prefix[active]}
                {live.ids[live.item]} · {fmt(live.generated)} / {fmt(live.budget)} token{t('', 's')}
              </span>
            )}
          </div>
        )}
        <div className="rLanes">
          {lanes.map((l, i) => {
            const p = data.panels[i]
            const n = count(p),
              total = arms.length * l.ids.length
            return (
              <button key={l.name} aria-pressed={i === index} onClick={() => select(i)}>
                <strong>
                  {titles[i]}
                  {active === i && <Activity size={15} />}
                </strong>
                <span>
                  {l.ids.length} {t('domande', 'questions')} · {fmt(l.budget)} token{t('', 's')}
                </span>
                <small>
                  {p.status === 'complete' ? <Check /> : i === active ? <Activity /> : <CirclePause />}
                  {i === active
                    ? 'Live'
                    : p.status === 'complete'
                      ? t('Completato', 'Complete')
                      : p.status === 'interrupted'
                        ? t('Interrotto', 'Interrupted')
                        : t('In attesa', 'Pending')}{' '}
                  <b>
                    {n}/{total}
                  </b>
                </small>
              </button>
            )
          })}
        </div>
        <div className="uPanelFoot">
          <button className="uLink" onClick={() => select(null)} aria-pressed={pinned === null}>
            <Activity />
            {pinned === null ? t('Segui live · attivo', 'Following live') : t('Segui live', 'Follow live')}
          </button>
          <a href={testUrl}>
            {t('Vedi i test', 'View tests')} · {titles[index]} <ArrowUpRight />
          </a>
        </div>
      </section>
      <Ranking lang={lang} index={index} data={data} />
      {(count(panel) > 0 || active === index) && (
        <Questions key={index} lang={lang} index={index} panel={panel} />
      )}
      <button
        className="uLink uToggle"
        aria-expanded={showCoverage}
        onClick={() => setCoverage(!showCoverage)}
      >
        <Rows3 />
        {t('Ipotesi e controlli', 'Hypotheses and controls')} · {arms.length}
        <ChevronDown />
      </button>
      {showCoverage && <Coverage lang={lang} data={data} h4={h4} index={index} select={select} />}
    </>
  )
}

export default function UnifiedBoard({ lang, tests, lane, data, error, resources }) {
  const { t } = lang
  const [spectral, missing] = useReport('/spectral.json', 5000)
  const [pinned, select] = useTabPreference(
    'unified.lane',
    null,
    (i) => i == null || (Number.isInteger(i) && i >= 0 && i < lanes.length),
  )
  const active = data?.panels.findIndex((p) => ['starting', 'running'].includes(p.status)) ?? -1
  const last = data?.panels.findLastIndex((p) => ['complete', 'interrupted'].includes(p.status)) ?? -1
  const index = pinned ?? (active === -1 ? Math.max(0, last) : active)
  const h4 = spectral?.plan === plan.spectral ? spectral : null
  const queued = data?.status === 'queued'
  const interrupted = data?.status === 'interrupted'
  const complete = data?.status === 'complete'
  const requested = lanes.findIndex((l) => l.name === lane)
  return (
    <div className="benchmark confirmation research uUnified">
      <div className="headline">
        <div>
          <h1>
            Ultima{' '}
            <span>
              ·{' '}
              {tests
                ? t('Test per lane', 'Tests by panel')
                : t('Piano e risultati live', 'Plan and live results')}
            </span>
          </h1>
          <p>
            Qwen4 Compact · High · {t('Prompt in inglese', 'English prompts')} · Greedy ·{' '}
            {t('Aggiornamento ogni 5 s', 'Updates every 5 s')}
          </p>
        </div>
        {data && (
          <span className={'uState' + (queued ? ' review' : interrupted || error ? ' stop' : '')}>
            {complete ? <Check /> : queued || interrupted || error ? <CirclePause /> : <Activity />}
            {error
              ? t('Ultimi dati disponibili', 'Last known data')
              : queued
                ? t('In attesa di revisione', 'Awaiting review')
                : interrupted
                  ? t('Interrotto', 'Interrupted')
                  : data.status === 'running'
                    ? t('In esecuzione', 'Running')
                    : complete
                      ? t('Completato', 'Complete')
                      : t('Calibrazione', 'Calibration')}
          </span>
        )}
      </div>
      {resources}
      {(error || missing || interrupted) && (
        <p className="uWarning" role="status">
          {error
            ? t('Aggiornamento del piano non disponibile.', 'Plan update unavailable.')
            : interrupted
              ? data.error === 'MemoryError'
                ? t('Stop per pressione memoria critica.', 'Stopped due to critical memory pressure.')
                : t('Esecuzione interrotta.', 'Run interrupted.')
              : t('Dati H4 non disponibili.', 'H4 data unavailable.')}
        </p>
      )}
      {tests ? (
        <TestCatalog lang={lang} index={requested < 0 ? index : requested} data={data} h4={h4} />
      ) : data ? (
        <LivePlan
          lang={lang}
          data={data}
          h4={h4}
          index={index}
          active={active}
          select={select}
          pinned={pinned}
          done={data.panels.reduce((s, p) => s + count(p), 0)}
        />
      ) : (
        !error && <p role="status">{t('Caricamento…', 'Loading…')}</p>
      )}
    </div>
  )
}
