import { useLayoutEffect, useRef, useState } from 'react'
import { Activity, ArrowUpRight, Check, ChevronRight, Grid2X2, Search, X } from 'lucide-react'
import { suiteLabel } from '../transfer.js'
import { duration } from '../unifiedView.js'
import { tasks } from './budgetResults.js'
import { questionNeighbors, runMatrix, runStandings } from './runResults.js'
import { jump, RankingSection } from './RunBoard'
import Reasoning from './BenchReasoning.jsx'
import { Dial } from '../ReasoningLive'
import { pairedScores, taskReferences } from './pairedScores.js'
import { arm } from './benchWorkspace.js'
import './runResults.css'
import './pairedScores.css'

const number = (fmt, v, d = 0) => (Number.isFinite(v) ? fmt(v, d) : '—')
const percent = (fmt, v) => (Number.isFinite(v) ? fmt(v * 100, 1) + '%' : '—')
function signed(fmt, v, digits = 0, unit = '') {
  if (!Number.isFinite(v)) return '—'
  const value = Number(v.toFixed(digits))
  if (value === 0 && Math.abs(v) > 1e-10) return (v > 0 ? '+' : '−') + '<' + fmt(10 ** -digits, digits) + unit
  return (value > 0 ? '+' : '') + fmt(value === 0 ? 0 : value, digits) + unit
}
const points = (fmt, v) => (Number.isFinite(v) ? signed(fmt, v * 100, 1, ' pp') : '—')
const rate = (r) => (r?.active > 0 && Number.isFinite(r.generated) ? r.generated / r.active : null)
const title = (suite, id) => tasks.find((q) => q.suite === suite && id === q.id)?.label ?? id
const tip = (label, help) => ({ 'data-u-tip': label, 'aria-description': help })

function grades(t, missingResults, gpqa) {
  return {
    solved: ['✓', 'g0', gpqa ? t('Corretta', 'Correct') : t('Risolta', 'Solved')],
    partial: ['◐', 'rrPartial', t('Parziale', 'Partial')],
    failed: ['×', 'g1', t('Errata', 'Wrong')],
    limit: ['…', 'g2', t('Limite token', 'Token limit')],
    timeout: ['◷', 'g2', t('Tempo scaduto', 'Timeout')],
    prefill: ['↤', 'g2', t('Limite input', 'Input limit')],
    turns: ['↺', 'g2', t('Limite turni', 'Turn limit')],
    invalid: ['!', 'g3', t('Non valida', 'Invalid')],
    unverified: ['?', 'g3', t('Da verificare', 'Unverified')],
    running: ['●', 'playing', t('In corso', 'Running')],
    held: ['Ⅱ', 'g3', t('Sospesa', 'On hold')],
    pending: [missingResults ? '—' : '·', 'g4', missingResults ?? t('In attesa', 'Pending')],
  }
}

function Mark({ state, mark }) {
  if (state === 'solved') return <Check aria-hidden="true" />
  if (state === 'failed') return <X aria-hidden="true" />
  if (state === 'running') return <Activity aria-hidden="true" />
  return mark
}

function outcome(cell, states, t) {
  const { row, state } = cell
  const label = states[state][2]
  if (state === 'running' && row.phase === 'verifying') return t('Verifica in corso', 'Grading')
  if (state === 'held') {
    const reason = {
      capacity: t('Risorse insufficienti', 'Insufficient resources'),
      image: t('Immagine mancante', 'Missing image'),
      infrastructure: t('Verifica tecnica', 'Technical review'),
    }[row.reason]
    return reason ? label + ' · ' + reason : label
  }
  return cell.graded && row.end !== 'submitted' && row.end !== state
    ? label + ' · ' + states[row.end][2]
    : label
}

