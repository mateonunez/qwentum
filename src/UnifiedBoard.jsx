import FinalPanel from './FinalPanel.jsx'
import TemporalPanel from './TemporalPanel.jsx'
import { finalFamilies, finalDecoders } from './finalGpqa.js'
import H33Panel from './H33Panel.jsx'
import FocusPlan from './FocusPlan.jsx'
import { pairedShort } from './gpqaFocus.js'
import { decoders, decoderMethods } from './h33Lane.js'
import { useState } from 'react'
import { Activity, ArrowUpRight, Check, ChevronDown, CirclePause, ListChecks, Rows3 } from 'lucide-react'
import { Cases, locale } from './Confirmation'
import { compareQuestions, liveCases } from './confirmationStats'
import LiveTotal from './LiveTotal'
import useReport from './useReport'
import useTabPreference from './useTabPreference'
import plan from '../benchmark/unified-plan.json'
import TestCatalog from './TestCatalog'
import { pilotCaps, pilotCount, transferCount, transferGroups, transferLabel } from './transfer.js'
import ReasoningLive from './ReasoningLive'
import ShortBlock from './ShortBlock.jsx'
import { extendedShort, pausedBeforeLong } from './shortExtension.js'
import { promotedNames } from './longExtension.js'
import { laneLabels as labels, questionPrefix as prefix, sequencePairs } from './unifiedView'
import { families } from './unifiedGroups'
import { shortFamilies } from './shortFamilies.js'
import { hint } from './UltimaTips.jsx'
import './unified.css'
import './live-layout.css'

const { arms, lanes } = plan
const count = (panel) => panel.arms.reduce((n, a) => n + a.rows.filter(Boolean).length, 0)
const questionCount = lanes.slice(0, 2).reduce((sum, l) => sum + l.ids.length, 0)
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

