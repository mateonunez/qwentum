import { choiceSuite } from '../transfer.js'
import { useState, useRef, useEffect } from 'react'
import {
  AudioLines,
  ArrowUpRight,
  LockKeyhole,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Flag,
  ArrowDownToLine,
  Expand,
  Shrink,
  RefreshCw,
} from 'lucide-react'
import { Dial } from '../ReasoningLive'
import { duration } from '../unifiedView.js'
import useLocal from './useLocal'
import { arm, runStatus } from './benchWorkspace.js'
import { readTrace, nextFlag, previousTrace } from './benchTrace.js'
import './benchTrace.css'

function FinalAnswer({ t, row, expected }) {
  if (!row.gpqaStatus) return null
  const review = row.gpqaStatus === 'invalid' ? row.reading : null
  const verdict = {
    correct: t('Scelta corretta', 'Correct choice'),
    wrong: t('Scelta errata', 'Wrong choice'),
    conflict: t('Risposte contraddittorie', 'Conflicting answers'),
    unclear: t('Scelta ambigua', 'Ambiguous choice'),
    disagreement: t('Disaccordo tra revisori', 'Reviewers disagree'),
  }[review?.result]
  const mismatch = row.modelChoice && expected && (row.modelChoice === expected) !== (row.gpqaStatus === 'correct')
  const missing = row.gpqaStatus === 'unfinished' ? t('Limite raggiunto', 'Token limit reached')
    : row.gpqaStatus === 'invalid' ? t('Formato non valido', 'Invalid format')
    : t('Non disponibile', 'Unavailable')
  if (mismatch) return <p role="alert">{t('Risposta e valutazione discordanti. Verifica necessaria.',
    'Answer and grade disagree. Review required.')}</p>
  return <dl className="bxAnswer" data-grade={row.gpqaStatus}>
    <div>
      <dt>{t('Risposta del modello', 'Model answer')}</dt>
      <dd>{row.modelChoice ? <b>{row.modelChoice}</b> : missing}</dd>
    </div>
    <div>
      <dt>{t('Risposta corretta', 'Correct answer')}</dt>
      <dd>{expected ? <b>{expected}</b> : row.suite.startsWith('redux-')
          ? t('Chiave riservata', 'Key withheld') : t('Non ancora confermata', 'Not confirmed yet')}</dd>
    </div>
    {verdict && <div className="bxReviewed">
      <dt>{t('Lettura semantica', 'Semantic reading')}</dt>
      <dd>{review.choice && <strong>{review.choice} · </strong>}{verdict}</dd>
      <dd>{review.reviewers === 1 ? t('Una lettura', 'One review') :
        t('Letture', 'Reviews') + ' · ' + review.reviewers} · {t('Voto invariato', 'Grade unchanged')}</dd>
    </div>}
  </dl>
}

function LastTrace({ t, plan, feed, row, onPick }) {
  const trace = useLocal('bench/' + plan.digest + '/turns/' + row.index, row.tag)
  const { items, state } = readTrace({ plan, feed, row, trace })
  if (state !== 'ready' || !items[0]?.text) return null
  return <section className="bxLastTrace">
    <button className="hmBtn" type="button" onClick={() => onPick(row)}>
      {t('Apri ultima conclusa', 'Open last completed')} · {row.id} · {arm(row.variant, t)} <ArrowUpRight />
    </button>
    <pre lang="en" tabIndex={0} aria-label={t('Traccia precedente', 'Previous trace')}>{items[0].text}</pre>
  </section>
}