function fields(t) {
  return {
    steps: [
      t('Turni', 'Turns'),
      t(
        'Turni di generazione, inclusi quelli in cui il modello usa strumenti.',
        'Generation turns, including those using tools.',
      ),
    ],
    graded: [
      t('Valutate', 'Graded'),
      t('Tutte le prove valutate sul totale previsto.', 'All graded attempts out of the planned count.'),
    ],
    score: [
      t('Punteggio', 'Score'),
      t(
        'Media a parità di peso per progetto. Lo scarto è in punti percentuali (pp).',
        'Mean reward with equal weight per project. The difference is in percentage points (pp).',
      ),
    ],
    sensitivity: [
      t('Δ senza una prova', 'Leave-one-out Δ'),
      t(
        'Minimo e massimo scarto in punti percentuali togliendo a turno una domanda da entrambe le versioni. Richiede almeno due domande comuni.',
        'Lowest and highest score differences in percentage points when omitting one shared task at a time from both rows. Requires two or more shared tasks.',
      ),
    ],
    corrections: [
      t('Correzioni', 'Fixes'),
      t('Da consegna errata con zero punti a punteggio pieno.', 'A submitted zero became a full score.'),
    ],
    recovered: [
      t('Recuperi', 'Recoveries'),
      t(
        'Da zero punti per limite o azione non valida a punteggio pieno.',
        'Zero at cutoff or invalid action became a full score.',
      ),
    ],
    completed: [
      t('Da parziali', 'From partial'),
      t(
        'Da punteggio parziale a punteggio pieno, anche al limite.',
        'Partial credit became a full score, including at a cutoff.',
      ),
    ],
    solved: [
      t('Risolte', 'Solved'),
      t(
        'Punteggio pieno, anche in caso di interruzione.',
        'Full credit, including work saved before a cutoff.',
      ),
    ],
    gains: [
      t('Guadagni', 'Gains'),
      t(
        'Nuove soluzioni a punteggio pieno rispetto al riferimento.',
        'New full scores relative to the reference.',
      ),
    ],
    losses: [
      t('Perse', 'Lost'),
      t(
        'Soluzioni a punteggio pieno perse rispetto al riferimento.',
        'Full scores lost relative to the reference.',
      ),
    ],
    failed: [
      t('Errate', 'Wrong'),
      t('Consegne valutate con punteggio zero.', 'Submitted work graded with zero reward.'),
    ],
    invalid: [
      t('Non valide', 'Invalid'),
      t('Conclusioni con azione non valida.', 'Attempts ending with an invalid action.'),
    ],
    cutoffs: [
      t('Interrotte', 'Cutoffs'),
      t(
        'Limiti di token, tempo, input o turni. I file possono comunque ottenere punti.',
        'Token, time, input or turn limits. Saved files may still earn credit.',
      ),
    ],
    limit: [
      t('Limite token', 'Token limit'),
      t('Budget di generazione esaurito.', 'Generation budget exhausted.'),
    ],
    prefill: [
      t('Limite input', 'Input limit'),
      t('Limite di elaborazione del contesto raggiunto.', 'Context processing limit reached.'),
    ],
    turns: [
      t('Limite turni', 'Turn limit'),
      t('Numero massimo di turni raggiunto.', 'Maximum turn count reached.'),
    ],
    timeout: [t('Tempo scaduto', 'Timeout'), t('Tempo massimo raggiunto.', 'Time limit reached.')],
    efficiency: [
      t('Efficienza', 'Efficiency'),
      t(
        'Risparmio rispetto al riferimento. Tempo attivo 50%, ragionamento 25%, token totali 25%.',
        'Savings against the reference. Active time 50%, reasoning 25%, total tokens 25%.',
      ),
    ],
    reasoning: [
      t('Ragionamento', 'Reasoning'),
      t(
        'Token di ragionamento su tutti i turni, inclusi nel totale.',
        'Reasoning tokens across all turns, included in total tokens.',
      ),
    ],
    generated: [
      t('Token totali', 'Total tokens'),
      t(
        'Generati in tutti i turni, incluse le chiamate agli strumenti. Input escluso.',
        'Generated across all turns, including tool calls. Excludes input.',
      ),
    ],
    active: [
      t('Attivo', 'Active'),
      t('Tempo del modello, lettura del contesto inclusa.', 'Model time including context processing.'),
    ],
    wall: [
      t('Trascorso', 'Elapsed'),
      t(
        'Durata incluse preparazione, chiamate agli strumenti e verifica.',
        'Elapsed time including setup, tools and grading.',
      ),
    ],
    rate: [
      'tok/s',
      t('Token generati per secondo attivo del modello.', 'Generated tokens per active model second.'),
    ],
  }
}

function Metric({ field }) {
  return (
    <span tabIndex={0} {...tip(...field)} onFocus={event => {
      if (event.target.matches(':focus-visible'))
        event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }}>
      {field[0]}
    </span>
  )
}

function SuitePicker({ lang: { t }, plan, jobs, selected, onPick }) {
  if (plan.lanes.length === 1 || jobs.every(j => j.suite === selected.suite))
    return <span className="rrSuite">{suiteLabel(selected.suite, t)}</span>
  return (
    <select
      value={selected.suite}
      aria-label={t('Scegli benchmark', 'Select benchmark')}
      onChange={(event) => {
        const suite = jobs.filter((j) => j.suite === event.target.value)
        onPick(
          suite.find((j) => j.variant === selected.variant && j.cap === selected.cap) ??
            suite.find((j) => j.variant === selected.variant) ??
            suite[0],
        )
      }}
    >
      {plan.lanes.map((l) => (
        <option key={l.suite} value={l.suite}>
          {suiteLabel(l.suite, t)}
        </option>
      ))}
    </select>
  )
}