function Coverage({ lang, data, h4, index, select, extended }) {
  const { t } = lang
  const [detail, setDetail] = useState(null)
  const [expand, setExpand] = useState(false)
  const [mode, setMode] = useState('all')
  const short = extended ?? data.panels[0]
  const dynamic = [
    ...plan.dynamic,
    ...[...decoders, ...finalDecoders].filter((n) => short.arms.some((a) => a.name === n)),
  ]
  const groups = [
    ...families(t),
    ...shortFamilies(t).filter((g) => g.items.every(([n]) => short.arms.some((a) => a.name === n))),
    ...(short.final ? finalFamilies(t) : []),
    ...(short.decoder
      ? [
          {
            id: 'H33',
            title: t('Memoria delle alternative', 'Alternative memory'),
            items: Object.entries(decoderMethods(t)),
          },
        ]
      : []),
  ]
  const available = groups.filter(
    (g) =>
      mode === 'all' ||
      (mode === 'dynamic'
        ? g.items.some(([n]) => dynamic.includes(n))
        : g.items.some(([n]) => !dynamic.includes(n))),
  )
  const progress = (items, i) => {
    if (i > 1)
      return (
        <td key={i} aria-label={t('Da selezionare', 'Selection pending')}>
          —
        </td>
      )
    const panel = i === 0 ? short : data.panels[i]
    const versions = panel.arms.filter((a) => items.some(([n]) => n === a.name))
    if (!versions.length)
      return (
        <td key={i} aria-label={t('Fuori piano', 'Not scheduled')}>
          —
        </td>
      )
    const done = count({ arms: versions })
    const active =
      panel.active != null &&
      versions.includes(panel.arms[panel.active]) &&
      ['running', 'starting'].includes(panel.status)
    const total = versions.length * panel.n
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
              {t('Tutte le versioni', 'All versions')} · {short.arms.length}
            </option>
            <option value="static">
              {t('Pesi statici', 'Static weights')} · {short.arms.length - dynamic.length}
            </option>
            <option value="dynamic">
              {t('Adattive', 'Adaptive')} · {dynamic.length}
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
            const items = all.filter(([n]) => mode === 'all' || (mode === 'dynamic') === dynamic.includes(n))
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
                      <th scope="row">
                        <span {...hint(t, name, name)}>{name === 'Original' ? lang.names[0] : name}</span>
                      </th>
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

function Ranking({ lang, data, index, extended, showExtra, setExtra }) {
  const { t } = lang
  const [overall, choose] = useTabPreference('gpqa.overall', false, (v) => typeof v === 'boolean')
  const both = pairedShort(extended, data.panels[1])
  const combined = index < 2 && overall && both
  const panel = showExtra ? extended : data.panels[index]
  const panels = combined ? [both, data.panels[1]] : [panel]
  const title = labels(t)[index]
  return (
    <LiveTotal
      key={panels[0].arms.length + '-' + panels.length}
      pacingChange={combined || index === 1 ? data.pacingChange : null}
      lang={lang}
      names={panels[0].arms.map((a) => a.name)}
      panels={panels}
      lanes={combined ? lanes.slice(0, 2) : [lanes[index]]}
      panelTitles={combined ? labels(t).slice(0, 2) : [title]}
      title={
        combined
          ? t('Classifica complessiva GPQA', 'Overall GPQA ranking')
          : t('Classifica', 'Ranking') + ' · ' + title
      }
      control={
        <select
          aria-label={t('Gruppo in classifica', 'Ranking scope')}
          value={combined ? 'all' : showExtra ? 'extended' : 'lane'}
          onChange={(e) => {
            if (index === 0) setExtra(e.target.value !== 'lane')
            choose(e.target.value === 'all')
          }}
        >
          {index === 0 && extended && (
            <option value="extended">
              {title} · {extended.arms.length}
            </option>
          )}
          <option value="lane">
            {title} · {data.panels[index].arms.length}
          </option>
          {both && (
            <option value="all">
              {t('Entrambe le GPQA', 'Both GPQA panels')} · {both.arms.length}
            </option>
          )}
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
  const live = ['starting', 'running'].includes(panel.status)
  const pending = panel.arms.filter((a, i) => i > 0 && i !== panel.active && !a.rows.some(Boolean)).length
  const inspector =
    scope === 'pilot'
      ? null
      : {
          active: live ? visible.indexOf(panel.arms[panel.active]) : null,
          activeName: live ? panel.arms[panel.active]?.name : null,
          toggle: pending > 0 && (
            <label className="ucPending">
              <input type="checkbox" checked={showAll} onChange={(e) => setAll(e.target.checked)} />
              {t('Includi in attesa', 'Include pending')} · {pending}
            </label>
          ),
        }
  return (
    <>
      {!inspector && panel.arms.some((a) => !a.rows.some(Boolean)) && (
        <button className="uLink uAll" onClick={() => setAll(!showAll)}>
          {showAll
            ? t('Nascondi versioni in attesa', 'Hide pending versions')
            : t('Includi versioni in attesa', 'Include pending versions')}
        </button>
      )}
      <Cases
        inspector={inspector}
        cases={liveCases(all.cases)}
        lang={{ ...lang, names }}
        prefix={prefix[index]}
        scope={scope + '.' + index}
        followId={live ? panel.ids[panel.item] : null}
        renderExtra={(q) => {
          const r = q.rows[h10]
          if (!r) return null
          return (
            <p className="rNote" {...(inspector && hint(t, 'rho', 'H10 · ρ'))}>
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

function ShortLeaders({ panel, leaders, t }) {
  const rows = ['Original', ...leaders, 'H11'].map((name) => {
    const arm = panel.arms.find((a) => a.name === name)
    const done = arm?.rows.filter(Boolean) ?? []
    const observed = panel.ids.flatMap((id, i) => {
      const check = panel.repeatChecks?.[name]?.[id]
      return check?.sequence && check.sequence === arm?.rows[i]?.sequence ? [{ id, ...check }] : []
    })
    return {
      name,
      label: name === 'Original' ? t('Originale', 'Original') : name,
      active: panel.arms[panel.active]?.name === name && ['running', 'starting'].includes(panel.status),
      done: done.length,
      correct: done.filter((r) => r.status === 'correct').length,
      observed: observed.length,
      loops: observed.filter((r) => r.repeat),
    }
  })
  return (
    <div className="uPromotion">
      <div className="uPriorityLine">
        <b>{t('Priorità da Breve', 'Short leaders')}</b>
        <ol>
          {rows.map((r) => (
            <li key={r.name} aria-current={r.active ? 'step' : undefined}>
              {r.label}{' '}
              <small>
                {r.done}/{panel.ids.length}
              </small>
            </li>
          ))}
        </ol>
      </div>
      <details>
        <summary>{t('Cicli nei token di ragionamento', 'Reasoning token loops')}</summary>
        <p>
          {t(
            'Contiamo una domanda se un blocco identico si ripete almeno tre volte per almeno 128 token consecutivi. I cicli si misurano a risposta conclusa. Per Originale usiamo solo le tracce verificate.',
            'A question counts if an exact block repeats at least three times over at least 128 consecutive tokens. We check completed generations. Original includes only verified traces.',
          )}
        </p>
        <div className="tableBox">
          <table className="rScores">
            <thead>
              <tr>
                <th>{t('Versione', 'Version')}</th>
                <th>{t('Corrette / valutate', 'Correct / graded')}</th>
                <th>{t('Cicli / analizzate', 'Loops / checked')}</th>
                <th>{t('Domanda · periodo in token × copie', 'Question · token period × copies')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, -1).map((r) => (
                <tr key={r.name}>
                  <th scope="row">{r.label}</th>
                  <td>{r.done ? r.correct + '/' + r.done : '—'}</td>
                  <td>{r.observed ? r.loops.length + '/' + r.observed : '—'}</td>
                  <td>
                    {r.loops.map(({ id, repeat }) => (
                      <span key={id}>
                        E{id} · {repeat.period} × {repeat.copies}
                      </span>
                    ))}
                    {!r.loops.length && '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function OriginalCheck({ panel, change, t }) {
  const { same, different } = sequencePairs(panel, 'Original', 'H12')
  const n = same.length + different.length
  const leaders = promotedNames(change)
  return (
    <>
      {leaders.length > 0 && <ShortLeaders panel={panel} t={t} leaders={leaders} />}
      <details className="uOriginalCheck">
        <summary>
          {n
            ? `${same.length}/${n} ` +
              t('sequenze identiche tra H12 e Originale', 'identical H12 and Original sequences')
            : t('In attesa della prima coppia', 'Waiting for first pair')}
        </summary>
        <p>
          {t(
            'Confrontiamo tutti i token generati usando gli hash salvati. Una sequenza identica contiene anche le stesse eventuali ripetizioni. Solo coppie completate.',
            'Saved hashes compare every generated token. Identical sequences include the same repetitions, if any. Completed pairs only.',
          )}
        </p>
        {same.length > 0 && (
          <p>
            {t('Identiche', 'Identical')} · E{same.join(' · E')}
          </p>
        )}
        {different.length > 0 && (
          <p>
            {t('Diverse', 'Different')} · E{different.join(' · E')}
          </p>
        )}
      </details>
    </>
  )
}

function LivePlan({ lang, data, h4, index, active, select, pinned, done, extra, temporal }) {
  const { t, fmt } = lang
  const titles = labels(t)
  const extended = extra && extendedShort(data.panels[0], extra)
  const runningExtra = extra?.status === 'running'
  const live = runningExtra ? extended : data.panels[active]
  const [preference, setExtra] = useTabPreference(
    'short.v1',
    null,
    (v) => v == null || typeof v === 'boolean',
  )
  const showExtra = !!extended && index === 0 && (preference ?? true)
  const extraPanel = extra?.panels[0]
  const graded = done + (extraPanel ? count(extraPanel) : 0)
  const gpqa = [extended || data.panels[0], data.panels[1]]
  const totalPlanned = gpqa.reduce((sum, p) => sum + p.ids.length * p.arms.length, 0)
  const calibrating =
    data.status === 'calibrating' ||
    (data.status === 'interrupted' && !['score', 'long-extension'].includes(data.stage))
  const panel = showExtra ? extended : data.panels[index]
  const [showCoverage, setCoverage] = useState(false)
  const testUrl = '#ultima/tests/' + panel.name + t('/it', '/en')
  return (
    <>
      {(count(panel) > 0 || active === index) && (
        <div id="uAnswers" className="uAnchor">
          <Questions
            key={showExtra ? 'extended' : index}
            lang={lang}
            index={index}
            panel={panel}
            scope={showExtra ? 'shortExtra' : 'unified'}
          />
        </div>
      )}
      <div id="uRankings" className="uAnchor" />
      {index < 2 ? (
        <Ranking
          lang={lang}
          index={index}
          data={data}
          extended={extended}
          showExtra={showExtra}
          setExtra={setExtra}
        />
      ) : (
        <div className="panel rBoard">
          <div className="row">
            <h2>
              <CirclePause />
              {t('Solo Originale · Non programmato', 'Original only · Not scheduled')}
            </h2>
            <span>
              {pilotCaps.map((n) => fmt(n)).join(' → ')} token{t('', 's')}
            </span>
          </div>
          <p>
            {t(
              'Sceglieremo le varianti dalle classifiche di GPQA Breve ed Esteso.',
              'We will select variants from the GPQA Short and Long rankings.',
            )}
          </p>
          <a className="uLink" href={'#ultima/pilot/' + transferGroups[panel.name][0] + t('/it', '/en')}>
            {t('Esplora il pilot', 'Explore budget pilot')} <ArrowUpRight />
          </a>
        </div>
      )}
      <section id="uPlan" className="panel rBoard uAnchor">
        <div className="row uHeading">
          <h2>
            <ListChecks />
            {t('Piano di confronto', 'Comparison plan')}
          </h2>
          <span {...hint(t, 'sharedVersions', t('Versioni', 'Versions'))}>
            {gpqa[0].arms.length === gpqa[1].arms.length
              ? `GPQA · ${gpqa[0].arms.length} ${t('versioni', 'versions')} × ${questionCount} ${t('domande', 'questions')}`
              : t('Breve 59 · Esteso 35', 'Short 59 · Long 35')}
          </span>
          <span className="uCount" {...hint(t, 'generations', t('Generazioni', 'Generations'))}>
            <b>{fmt(graded)}</b> / {fmt(totalPlanned)} {t('valutazioni', 'evaluations')}
          </span>
        </div>
        <progress
          className="uTrack"
          aria-label={t('Generazioni valutate', 'Graded generations')}
          value={graded}
          max={totalPlanned}
        />
        <div className="uNow">
          {data.charge && (
            <div className="uPhase" role="status">
              <span>
                {data.charge.next && data.charge.next + ' · '}
                {data.charge.ac === false
                  ? t('Collega il caricatore', 'Connect power')
                  : data.charge.ac === null
                    ? t('Verifica alimentazione', 'Checking power')
                    : t('Ripresa automatica', 'Auto-resume')}{' '}
                ≥ {data.charge.threshold}% · {t('Pausa', 'Pause')} ≤ {data.charge.stopAt}%{' '}
                {t('o senza alimentatore', 'or on battery')}
              </span>
            </div>
          )}
          {(calibrating || live?.item != null) && (
            <div className="uPhase" role="status">
              {calibrating ? (
                <span>
                  {stages(t)[data.stage]} · {fmt(data.done ?? 0)}/{fmt(data.total ?? 0)}
                </span>
              ) : (
                <span className="gain">
                  <Activity /> {titles[active]} ·{' '}
                  {live.decoder?.status === 'running'
                    ? live.decoder.phase === 'verify'
                      ? t('H33 · Verifica', 'H33 · Checks')
                      : 'H33 · Replay H16.3'
                    : live.arms[live.active]?.name}{' '}
                  · {prefix[active]}
                  {live.ids[live.item]} · {fmt(live.generated)} / {fmt(live.budget)} token{t('', 's')}
                </span>
              )}
            </div>
          )}
          <div className="uPanelFoot">
            <button
              className="uLink"
              onClick={() => {
                select(null)
                setExtra(null)
              }}
              aria-pressed={pinned === null}
            >
              <Activity />
              {pinned === null ? t('Segui live · attivo', 'Following live') : t('Segui live', 'Follow live')}
            </button>
            <a href={'#ultima/hypotheses/H33' + t('/it', '/en')}>
              {t('H33 · Verifiche', 'H33 · Checks')} <ArrowUpRight />
            </a>
            <a href={testUrl}>
              {t('Vedi i test', 'View tests')} · {titles[index]} <ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="rLanes">
          {lanes.map((l, i) => {
            const p = i === 0 && extended ? extended : data.panels[i]
            const n = count(p),
              total = p.arms.length * l.ids.length
            return (
              <button
                key={l.name}
                aria-pressed={i === index}
                onClick={() => {
                  select(i)
                  if (i === 0 && extended) setExtra(true)
                }}
              >
                <strong>
                  {titles[i]}
                  <b>{i > 1 ? transferCount(l.name) + t(' prove', ' tasks') : `${n}/${total}`}</b>
                </strong>
                <span>
                  {i > 1 ? (
                    transferLabel(l.name)
                  ) : (
                    <>
                      {l.ids.length} {t('domande', 'questions')} · {fmt(l.budget)} token{t('', 's')}
                    </>
                  )}
                </span>
                <small>
                  {p.status === 'complete' ? <Check /> : i === active ? <Activity /> : <CirclePause />}
                  {i > 1
                    ? t('Pilot Originale', 'Original pilot') +
                      ' · ' +
                      pilotCount(l.name) +
                      ' × ' +
                      pilotCaps.length
                    : i === active
                      ? 'Live'
                      : p.status === 'complete'
                        ? t('Completato', 'Complete')
                        : p.status === 'interrupted'
                          ? t('Interrotto', 'Interrupted')
                          : t('In attesa', 'Pending')}{' '}
                </small>
                {i < 2 && <progress value={n} max={total} aria-label={titles[i]} />}
              </button>
            )
          })}
        </div>
        <FocusPlan panel={gpqa[1]} t={t} fmt={fmt} />
        {index === 1 && data.longOrderChange && <OriginalCheck panel={panel} change={data.longOrderChange} t={t} />}
        {index < 2 && <H33Panel panel={gpqa[index]} t={t} fmt={fmt} />}
        {index < 2 && <FinalPanel panel={gpqa[index]} t={t} fmt={fmt} />}
        {extra && index === 0 && (
          <ShortBlock
            lang={lang}
            extra={extra}
            extended={extended}
            showing={showExtra}
            selectShort={() => {
              if (index !== 0) select(0)
              setExtra(!showExtra)
            }}
          />
        )}
      </section>
      {data.stage !== 'selection' && temporal && <TemporalPanel temporal={temporal} lang={lang} />}
      {index < 2 && (
        <button
          className="uLink uToggle"
          aria-expanded={showCoverage}
          onClick={() => setCoverage(!showCoverage)}
        >
          <Rows3 />
          {t('Ipotesi e controlli', 'Hypotheses and controls')} · {extended?.arms.length ?? arms.length}
          <ChevronDown />
        </button>
      )}
      {index < 2 && showCoverage && (
        <Coverage lang={lang} data={data} h4={h4} index={index} select={select} extended={extended} />
      )}
    </>
  )
}

export default function UnifiedBoard({ lang, tests, lane, data, error, resources, extra, extensionError, temporal }) {
  const { t } = lang
  const [spectral, missing] = useReport('/spectral.json', 5000)
  const [pinned, select] = useTabPreference(
    'unified.lane',
    null,
    (i) => i == null || (Number.isInteger(i) && i >= 0 && i < lanes.length),
  )
  const runningExtra = extra?.status === 'running'
  const active = runningExtra
    ? 0
    : (data?.panels.findIndex((p) => ['starting', 'running'].includes(p.status)) ?? -1)
  const last =
    data?.panels.findLastIndex((p) => ['complete', 'interrupted', 'waiting-power'].includes(p.status)) ?? -1
  const index = pinned ?? (active === -1 ? Math.max(0, last) : active)
  const h4 = spectral?.plan === plan.spectral ? spectral : null
  const queued = data?.status === 'queued'
  const interrupted = (data?.status === 'interrupted' && !runningExtra) || extra?.status === 'interrupted'
  const held = pausedBeforeLong(data, extra)
  const selection = data?.status === 'paused' && data.stage === 'selection'
  const postLive = selection && temporal?.current?.status === 'running'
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
            {t('Risultati ogni 5 s', 'Results every 5 s')}
          </p>
        </div>
        {data && (
          <div className="uJump">
            {!tests && (
              <>
                {index < 2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => document.getElementById('uAnswers')?.scrollIntoView()}
                      disabled={!(count(data.panels[index]) || active === index)}
                    >
                      {t('Domande', 'Questions')}
                    </button>
                    <button type="button" onClick={() => document.getElementById('uRankings')?.scrollIntoView()}>
                      {t('Classifica', 'Ranking')}
                    </button>
                  </>
                )}
                <button type="button" onClick={() => document.getElementById('uPlan')?.scrollIntoView()}>
                  {t('Piano', 'Plan')}
                </button>
              </>
            )}
            <span
              className={
                'uState' +
                (queued || held || selection || data.charge ? ' review' : interrupted || error ? ' stop' : '')
              }
            >
              {complete ? (
                <Check />
              ) : queued || (selection && !postLive) || interrupted || error || data.charge ? (
                <CirclePause />
              ) : (
                <Activity />
              )}
              {error
                ? t('Ultimi dati disponibili', 'Last known data')
                : data.charge
                  ? t('In attesa di carica', 'Waiting for charge')
                  : postLive
                    ? t('Supplemento GPQA · Live', 'GPQA supplement · Live')
                  : selection && temporal?.current?.status !== 'complete'
                    ? t('GPQA · Supplemento separato', 'GPQA · Separate supplement')
                  : selection
                    ? t('GPQA completato · In pausa', 'GPQA complete · Paused')
                    : queued
                      ? t('In attesa di revisione', 'Awaiting review')
                      : interrupted
                        ? held
                          ? t('In pausa prima di GPQA Esteso', 'Paused before GPQA Long')
                          : t('Interrotto', 'Interrupted')
                        : runningExtra
                          ? t('Breve · Estensione live', 'Short · Extension live')
                          : data.status === 'running'
                            ? t('In esecuzione', 'Running')
                            : complete
                              ? t('Completato', 'Complete')
                              : t('Calibrazione', 'Calibration')}
            </span>
          </div>
        )}
      </div>
      {resources}
      {import.meta.env.DEV && !tests && !interrupted && (active >= 0 || runningExtra || postLive) && (
        <ReasoningLive lang={lang} />
      )}
      {!tests && selection && <TemporalPanel temporal={temporal} lang={lang} />}
      {extensionError && (
        <p className="uWarning" role="status">
          {t('Estensione non disponibile o incompatibile.', 'GPQA extension unavailable or incompatible.')}
        </p>
      )}
      {(error || missing || (interrupted && !held)) && (
        <p className="uWarning" role="status">
          {error
            ? t('Aggiornamento del piano non disponibile.', 'Plan update unavailable.')
            : interrupted
              ? (extra?.error ?? data.error) === 'MemoryError'
                ? t('Stop per pressione memoria critica.', 'Stopped due to critical memory pressure.')
                : t('Esecuzione interrotta.', 'Run interrupted.')
              : t('Dati H4 non disponibili.', 'H4 data unavailable.')}
        </p>
      )}
      {tests ? (
        <TestCatalog
          temporal={temporal}
          lang={lang}
          index={requested < 0 ? index : requested}
          data={data}
          h4={h4}
          extra={extra}
        />
      ) : data ? (
        <LivePlan
          temporal={temporal}
          lang={lang}
          data={data}
          extra={extra}
          h4={h4}
          index={index}
          active={active}
          select={select}
          pinned={pinned}
          done={data.panels.slice(0, 2).reduce((s, p) => s + count(p), 0)}
        />
      ) : (
        !error && <p role="status">{t('Caricamento…', 'Loading…')}</p>
      )}
    </div>
  )
}