function TurnReader({ lang: { t, fmt }, plan, feed, row, active, trace, single, followingTrial, stay, retry, onPick }) {
  const [turn, pin] = useState(null)
  const paper = useRef(null)
  const { items, flags, state } = readTrace({ plan, feed, row, trace })
  const pos = turn == null || turn >= items.length ? items.length - 1 : turn
  const entry = items[pos]
  const previous = single && followingTrial && previousTrace(plan, feed, row)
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
  function selectTurn(index) {
    pin(index)
    if (followingTrial && index != null) stay()
  }
  useEffect(() => {
    if (followingTrial) pin(null)
  }, [followingTrial])
  useEffect(() => {
    const el = paper.current
    if (el) el.scrollTop = 0
  }, [pos])
  useEffect(() => {
    const el = paper.current
    if (el && following) el.scrollTop = el.scrollHeight
  }, [following, pos, entry?.text])
  // Expanding or restoring the grid reflows the text without a new token.
  const showText = !!entry?.text
  useEffect(() => {
    const el = paper.current
    if (!el || !following) return
    const observer = new ResizeObserver(() => { el.scrollTop = el.scrollHeight })
    observer.observe(el)
    return () => observer.disconnect()
  }, [following, showText])
  function emptyMessage() {
    if (!plan.capture) return t('Testo disattivato nel piano.', 'Text capture is off for this plan.')
    if (state === 'unavailable') return t('Traccia non disponibile per questa prova.', 'Trace unavailable for this trial.')
    if (state === 'syncing') return t('Sincronizzazione con la prova in corso…', 'Syncing with the running trial…')
    if (state === 'loading') return t('Caricamento della traccia…', 'Loading trace…')
    if (entry && entry.action !== 'generating')
      return t('Nessun testo di ragionamento in questo turno.', 'No reasoning text this turn.')
    if (!active) return t('Nessuna traccia disponibile.', 'No trace available.')
    if (single && (plan.version === 12 || row.suite.startsWith('redux-'))) return row.phase === 'starting'
      ? t('Avvio della prova. In attesa del motore…', 'Starting trial. Waiting for the engine…')
      : t('Generazione in corso. Il testo arriva ogni 128 token o a fine risposta.',
          'Generating. Text arrives every 128 tokens or when the answer ends.')
    return row.phase === 'starting'
      ? t('Preparazione del modello…', 'Preparing the model…')
      : t('In attesa dei primi token…', 'Waiting for the first tokens…')
  }

  return (
    <>
      {row.gpqaStatus && <FinalAnswer t={t} row={row}
        expected={state === 'ready' ? entry?.referenceLetter : undefined} />}
      <div className="bxTraceNav">
        {entry && (
          <>
            {!single && <div className="bxTraceSwitch">
              <button
                type="button"
                aria-label={t('Turno precedente', 'Previous turn')}
                disabled={pos === 0}
                onClick={() => selectTurn(pos - 1)}
              >
                <ChevronLeft />
              </button>
              <select
                aria-label={turnLabel}
                value={turn == null || turn >= items.length ? 'latest' : pos}
                onChange={(e) => selectTurn(e.target.value === 'latest' ? null : +e.target.value)}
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
                onClick={() => selectTurn(pos + 1)}
              >
                <ChevronRight />
              </button>
            </div>}
            {single && <span className="bxTokenCount">
              <b>{fmt(entry.reasoning)}</b> {t('token di ragionamento', 'reasoning tokens')}
              {entry.first != null && <> · {t('Primo token', 'First token')} {fmt(entry.first * 1000, 0)} ms</>}
            </span>}
            {active && turn != null && (
              <button className="bxTraceFollow" onClick={() => pin(null)}>
                <ArrowDownToLine />
                {t('Ultimo testo', 'Latest text')}
              </button>
            )}
            {!single && flagged != null && (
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
                onClick={() => selectTurn(flagged)}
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
      {entry && !single && (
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
      {state === 'syncing' && entry && (
        <small className="bxWarning">
          {t('Traccia e contatori in sincronizzazione…', 'Trace and counters are syncing…')}
        </small>
      )}
      {entry?.text ? <pre
        ref={paper}
        tabIndex={0}
        lang="en"
        aria-label={t('Testo del ragionamento', 'Reasoning text')}
        onScroll={(event) => {
          const el = event.currentTarget
          if (following && el.scrollTop + el.clientHeight + 20 < el.scrollHeight) {
            selectTurn(pos)
          }
        }}
      >
        {entry.text}
      </pre> : (
        <>
        <div className="bxEmptyTrace" role="status">
          <AudioLines aria-hidden="true" />
          <p>{emptyMessage()}</p>
          {state === 'unavailable' && plan.capture &&
            <button type="button" className="hmBtn" onClick={retry}><RefreshCw />{t('Riprova', 'Retry')}</button>}
        </div>
        {previous && state !== 'unavailable' && <LastTrace key={previous.tag} {...{t, plan, feed, onPick}} row={previous} />}
        </>
      )}
    </>
  )
}

function QuestionNav({ t, selected, names, tests, neighbors: { previous, next }, onPick }) {
  const browse = previous || next
  const name = names[selected.variant]
  return (
    <div className="bxQuestionNav">
      <div role="group" aria-label={t('Sfoglia domande', 'Browse questions')}>
        {browse && (
          <button type="button" disabled={!previous} onClick={() => onPick(previous)}
            aria-label={t('Domanda precedente', 'Previous question')}>
            <ChevronLeft />
          </button>
        )}
        {tests ? <button type="button" className="bxTask" onClick={tests}
          aria-label={t('Apri prova', 'Open trial') + ' · ' + selected.id} aria-haspopup="dialog">
          {selected.id}<ArrowUpRight />
        </button> : <strong>{selected.id}</strong>}
        {browse && (
          <button type="button" disabled={!next} onClick={() => onPick(next)}
            aria-label={t('Domanda successiva', 'Next question')}>
            <ChevronRight />
          </button>
        )}
      </div>
      <span className="bxArm"><b>{arm(selected.variant, t)}</b>{name && ' · ' + name}</span>
    </div>
  )
}

export default function Reasoning({
  lang, plan, feed, selected, names, tests, cell, label, missingResults, neighbors, onPick, following,
}) {
  const { t, fmt } = lang
  const [revision, retry] = useState(0)
  const [expanded, expand] = useState(false)
  const gpqa = choiceSuite(selected.suite)
  // In the combined view the matrix has already matched the complete job identity.
  const live = cell ? !!feed?.current && cell.row === feed.current : feed?.current?.index === selected.index
  const row = cell ? cell.row : live ? feed.current : feed?.rows.find((r) => r.index === selected.index)
  const hold = cell ? cell.state === 'held' : feed?.holds.find((r) => r.index === selected.index)
  const active = live && feed.state === 'running'
  const pilot = selected.suite.startsWith('redux-')
  const history = useLocal(
    row?.turns && !(pilot && live)
      ? (pilot ? (plan.pilotRevision === 1 ? 'bench/technical-pilot/v1/' : 'bench/technical-pilot/') : 'bench/') + plan.digest + '/turns/' + selected.index : null,
    (live ? feed.updated : row?.tag) + '-' + revision,
  )
  const trace = pilot && live ? {data:feed.trace} : history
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
  const badge = active ? 'Live · ' + (phase[row.phase] ?? runStatus(feed.state, t))
    : live ? runStatus(feed.state, t)
    : cell ? label
    : feed?.state === 'stale' ? runStatus(feed.state, t)
    : row ? t('Valutata', 'Graded') + ' · ' + (status ?? end[row.end])
    : hold ? t('Sospesa', 'On hold') : t('In attesa', 'Pending')
  const waiting = missingResults ?? (hold
    ? t('Prova sospesa per un problema tecnico. Esclusa dalla classifica.', 'Technical hold. Excluded from the ranking.')
    : cell?.state === 'unverified'
      ? t('La prova richiede una verifica dei dati.', 'The trial record needs verification.')
      : feed?.state === 'stale'
        ? t('Aggiornamenti interrotti. Nessun turno live disponibile.', 'Updates paused. No live turn available.')
        : plan.capture
          ? t('Il ragionamento apparirà qui ai primi token. Il testo resta su questo Mac.',
              'Reasoning will appear here with the first tokens. The text stays on this Mac.')
          : t('Registrazione disattivata. Saranno visibili solo le metriche.', 'Capture is off. Only metrics will appear here.'))
  const metric = (n, d = 0) => (Number.isFinite(n) ? fmt(n, d) : '—')
  const remaining = Number.isFinite(row?.generated) ? metric(selected.cap - row.generated) : '—'
  const expandLabel = expanded ? t('Mostra griglia', 'Show grid') : t('Espandi ragionamento', 'Expand reasoning')
  return (
    <section className={'qLive bxReason' + (row && !live ? ' closed' : '')}
      data-expanded={expanded || undefined} aria-label={t('Ragionamento', 'Reasoning') + ' · ' + selected.id + ' · ' + arm(selected.variant, t)}
      onKeyDown={e => { if (expanded && e.key === 'Escape') expand(false) }}>
      <header>
        <h2>
          <AudioLines />
          {t('Ragionamento', 'Reasoning')}
        </h2>
        {!cell && <span className="bxArm">{arm(selected.variant, t)} · {names[selected.variant]}</span>}
        {!cell && <button className="bxTask" onClick={tests}>{selected.id}<ArrowUpRight /></button>}
        <span className={'hmState' + (active ? ' ok' : '')} data-outcome={cell?.state}>
          {badge}
        </span>
        {cell && <button type="button" className="bxExpand" onClick={() => expand(!expanded)}
          aria-expanded={expanded} aria-label={expandLabel} title={expandLabel}>
          {expanded ? <Shrink /> : <Expand />}
        </button>}
      </header>
      {cell && <QuestionNav {...{ t, selected, names, tests, neighbors, onPick }} />}
      {row ? (
        <div className="bxSession">
          {!cell && <div className="bxTraceBudget">
            <Dial
              frame={row.generated == null ? null : { count: row.generated, budget: selected.cap }}
              lang={lang}
              label={t('Generati', 'Generated')}
            />
            <span>
              {t('Token residui', 'Tokens left')} <b>{remaining}</b>
            </span>
          </div>}
          <div className="bxTraceBody">
            <TurnReader key={plan.digest + '-' + selected.index + '-' + row.tag} {...{ lang, plan, feed, row, active, trace }}
              single={cell && gpqa} followingTrial={following} onPick={onPick} stay={() => onPick(selected)} retry={() => retry(n => n + 1)} />
            <div className="bxStats">
              {!cell && <strong>{t('Prova', 'Trial')}</strong>}
              {!cell && <span>
                {t('Ragionamento', 'Reasoning')} <b>{metric(row.reasoning)}</b>
              </span>}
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
              {cell && <span>
                {t('Token residui', 'Tokens left')} <b>{remaining}</b>
              </span>}
              {!cell && <span>
                <b>{metric(row.active > 0 ? row.generated / row.active : null, 1)}</b> tok/s
              </span>}
              {!cell && <span>
                {t('Modello', 'Model')} <b>{duration(row.active)}</b>
              </span>}
              {!gpqa && <span>
                {t('Strumenti', 'Tools')} <b>{duration(row.toolSeconds)}</b>
              </span>}
              {!gpqa && <span>
                {t('Verifica', 'Grading')} <b>{duration(row.verifySeconds)}</b>
              </span>}
              {!cell && <span>
                {t('Totale', 'Total')} <b>{duration(row.wall)}</b>
              </span>}
            </div>
          </div>
        </div>
      ) : cell ? (
        <div className="bxEmptyTrace" role="status">
          <Clock3 aria-hidden="true" />
          <b>{selected.id} · {arm(selected.variant, t)}</b>
          <p>{waiting}</p>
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
            {waiting}
          </p>
        </div>
      )}
    </section>
  )
}