function TaskReference({ pair, states, lang: { t, fmt }, onPick }) {
  const { ref, score, tokens, active, sameBudget } = pair
  const label = sameBudget
    ? arm(ref.job.variant, t)
    : fmt(ref.job.cap) + t(' token', ' tokens') + (pair.adjacent ? t(' · Livello precedente', ' · Next lower cap') : '')
  return (
    <div className="rrReference">
      <button
        type="button"
        onClick={() => onPick(ref.job)}
        aria-label={t('Apri riferimento', 'Open reference') + ' · ' + label + ' · ' + ref.job.id}
      >
        <strong>vs {label}</strong>
        <span>
          {outcome(ref, states, t)} {ref.graded && percent(fmt, ref.row.reward)}
        </span>
        <ChevronRight />
      </button>
      {score !== null ? (
        <div>
          <span>
            {t('Punteggio', 'Score')} <b>{points(fmt, score)}</b>
          </span>
          <span>
            {t('Token', 'Tokens')} <b>{signed(fmt, tokens)}</b>
          </span>
          <span>
            {t('Attivo', 'Active')} <b>{signed(fmt, active, 1, ' s')}</b>
          </span>
        </div>
      ) : (
        <span>{t('Confronto dopo entrambe le valutazioni.', 'Comparison after both grades arrive.')}</span>
      )}
    </div>
  )
}

