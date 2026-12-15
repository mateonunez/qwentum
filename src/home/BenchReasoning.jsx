import { useState, useRef, useEffect } from 'react'
import {
  AudioLines,
  ArrowUpRight,
  LockKeyhole,
  ChevronLeft,
  ChevronRight,
  Flag,
  ArrowDownToLine,
} from 'lucide-react'
import { Dial } from '../ReasoningLive'
import { duration } from '../unifiedView.js'
import useLocal from './useLocal'
import { arm, runStatus } from './benchWorkspace.js'
import { readTrace, nextFlag } from './benchTrace.js'
import './benchTrace.css'

function TurnReader({ lang: { t, fmt }, plan, feed, row, active, trace }) {
  const [turn, pin] = useState(null)
  const paper = useRef(null)
  const { items, flags, state } = readTrace({ plan, feed, row, trace })
  const pos = turn == null || turn >= items.length ? items.length - 1 : turn
  const entry = items[pos]
  const op = {
    run: t('Strumento', 'Tool call'),
    submit: t('Consegna', 'Submission'),
    invalid: t('Azione non valida', 'Invalid action'),
    limit: t('Limite del turno', 'Turn cap'),
    generating: t('Generazione', 'Generating'),
  }
  const action = (step) => (step.atBudget ? t('Budget esaurito', 'Budget reached') : op[step.action])
  const following = active && turn == null
  const flagged = nextFlag(flags, pos)
  const turnLabel = t('Turno', 'Turn')
  useEffect(() => {
    const el = paper.current
    if (el) el.scrollTop = 0
  }, [pos])
  useEffect(() => {
    const el = paper.current
    if (el && following) el.scrollTop = el.scrollHeight
  }, [following, pos, entry?.text])
  const empty = !plan.capture
    ? t('Testo disattivato nel piano.', 'Text capture is off for this plan.')
    : state === 'unavailable'
      ? t('Traccia non disponibile per questa prova.', 'Trace unavailable for this trial.')
      : state === 'loading'
        ? t('Caricamento della traccia…', 'Loading trace…')
        : entry && entry.action !== 'generating'
          ? t('Nessun testo di ragionamento in questo turno.', 'No reasoning text this turn.')
          : t('In attesa del testo…', 'Waiting for text…')

  return (
    <>
      <div className="bxTraceNav">
        {entry && (
          <>
            <div className="bxTraceSwitch">
              <button
                type="button"
                aria-label={t('Turno precedente', 'Previous turn')}
                disabled={pos === 0}
                onClick={() => pin(pos - 1)}
              >
                <ChevronLeft />
              </button>
              <select
                aria-label={turnLabel}
                value={turn == null || turn >= items.length ? 'latest' : pos}
                onChange={(e) => pin(e.target.value === 'latest' ? null : +e.target.value)}
              >
                <option value="latest">
                  {active ? t('Segui', 'Follow') : t('Ultimo', 'Latest')} · {items.length} ·{' '}
                  {action(items.at(-1))}
                </option>
                {items.map((item, i) => (
                  <option key={i} value={i}>
                    {item.flag ? '⚑ ' : ''}
                    {turnLabel} {i + 1} · {action(item)} · {fmt(item.emitted)} tok
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={t('Turno successivo', 'Next turn')}
                disabled={pos === items.length - 1}
                onClick={() => pin(pos + 1)}
              >
                <ChevronRight />
              </button>
            </div>
            {active && turn != null && (
              <button className="bxTraceFollow" onClick={() => pin(null)}>
                <ArrowDownToLine />
                {t('Segui', 'Follow')}
              </button>
            )}
            {flagged != null && (
              <button
                className="bxTraceAlert"
                disabled={flags.length === 1 && entry.flag}
                aria-label={
                  t('Turni da esaminare', 'Flagged turns') +
                  ' · ' +
                  flags.length +
                  ' · ' +
                  turnLabel +
                  ' ' +
                  (flagged + 1)
                }
                title={t(
                  'Limite, azione non valida o contesto ridotto. Vai al prossimo turno segnalato.',
                  'Cap, invalid action or reduced context. Jump to the next flagged turn.',
                )}
                onClick={() => pin(flagged)}
              >
                <Flag />
                {t('Da esaminare', 'Review')} · {flags.length}
                {flags.length > 1 && <ChevronRight />}
              </button>
            )}
          </>
        )}
        <span className="bxTraceLocal">
          <LockKeyhole />
          {t('Solo locale', 'Local only')}
        </span>
      </div>
      {entry && (
        <div className="bxTraceMeta">
          <strong>
            {turnLabel} {pos + 1}/{items.length}
          </strong>
          <span>
            {t('Ragionamento', 'Reasoning')} <b>{fmt(entry.reasoning)}</b>
          </span>
          <span>
            {t('Generati', 'Generated')} <b>{fmt(entry.emitted)}</b> tok
          </span>
          {entry.first != null && (
            <span>
              {t('Primo token', 'First token')} <b>{fmt(entry.first * 1000, 0)} ms</b>
            </span>
          )}
          {entry.seconds > 0 && (
            <span>
              {t('Generazione', 'Generation')} <b>{fmt(entry.seconds, 2)} s</b> ·{' '}
              <b>{fmt(entry.emitted / entry.seconds, 1)} tok/s</b>
            </span>
          )}
          {entry.flag && (
            <span className="bxTraceFlag">
              {[
                entry.action === 'limit' || entry.action === 'invalid' ? action(entry) : null,
                entry.omitted > 0
                  ? fmt(entry.omitted) + ' ' + t('turni omessi dal contesto', 'turns omitted from context')
                  : null,
                entry.clipped ? t('Ultimo output parziale', 'Last output clipped') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>
      )}
      {state === 'syncing' && (
        <small className="bxWarning">
          {t('Traccia e contatori in sincronizzazione…', 'Trace and counters are syncing…')}
        </small>
      )}
      <pre
        ref={paper}
        tabIndex={0}
        lang={entry?.text ? 'en' : undefined}
        aria-label={t('Testo del ragionamento', 'Reasoning text')}
        onScroll={(event) => {
          const el = event.currentTarget
          if (following && el.scrollTop + el.clientHeight + 20 < el.scrollHeight) pin(pos)
        }}
      >
        {entry?.text || empty}
      </pre>
    </>
  )
}

export default function Reasoning({ lang, plan, feed, selected, names, tests }) {
  const { t, fmt } = lang
  const gpqa = plan.version >= 5 && selected.suite.startsWith('gpqa-')
  const live = feed?.current?.index === selected.index
  const row = live ? feed.current : feed?.rows.find((r) => r.index === selected.index)
  const hold = feed?.holds.find((r) => r.index === selected.index)
  const active = live && feed.state === 'running'
  const trace = useLocal(
    row?.turns ? 'bench/' + plan.digest + '/turns/' + selected.index : null,
    live ? feed.updated : row?.tag,
  )
  const phase = {
    starting: t('Preparazione', 'Preparing'),
    generating: t('Generazione', 'Generating'),
    tool: t('Strumento', 'Tool'),
    generated: t('Turno concluso', 'Turn ended'),
    verifying: t('Verifica', 'Verifying'),
  }
  const end = {
    submitted: t('Consegna', 'Submitted'),
    limit: t('Budget esaurito', 'Budget reached'),
    prefill: t('Limite input', 'Input limit'),
    invalid: t('Azione non valida', 'Invalid action'),
    timeout: t('Tempo scaduto', 'Timeout'),
    turns: t('Limite turni', 'Turn limit'),
  }
  const status = {
    correct: t('Corretta', 'Correct'), wrong: t('Errata', 'Wrong'),
    unfinished: t('Incompleta', 'Unfinished'), invalid: t('Formato', 'Invalid format'),
  }[row?.gpqaStatus]
  const metric = (n, d = 0) => (Number.isFinite(n) ? fmt(n, d) : '—')
  return (
    <section className={'qLive bxReason' + (row && !live ? ' closed' : '')}>
      <header>
        <h2>
          <AudioLines />
          {t('Ragionamento', 'Reasoning')}
        </h2>
        <span className="bxArm">
          {arm(selected.variant, t)} · {names[selected.variant]}
        </span>
        <button className="bxTask" onClick={tests}>
          {selected.id}
          <ArrowUpRight />
        </button>
        <span className={'hmState' + (active ? ' ok' : '')}>
          {active
            ? 'Live · ' + (phase[row.phase] ?? runStatus(feed.state, t))
            : live || feed?.state === 'stale'
              ? runStatus(feed.state, t)
              : row
                ? t('Valutata', 'Graded') + ' · ' + (status ?? end[row.end])
                : hold
                  ? t('Sospesa', 'On hold')
                  : t('In attesa', 'Pending')}
        </span>
      </header>
      {row ? (
        <div className="bxSession">
          <div className="bxTraceBudget">
            <Dial
              frame={row.generated == null ? null : { count: row.generated, budget: selected.cap }}
              lang={lang}
              label={t('Generati', 'Generated')}
            />
            <span>
              {t('Token residui', 'Tokens left')} <b>{metric(selected.cap - row.generated)}</b>
            </span>
          </div>
          <div className="bxTraceBody">
            <TurnReader key={plan.digest + '-' + row.tag} {...{ lang, plan, feed, row, active, trace }} />
            <div className="bxStats">
              <strong>{t('Prova', 'Trial')}</strong>
              <span>
                {t('Ragionamento', 'Reasoning')} <b>{metric(row.reasoning)}</b>
              </span>
              {Number.isInteger(row.repeatTokens) && (
                <span title={t('Sequenza esatta ripetuta almeno 8 volte con periodo da 1 a 16 token.',
                  'Exact pattern repeated at least 8 times with a period of 1–16 tokens.')}>
                  {t('Ciclo breve', 'Short pattern')} <b>{metric(row.repeatTokens)} tok</b>
                </span>
              )}
              {row.repeatScan !== undefined && (
                <span>
                  {t('Ciclo ≥128', 'Loop ≥128')}{' '}
                  <b>{row.repeatScan ? fmt(row.repeatScan.length) + ' tok · P ' + row.repeatScan.period : t('Nessuno', 'None')}</b>
                </span>
              )}
              <span>
                {t('Ingressi', 'Input')} <b>{metric(row.inputs)}</b>
              </span>
              <span>
                <b>{metric(row.active > 0 ? row.generated / row.active : null, 1)}</b> tok/s
              </span>
              <span>
                {t('Modello', 'Model')} <b>{duration(row.active)}</b>
              </span>
              <span>
                {t('Strumenti', 'Tools')} <b>{duration(row.toolSeconds)}</b>
              </span>
              <span>
                {t('Verifica', 'Grading')} <b>{duration(row.verifySeconds)}</b>
              </span>
              <span>
                {t('Totale', 'Total')} <b>{duration(row.wall)}</b>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bxStandby">
          <div className="bxBudget">
            <span>{t('Budget della prova', 'Trial budget')}</span>
            <strong>
              {fmt(selected.cap)} <small>tok</small>
            </strong>
          </div>
          {gpqa ? <div className="bxLimits">
            <b>{t('Finestra di contesto', 'Context window')} · {fmt(plan.context)} tok</b>
            <div><span>{t('Massimo generabile', 'Generation limit')} · {fmt(selected.cap)} tok</span></div>
          </div> : <div className="bxLimits">
            <b>{t('Per turno', 'Per turn')}</b>
            <div className="bxBar">
              <i style={{ width: (100 * plan.context) / (plan.context + plan.turnCap) + '%' }} />
              <i />
            </div>
            <div>
              <span>
                {fmt(plan.context)} {t('in ingresso', 'input')}
              </span>
              <span>
                {fmt(plan.turnCap)} {t('in uscita', 'output')}
              </span>
            </div>
          </div>}
          <p>
            <LockKeyhole />
            {hold
              ? t(
                  'Prova sospesa per un problema tecnico. Esclusa dalla classifica.',
                  'Technical hold. Excluded from the ranking.',
                )
              : feed?.state === 'stale'
                ? t(
                    'Aggiornamenti interrotti. Nessun turno live disponibile.',
                    'Updates paused. No live turn available.',
                  )
                : plan.capture
                  ? t(
                      'Il testo apparirà qui durante la prova. Resta su questo Mac.',
                      'Reasoning appears here during the trial and stays on this Mac.',
                    )
                  : t(
                      'Registrazione disattivata. Saranno visibili solo le metriche.',
                      'Capture is off. Only metrics will appear here.',
                    )}
          </p>
        </div>
      )}
    </section>
  )
}