function Selection({ cell, states, lang, names, onPick, plan, references, tracePlan }) {
  const { t, fmt } = lang
  const { job, row, state, graded } = cell
  const labels = fields(t)
  const { id, variant, cap } = job
  const facts = [
    ['reasoning', number(fmt, row?.reasoning)],
    ['generated', number(fmt, row?.generated)],
    ['rate', number(fmt, rate(row), 1)],
    ['steps', number(fmt, row?.turns)],
    ['active', duration(row?.active)],
    ['wall', duration(row?.wall)],
  ]
  const gpqa = job.suite.startsWith('gpqa-')
  const measured = !tracePlan || [row?.generated, row?.turns, row?.active, row?.wall].some(Number.isFinite)
  const status = (
    <div className="rrOutcome">
      <b className={states[state][1]}>{outcome(cell, states, t)}</b>
      {graded && !gpqa && <strong>{percent(fmt, row.reward)}</strong>}
      {graded && Number.isFinite(row?.passed) && Number.isFinite(row.expected) && (
        <span>
          {row.passed}/{row.expected} {t('test superati', 'tests passed')}
        </span>
      )}
    </div>
  )
  return (
    <div className="rrSelection">
      <div className="hmLine">
        <strong>{id} <span>·</span> {arm(variant, t)}</strong>
        {tracePlan && status}
        {!tracePlan && row && (state !== 'held' || row.turns > 0) && (
          <button
            className="hmBtn"
            onClick={() => {
              onPick(job)
              jump('home-reasoning')
            }}
          >
            {plan.capture === false ? t('Turni', 'Turns') : t('Ragionamento', 'Reasoning')}
            <ArrowUpRight />
          </button>
        )}
      </div>
      <div className="rrIdentity">
        {[names?.[variant], measured && fmt(cap) + t(' token', ' tokens')].filter(Boolean).join(' · ')}
        {graded && row.route && Number.isSafeInteger(row.decisionIndex) && (
          <div>{t('Percorso scelto', 'Selected path')} · <b>{arm(row.route,t)}</b> · {t('token n. ', 'token #')}{fmt(row.decisionIndex + 1)}</div>
        )}
      </div>
      {!tracePlan && status}
      {measured ? (
        <div className="rrFacts">
          {tracePlan && (
            <Dial frame={Number.isFinite(row?.generated) ? { count: row.generated, budget: cap } : null}
              lang={lang} label={labels.generated[0]} />
          )}
          <dl>
            {facts.map(([key, value]) => (
              <div key={key}>
                <dt>
                  <Metric field={labels[key]} />
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="rrLimits">
          <span>{t('Contesto', 'Context')} <b>{number(fmt, tracePlan.context)} tok</b></span>
          <span>{t('Limite di generazione', 'Generation limit')} <b>{fmt(cap)} tok</b></span>
        </div>
      )}
      {references.map((pair) => (
        <TaskReference
          key={pair.ref.job.index}
          pair={pair}
          states={states}
          lang={{ t, fmt }}
          onPick={onPick}
        />
      ))}
    </div>
  )
}

// Keep keyboard navigation and live follow within the scroller, without moving
// the whole page when a new task starts.
function useSelection(index, count) {
  const active = useRef(null)
  useLayoutEffect(() => {
    const item = active.current
    if (!item) return
    const list = item.closest('.hmScroll')
    // Re-align on return from the expanded reader, including picks made while hidden.
    function reveal() {
      const view = list.getBoundingClientRect()
      if (!view.width) return
      const header = list.querySelector('thead th')?.getBoundingClientRect()
      const top = header?.bottom ?? view.top
      const bounds = item.getBoundingClientRect()
      if (bounds.bottom > view.bottom) list.scrollTop += bounds.bottom - view.bottom
      else if (bounds.top < top) list.scrollTop -= top - bounds.top
      if (bounds.right > view.right) list.scrollLeft += bounds.right - view.right
      else if (header && bounds.left < header.right) list.scrollLeft -= header.right - bounds.left
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    return () => observer.disconnect()
  }, [index, count])
  return active
}

// A baseline pilot has only one cell per task. Keep the task and budget in
// view instead of making the reader switch between several one-cell grids.
function PilotList({ matrix: { cells, current }, states, lang: { t, fmt }, onPick }) {
  const active = useSelection(current.job.index, cells.length)
  return (
    <div className="hmScroll rrList">
      {cells.map((cell) => {
        const { job, row, state, graded } = cell
        return (
          <button
            key={job.index}
            aria-pressed={cell === current}
            ref={cell === current ? active : null}
            onClick={() => onPick(job)}
          >
            <b className={states[state][1]}>{states[state][0]}</b>
            <span>
              <strong>{suiteLabel(job.suite, t)}</strong>
              <small>
                {title(job.suite, job.id)} · {fmt(job.cap)}
                {t(' token', ' tokens')}
              </small>
            </span>
            <span>
              {outcome(cell, states, t)}
              {graded && <small>{percent(fmt, row.reward)}</small>}
            </span>
            <ChevronRight />
          </button>
        )
      })}
    </div>
  )
}

function Matrix({ letters, matrix: { lane, groups, current }, states, lang: { t, fmt }, onPick, names }) {
  const gpqa = lane.suite.startsWith('gpqa-')
  const frame = useRef(null)
  const selected = useSelection(current.job.variant + '/' + current.job.index, groups.length)
  function move(event, i, j) {
    const target = {
      ArrowRight: [i, j + 1],
      ArrowLeft: [i, j - 1],
      ArrowDown: [i + 1, j],
      ArrowUp: [i - 1, j],
      Home: [i, 0],
      End: [i, lane.ids.length - 1],
    }[event.key]
    if (!target) return
    event.preventDefault()
    const [y, x] = target
    const next = groups[y]?.byId.get(lane.ids[x])
    if (next) {
      frame.current
        .querySelector('tbody')
        .rows[y].cells[x + 1].querySelector('button')
        .focus({ preventScroll: true })
      onPick(next.job)
    }
  }
  const multiple = lane.caps.length > 1
  const solo = groups.every((g) => g.variant === current.job.variant)
  const visible = groups.some((g) => g.byId.get(current.job.id) === current)
  return (
    <div ref={frame} className="hmScroll rrGrid" data-gpqa={gpqa ? lane.suite : undefined}>
      <table className="hmCells" aria-label={suiteLabel(lane.suite, t)}
        aria-description={t('Usa le frecce per selezionare una prova.', 'Use the arrow keys to select a trial.')}>
        <thead>
          <tr>
            <th scope="col">{solo && multiple ? 'Budget' : t('Versione', 'Version')}</th>
            {lane.ids.map((id) => (
              <th key={id} scope="col" className={current.job.id === id ? 'on' : ''}>
                <span {...tip(title(lane.suite, id), id)}>
                  {gpqa && /^E\d+$/.test(id)
                    ? <><span className="rrPrefix">E</span>{id.slice(1)}</>
                    : title(lane.suite, id)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ key, variant, cap, byId }, i) => {
            const selectedRow = byId.get(current.job.id) === current
            const caption = [arm(variant, t), names?.[variant], fmt(cap)].filter(Boolean).join(' · ')
            return (
              <tr key={key} className={selectedRow ? 'on' : ''}>
                <th scope="row">
                  <span {...tip(variant, caption)}>
                    {solo && multiple ? fmt(cap) : arm(variant, t)}
                    {multiple && !solo && <small>{fmt(cap)}</small>}
                  </span>
                </th>
                {lane.ids.map((id, j) => {
                  const cell = byId.get(id)
                  if (!cell) return <td key={id}>—</td>
                  const { state, row, job } = cell
                  const [mark, color] = states[state]
                  const detail = [
                    outcome(cell, states, t),
                    gpqa && cell.graded && row.modelChoice
                      ? t('Risposta ', 'Answer ') + row.modelChoice
                      : cell.graded && percent(fmt, row.reward),
                    Number.isFinite(row?.generated) && fmt(row.generated) + t(' token', ' tokens'),
                    Number.isFinite(row?.wall) && duration(row.wall),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  const pressed = cell === current
                  const heading = caption + ' · ' + id
                  return (
                    <td key={id}>
                      <button
                        {...tip(heading, detail)}
                        data-u-preview=""
                        ref={pressed ? selected : null}
                        tabIndex={pressed || (!visible && i === 0 && j === 0) ? 0 : -1}
                        aria-pressed={pressed}
                        aria-label={heading + ' · ' + detail}
                        onClick={() => onPick(job)}
                        onKeyDown={(e) => move(e, i, j)}
                        className={color}
                      >
                        {letters && gpqa && cell.graded && row.modelChoice
                          ? <b className="rrLetter">{row.modelChoice}</b>
                          : <Mark state={state} mark={mark} />}
                        {cell.graded && row.end !== 'submitted' && row.end !== state && (
                          <small>{states[row.end][0]}</small>
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function RunQuestions(props) {
  const {
    lang: { t },
    feed,
    names,
    onFollow,
    following,
  } = props
  const [filter, setFilter] = useState({ query: '' })
  const [letters, showLetters] = useState(false)
  const matrix = runMatrix(props)
  if (!matrix?.current) return null
  const { groups, current, overview, cells } = matrix
  const states = grades(t, props.missingResults, current.job.suite.startsWith('gpqa-'))
  const used = new Set(cells.flatMap((c) => (c.graded ? [c.state, c.row.end] : [c.state])))
  const matches = (g) =>
    [g.variant, names?.[g.variant], g.cap].join(' ').toLowerCase().includes(filter.query.trim().toLowerCase())
  // An external pick (ranking or plan) must reveal its row even after a search.
  const key = current.job.variant + '/' + current.job.index
  const query = filter.key === key || matches(current.job) ? filter.query : ''
  const search = (query) => setFilter({ query, key })
  const reader = matrix.supplement?.variant === current.job.variant ? matrix.supplement : null
  const visible = query ? groups.filter(matches) : groups
  const stay = t('Resta su questa prova', 'Stay on this trial')
  const followLabel = following ? t('Live attivo', 'Following live') : t('Torna al live', 'Return to live')
  return (
    <section className="hmPanel hmQuestions rrQuestions" id="home-questions">
      <div className="hmLine">
        <h2>
          <Grid2X2 />
          {t('Domanda per domanda', 'Question by question')}
        </h2>
        <div className="hmPills">
          {!overview && current.job.suite.startsWith('gpqa-') && cells.some(c => c.graded && c.row.modelChoice) && (
            <div className="rrModes" role="group" aria-label={t('Mostra nella griglia', 'Show in grid')}>
              <button type="button" aria-pressed={!letters} onClick={() => showLetters(false)}>{t('Esiti', 'Outcomes')}</button>
              <button type="button" aria-pressed={letters} onClick={() => showLetters(true)}>{t('Risposte', 'Answers')}</button>
            </div>
          )}
          {!overview && (groups.length > 8 || query) ? (
            <label className="hmSearch">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                aria-label={t('Cerca versione o budget', 'Search version or budget')}
                placeholder={t('Versione o budget', 'Version or budget')}
              />
            </label>
          ) : null}
          {overview ? (
            <span className="rrSuite">
              {props.missingResults ? '—' : cells.filter((c) => c.graded).length}/{cells.length} {t('valutate', 'graded')}
            </span>
          ) : (
            <SuitePicker {...props} selected={current.job} />
          )}
          {feed?.current && feed.state === 'running' && onFollow && (
            <button
              className="hmBtn rrFollow"
              aria-pressed={following}
              title={following ? stay : followLabel}
              aria-description={following ? stay : undefined}
              onClick={() => {
                if (following) return props.onPick(current.job)
                search('')
                onFollow()
              }}
            >
              <Activity />
              {followLabel}
            </button>
          )}
        </div>
      </div>
      <div className={'rrSplit' + (props.tracePlan ? ' rrReading' : '')}>
        <div className="rrBoard">
          {overview ? (
            <PilotList {...props} matrix={matrix} states={states} />
          ) : (
            <>
              {visible.length ? (
                <Matrix {...props} letters={letters} matrix={{ ...matrix, groups: visible }} states={states} />
              ) : (
                <button className="hmBtn" onClick={() => search('')}>
                  {t('Nessuna versione. Reimposta ricerca', 'No versions. Clear search')}
                </button>
              )}
              <div className="hmLegend">
                {Object.entries(states)
                  .filter(([id]) => used.has(id))
                  .map(([id, [mark, color, label]]) => (
                    <span key={id}>
                      <b className={color}><Mark state={id} mark={mark} /></b>
                      {label}
                    </span>
                  ))}
              </div>
            </>
          )}
        </div>
        {props.tracePlan && (
          <div id="home-reasoning">
            <Reasoning lang={props.lang} neighbors={questionNeighbors(matrix)} onPick={props.onPick}
              label={outcome(current, states, t)}
              plan={reader?.plan ?? props.tracePlan} feed={reader?.feed ?? feed} selected={current.job} cell={current}
              following={following} names={names} tests={props.tests} missingResults={props.missingResults} />
          </div>
        )}
        <Selection {...props} states={states} cell={current} references={taskReferences(matrix)} />
      </div>
    </section>
  )
}

function value(r, key, fmt, base, pair) {
  if (key === 'graded') return r.graded
  if (key === 'score')
    return (
      <>
        <b>{percent(fmt, r.score)}</b>
        {pair && <small>{points(fmt, pair.delta)}</small>}
      </>
    )
  if (key === 'sensitivity') return pair?.range ? pair.range.map((v) => points(fmt, v)).join(' … ') : '—'
  if (['corrections', 'completed', 'recovered'].includes(key)) return number(fmt, pair?.[key])
  if (key === 'solved') return r.count ? r.solved + '/' + r.count : '—'
  if (key === 'gains' || key === 'losses') return r.baseline ? '—' : number(fmt, r[key])
  if (key === 'rate') return number(fmt, rate(r), 1)
  if (['reasoning', 'generated', 'active', 'wall'].includes(key)) {
    const primary = key === 'active' || key === 'wall' ? duration(r[key]) : number(fmt, r[key])
    if (r.baseline || !(base?.[key] > 0) || !Number.isFinite(r[key])) return primary
    const difference = r[key] / base[key] - 1
    return (
      <>
        {primary}
        <small>
          {difference > 0 ? '+' : ''}
          {percent(fmt, difference)}
        </small>
      </>
    )
  }
  if (key === 'efficiency') return (r.efficiency > 0 ? '+' : '') + percent(fmt, r.efficiency)
  return number(fmt, r[key])
}

export function RunRanking(props) {
  const {
    lang: { t, fmt },
    plan,
    names,
    onPick,
  } = props
  const [budget, switchAxis] = useState(false)
  const [details, expand] = useState(false)
  const matrix = runMatrix(props)
  if (!matrix?.current) return null
  const {
    lane,
    overview,
    current: { job },
  } = matrix
  const many = plan.variants.length > 1
  const byBudget = lane.caps.length > 1 && (budget || !many)
  const standings = runStandings(matrix, byBudget)
  const { rows, shared } = standings
  const evidence = pairedScores(standings, lane.ids)
  const leader = shared > 1 && rows[1]?.rank !== 1 ? rows[0] : null
  const fieldsByKey = fields(t)
  const paired = !overview && rows.length > 1
  const graded = rows.some((r) => r.graded)
  const gpqa = paired && lane.suite.startsWith('gpqa-')
  const showReadings = gpqa && rows.some(r => r.reading?.reviewed)
  if (gpqa) Object.assign(fieldsByKey, {
    semantic: [t('Semantica', 'Semantic'), t(
      'Scelte corrette includendo le risposte fuori formato interpretate. Le incomplete restano nel totale.',
      'Correct choices including reviewed format failures. Unfinished answers remain in the total.')],
    solved: [t('Corrette','Correct'), t('Risposte corrette rispetto a tutte le domande confrontate.', 'Correct answers out of all compared questions.')],
    score: [t('Accuratezza','Accuracy'), t('Quota di risposte corrette. Lo scarto è in punti percentuali rispetto a Originale.', 'Share of correct answers. The difference is in percentage points vs Original.')],
    failed: [t('Errate','Wrong'), t('Risposte valide che scelgono una lettera errata.', 'Valid answers choosing the wrong option.')],
    invalid: [t('Non valide','Invalid'), t('Risposte che non rispettano il formato richiesto.', 'Answers that fail the required format.')],
    cutoffs: [t('Incomplete','Unfinished'), t('Prove che esauriscono il budget prima di concludere.', 'Trials that use the full budget before finishing.')],
  })
  const cols = !graded && !details ? ['graded'] : gpqa && !details && shared === lane.ids.length ? [
    'solved', 'score', 'gains', 'losses', 'failed', 'invalid', 'cutoffs', 'generated', 'active', 'efficiency',
  ] : [
    'graded',
    'score',
    ...(paired && details ? ['sensitivity'] : []),
    'solved',
    ...(paired ? ['gains', 'losses'] : []),
    ...(paired && details ? ['corrections', 'recovered', ...(gpqa ? [] : ['completed'])] : []),
    ...(paired || details ? ['failed', 'invalid'] : []),
    'cutoffs',
    ...(details && !gpqa ? ['limit', 'timeout', 'prefill', 'turns'] : []),
    ...(paired ? ['efficiency'] : []),
    'reasoning',
    'generated',
    'rate',
    'active',
    'wall',
  ]
  if (showReadings) cols.splice(cols.indexOf('solved') + 1, 0, 'semantic')
  const change = byBudget ? 'variant' : 'cap'
  const choices = byBudget ? plan.variants : lane.caps
  const describe = (g) => (overview ? suiteLabel(g.suite, t) : byBudget ? fmt(g.cap) : arm(g.variant, t))
  const baseline = rows.find((r) => r.baseline)
  const added = matrix.supplement && rows.find(r => r.group.variant === matrix.supplement.variant)
  function metric(r, key) {
    if (props.missingResults && !r.graded) return '—'
    if (key === 'semantic') {
      const { correct, pending, conflicts } = r.reading
      return <>
        {pending ? '—' : correct + '/' + shared}
        {pending > 0 && <small>{pending} {t('da leggere', 'pending')}</small>}
        {conflicts > 0 && <small>{conflicts} {t('in dubbio', 'unclear')}</small>}
      </>
    }
    const pair = evidence.get(r.group.key)
    const changes = pair?.changes[key]
    if (!changes?.length) return value(r, key, fmt, shared ? baseline : null, pair)
    const next = changes[(changes.indexOf(job.id) + 1) % changes.length]
    const focus = r.group.byId.get(next).job
    const action = t('Apri domanda', 'Open question') + ' · ' + next
    return (
      <button
        className="rrChange"
        type="button"
        onClick={() => {
          onPick(focus)
          if (props.visit) props.visit('questions')
          else jump('home-questions')
        }}
        aria-label={fieldsByKey[key][0] + ' ' + changes.length + ' · ' + action}
        {...tip(action, changes.join(' · '))}
      >
        {number(fmt, changes.length)}
        <ChevronRight />
      </button>
    )
  }
  const metrics = details ? t('Meno colonne', 'Fewer columns') : t('Tutte le metriche', 'All metrics')
  const controls = overview ? (
    <span className="rrSuite">
      {arm(job.variant, t)} · {names?.[job.variant]}
    </span>
  ) : (
    <>
      <SuitePicker {...props} selected={job} />
      {many && lane.caps.length > 1 && (
        <select
          value={byBudget ? 'budgets' : 'versions'}
          aria-label={t('Confronta per', 'Compare by')}
          onChange={(e) => switchAxis(e.target.value === 'budgets')}
        >
          <option value="versions">{t('Versioni', 'Versions')}</option>
          <option value="budgets">{t('Budget', 'Budgets')}</option>
        </select>
      )}
      {choices.length > 1 ? (
        <select
          aria-label={byBudget ? t('Versione', 'Version') : 'Budget'}
          value={job[change]}
          onChange={(e) => {
            const target = matrix.groups.find(
              (g) =>
                String(g[change]) === e.target.value &&
                (byBudget ? g.cap === job.cap : g.variant === job.variant),
            )
            onPick(target.byId.get(job.id).job)
          }}
        >
          {choices.map((v) => (
            <option key={v} value={v}>
              {byBudget ? v : fmt(v) + t(' token', ' tokens')}
            </option>
          ))}
        </select>
      ) : (
        <span className="rrSuite">
          {byBudget ? arm(job.variant, t) : fmt(job.cap) + t(' token', ' tokens')}
        </span>
      )}
    </>
  )
  return (
    <RankingSection t={t} controls={controls} pilot={overview && !!props.visit}>
      <div className="hmLine hmRankTools rrRankTools">
        <span>
          {props.missingResults ?? (overview ? (
            t(
              'Pilota del budget. Punteggi separati per benchmark, senza graduatoria.',
              'Budget pilot. Each benchmark is scored separately, without ranks.',
            )
          ) : shared ? (
            <>
              {shared}/{lane.ids.length} {t('domande comuni', 'shared questions')} · vs{' '}
              {describe(baseline.group)}
              <span className="rrScope">
                {shared === 1
                  ? t('Una sola prova. Risultato esplorativo.', 'One task. Exploratory result.')
                  : shared < lane.ids.length
                    ? t('Classifica parziale', 'Partial ranking')
                    : t('Confronto descrittivo', 'Descriptive comparison')}
              </span>
            </>
          ) : !graded ? (
            t('In attesa delle prime valutazioni', 'Awaiting first grades')
          ) : paired ? (
            t(
              'Valutazioni individuali. La classifica parte dalla prima domanda comune.',
              'Individual results. Ranking starts at the first shared question.',
            )
          ) : (
            t('Una sola versione. Nessun confronto.', 'One version. No comparison.')
          ))}
        </span>
        <button className="hmBtn" aria-pressed={details} onClick={() => expand(!details)}>
          {metrics}
        </button>
      </div>
      {showReadings && (
        <p className="rrSensitivity">{t(
          'La classifica segue il voto originale. «Semantica» include le scelte leggibili fuori formato. Le risposte dubbie restano senza credito. La revisione è esplorativa.',
          'Ranking uses the original grade. Semantic includes interpretable format failures. Unclear answers earn no credit. This review is exploratory.',
        )}</p>
      )}
      {added && baseline && shared > 0 && (
        <div className="rrSupplement">
          <b>{added.group.variant} · {added.solved}/{shared}</b>
          <span>{t('Sessione nativa abbinata · tempi indicativi', 'Matched native session · descriptive timing')}</span>
          {evidence.get(added.group.key)?.changes.gains.map(id => (
            <button type="button" className="hmBtn" key={id} onClick={() => {
              onPick(added.group.byId.get(id).job)
              props.visit('questions')
            }}>
              {id} · {baseline.group.byId.get(id).state === 'failed' ? t('Errore corretto','Wrong → correct') : t('Recuperata','Recovered')}
              <ChevronRight />
            </button>
          ))}
          <button type="button" className="hmBtn" onClick={() => props.visit('analysis')}>
            {t('Vedi analisi', 'View analysis')} <ArrowUpRight />
          </button>
        </div>
      )}
      {paired && details && shared > 0 && (
        <p className="rrSensitivity">
          {t(
            'Δ in punti percentuali rispetto al riferimento. Con almeno due prove comuni, l’intervallo mostra quanto varia lo scarto escludendo una prova alla volta. È un controllo di sensibilità.',
            'Δ shows the difference in percentage points vs the reference. From two shared tasks, the range shows sensitivity to omitting each task in turn. It is not a confidence interval.',
          )}
        </p>
      )}
      <div className="hmScroll rrRanking" data-compact={!graded && !details} data-panel={gpqa && rows.length <= 8}>
        <table
          aria-label={
            (overview ? job.variant : suiteLabel(lane.suite, t)) + ' · ' + t('Classifica', 'Ranking')
          }
        >
          <thead>
            <tr>
              <th scope="col">{overview ? 'Benchmark' : byBudget ? 'Budget' : t('Versione', 'Version')}</th>
              {cols.map((key) => (
                <th key={key} scope="col">
                  <Metric field={fieldsByKey[key]} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const { group: g } = r
              const selected = (g.byId.get(job.id) ?? g.byId.values().next().value).job
              return (
                <tr key={g.key} className={r === leader ? 'winner' : r.baseline ? 'base' : ''}>
                  <th scope="row">
                    <button
                      onClick={() => {
                        onPick(selected)
                        if (props.visit) props.visit('questions')
                        else jump('home-questions')
                      }}
                      data-u-preview=""
                      {...tip(describe(g), t('Apri domanda', 'Open question') + ' · ' + selected.id)}
                    >
                      {paired && <small>{r.rank ?? '·'}</small>}
                      <span>
                        <strong>{describe(g)}</strong>
                        <em>
                          {overview
                            ? fmt(g.cap) + t(' token', ' tokens')
                            : byBudget
                              ? g.variant
                              : names?.[g.variant]}
                        </em>
                      </span>
                      <ChevronRight />
                    </button>
                  </th>
                  {cols.map((key) => (
                    <td
                      key={key}
                      className={
                        key === 'losses' && r.losses ? 'hmBad' : key === 'gains' && r.gains ? 'hmGood' : ''
                      }
                    >
                      {metric(r, key)}
                      {key === 'graded' && '/' + g.byId.size}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {paired && (
        <details>
          <summary>{t('Come leggere la classifica', 'How to read the ranking')}</summary>
          <p>
            {t(
              'Valutate mostra tutti gli esiti verificati. La classifica usa solo le domande verificate per ogni riga. Conta prima il punteggio medio, poi le soluzioni complete, le perdite, le prove non valide o interrotte e infine l’efficienza.',
              'Graded counts all verified attempts. Ranking uses only questions graded in every row. Mean score comes first, then full solutions, fewer losses, fewer invalid or cutoff attempts and finally efficiency.',
            )}
          </p>
          <p>
            {t(
              'Seleziona un guadagno o una perdita per aprire la domanda. Ripeti per passare alla successiva. Le nuove soluzioni includono correzioni, recuperi e passaggi dal punteggio parziale a quello pieno.',
              'Select a gain or loss to open the task. Select it again to cycle through the matching tasks. New full scores include fixes, recoveries and upgrades from partial credit.',
            )}
          </p>
          <p>
            {gpqa ? t('Le risposte errate, non valide e incomplete restano nel denominatore.',
              'Wrong, invalid and unfinished answers stay in the denominator.') : t(
              'Un file salvato al limite può superare la verifica. Sotto token e tempi, i valori negativi indicano risparmio. L’efficienza pesa il tempo attivo al 50%, il ragionamento e i token totali al 25% ciascuno. I pareggi condividono la posizione.',
              'Saved files may pass even at a cutoff. Negative changes under tokens and times show savings. Efficiency weights active time at 50%, reasoning and total tokens at 25% each. Ties share the same rank.',
            )}
            {gpqa && ' ' + t('L’efficienza combina i risparmi di tempo attivo (50%), ragionamento (25%) e token totali (25%). Tempi di sessioni diverse possono sciogliere un pareggio senza indicare un vantaggio replicabile.',
              'Efficiency combines savings in active time (50%), reasoning (25%) and total tokens (25%). Timing across sessions can break a tie without showing a repeatable advantage.')}
          </p>
        </details>
      )}
    </RankingSection>
  )
}
