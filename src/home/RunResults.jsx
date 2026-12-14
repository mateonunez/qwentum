import { useLayoutEffect, useRef, useState } from 'react'
import { Activity, ArrowUpRight, ChevronRight, Grid2X2, Search } from 'lucide-react'
import { transferNames } from '../transfer.js'
import { duration } from '../unifiedView.js'
import { tasks } from './budgetResults.js'
import { runMatrix, runStandings } from './runResults.js'
import { jump, RankingSection } from './RunBoard'
import './runResults.css'

const number = (fmt, v, d = 0) => (Number.isFinite(v) ? fmt(v, d) : '—')
const percent = (fmt, v) => (Number.isFinite(v) ? fmt(v * 100, 1) + '%' : '—')
const rate = (r) => (r?.active > 0 && Number.isFinite(r.generated) ? r.generated / r.active : null)
const title = (suite, id) => tasks.find((q) => q.suite === suite && id === q.id)?.label ?? id
const tip = (label, help) => ({ 'data-u-tip': label, 'aria-description': help })

function grades(t) {
  return {
    solved: ['✓', 'g0', t('Risolta', 'Solved')],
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
    pending: ['·', 'g4', t('In attesa', 'Pending')],
  }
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
        'Media dei punteggi. Ogni progetto pesa uguale, anche se ha più test.',
        'Mean reward. Projects have equal weight regardless of test count.',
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
    <span tabIndex={0} {...tip(...field)}>
      {field[0]}
    </span>
  )
}

function SuitePicker({ lang: { t }, plan, jobs, selected, onPick }) {
  if (plan.lanes.length === 1) return <span className="rrSuite">{transferNames[selected.suite]}</span>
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
          {transferNames[l.suite]}
        </option>
      ))}
    </select>
  )
}

function Selection({ cell, states, lang: { t, fmt }, names, onPick }) {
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
  return (
    <div className="rrSelection">
      <div className="hmLine">
        <strong>{id}</strong>
        {row && state !== 'held' && (
          <button
            className="hmBtn"
            onClick={() => {
              onPick(job)
              jump('home-reasoning')
            }}
          >
            {t('Ragionamento', 'Reasoning')}
            <ArrowUpRight />
          </button>
        )}
      </div>
      <div className="rrIdentity">
        {[variant, names?.[variant], fmt(cap) + t(' token', ' tokens')].filter(Boolean).join(' · ')}
      </div>
      <div className="rrOutcome">
        <b className={states[state][1]}>{outcome(cell, states, t)}</b>
        {graded && <strong>{percent(fmt, row.reward)}</strong>}
        {graded && Number.isFinite(row.passed) && Number.isFinite(row.expected) && (
          <span>
            {row.passed}/{row.expected} {t('test superati', 'tests passed')}
          </span>
        )}
      </div>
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
  )
}

// A baseline pilot has only one cell per task. Keep the task and budget in
// view instead of making the reader switch between several one-cell grids.
function PilotList({ matrix: { cells, current }, states, lang: { t, fmt }, onPick }) {
  const active = useRef(null)
  useLayoutEffect(() => {
    const item = active.current
    if (!item) return
    const list = item.parentElement
    const view = list.getBoundingClientRect()
    const bounds = item.getBoundingClientRect()
    if (bounds.bottom > view.bottom) list.scrollTop += bounds.bottom - view.bottom
    if (bounds.top < view.top) list.scrollTop -= view.top - bounds.top
  }, [current.job.index])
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
              <strong>{transferNames[job.suite]}</strong>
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

// Keep keyboard navigation and live follow within the scroller, without moving
// the whole page when a new task starts.
function Matrix({ matrix: { lane, groups, current }, states, lang: { t, fmt }, onPick, names }) {
  const frame = useRef(null)
  const selected = useRef(null)
  useLayoutEffect(() => {
    const cell = selected.current
    if (!cell) return
    const box = frame.current.getBoundingClientRect()
    const pos = cell.getBoundingClientRect()
    const first = frame.current.querySelector('thead th').getBoundingClientRect()
    if (pos.bottom > box.bottom) frame.current.scrollTop += pos.bottom - box.bottom + 4
    else if (pos.top < first.bottom) frame.current.scrollTop -= first.bottom - pos.top + 4
    if (pos.right > box.right) frame.current.scrollLeft += pos.right - box.right + 4
    else if (pos.left < first.right) frame.current.scrollLeft -= first.right - pos.left + 4
  }, [current.job.index, groups.length])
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
    <div ref={frame} className="hmScroll rrGrid">
      <table className="hmCells" aria-label={transferNames[lane.suite]}>
        <thead>
          <tr>
            <th scope="col">{solo && multiple ? 'Budget' : t('Versione', 'Version')}</th>
            {lane.ids.map((id) => (
              <th key={id} scope="col" className={current.job.id === id ? 'on' : ''}>
                <span {...tip(title(lane.suite, id), id)}>{title(lane.suite, id)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ key, variant, cap, byId }, i) => {
            const selectedRow = byId.get(current.job.id) === current
            const caption = [variant, names?.[variant], fmt(cap)].filter(Boolean).join(' · ')
            return (
              <tr key={key} className={selectedRow ? 'on' : ''}>
                <th scope="row">
                  <span {...tip(variant, caption)}>
                    {solo && multiple ? fmt(cap) : variant}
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
                    cell.graded && percent(fmt, row.reward),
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
                        {mark}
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
  const [query, search] = useState('')
  const matrix = runMatrix(props)
  if (!matrix?.current) return null
  const { groups, current, overview, cells } = matrix
  const states = grades(t)
  const used = new Set(cells.flatMap((c) => (c.graded ? [c.state, c.row.end] : [c.state])))
  const visible = groups.filter((g) =>
    [g.variant, names?.[g.variant], g.cap].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <section className="hmPanel hmQuestions rrQuestions" id="home-questions">
      <div className="hmLine">
        <h2>
          <Grid2X2 />
          {t('Domanda per domanda', 'Question by question')}
        </h2>
        <div className="hmPills">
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
              {cells.filter((c) => c.graded).length}/{cells.length} {t('valutate', 'graded')}
            </span>
          ) : (
            <SuitePicker {...props} selected={current.job} />
          )}
          {feed?.current && onFollow && (
            <button
              className="hmBtn"
              aria-pressed={following}
              onClick={() => {
                search('')
                onFollow()
              }}
            >
              <Activity />
              {t('Segui live', 'Follow live')}
            </button>
          )}
        </div>
      </div>
      <div className="rrSplit">
        {overview ? (
          <PilotList {...props} matrix={matrix} states={states} />
        ) : (
          <div className="rrBoard">
            {visible.length ? (
              <Matrix {...props} matrix={{ ...matrix, groups: visible }} states={states} />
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
                    <b className={color}>{mark}</b>
                    {label}
                  </span>
                ))}
            </div>
          </div>
        )}
        <Selection {...props} states={states} cell={current} />
      </div>
    </section>
  )
}

function value(r, key, fmt, base) {
  if (key === 'graded') return r.graded
  if (key === 'score') return <b>{percent(fmt, r.score)}</b>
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
  const { rows, shared } = runStandings(matrix, byBudget)
  const fieldsByKey = fields(t)
  const paired = !overview && rows.length > 1
  const cols = [
    'graded',
    'score',
    'solved',
    ...(paired ? ['gains', 'losses'] : []),
    ...(paired || details ? ['failed', 'invalid'] : []),
    'cutoffs',
    ...(details ? ['limit', 'timeout', 'prefill', 'turns'] : []),
    ...(paired ? ['efficiency'] : []),
    'reasoning',
    'generated',
    'rate',
    'active',
    'wall',
  ]
  const change = byBudget ? 'variant' : 'cap'
  const choices = byBudget ? plan.variants : lane.caps
  const describe = (g) => (overview ? transferNames[g.suite] : byBudget ? fmt(g.cap) : g.variant)
  const baseline = rows.find((r) => r.baseline)
  const graded = rows.some((r) => r.graded)
  const metrics = details ? t('Meno colonne', 'Fewer columns') : t('Tutte le metriche', 'All metrics')
  const controls = overview ? (
    <span className="rrSuite">
      {job.variant} · {names?.[job.variant]}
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
        <span className="rrSuite">{byBudget ? job.variant : fmt(job.cap) + t(' token', ' tokens')}</span>
      )}
    </>
  )
  return (
    <RankingSection t={t} controls={controls}>
      <div className="hmLine hmRankTools rrRankTools">
        <span>
          {overview ? (
            t(
              'Solo riferimento. Ogni benchmark ha un punteggio indipendente.',
              'Baseline only. Each benchmark is scored separately.',
            )
          ) : shared ? (
            <>
              {shared}/{lane.ids.length} {t('domande comuni', 'shared questions')} · vs{' '}
              {describe(baseline.group)}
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
          )}
        </span>
        <button className="hmBtn" aria-pressed={details} onClick={() => expand(!details)}>
          {metrics}
        </button>
      </div>
      <div className="hmScroll rrRanking">
        <table
          aria-label={
            (overview ? job.variant : transferNames[lane.suite]) + ' · ' + t('Classifica', 'Ranking')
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
                <tr key={g.key} className={r.rank === 1 ? 'winner' : r.baseline ? 'base' : ''}>
                  <th scope="row">
                    <button
                      onClick={() => {
                        onPick(selected)
                        jump('home-questions')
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
                      {value(r, key, fmt, shared ? baseline : null)}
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
              'Un file salvato al limite può superare la verifica. Sotto token e tempi, i valori negativi indicano risparmio. L’efficienza pesa il tempo attivo al 50%, il ragionamento e i token totali al 25% ciascuno. I pareggi condividono la posizione.',
              'Saved files may pass even at a cutoff. Negative changes under tokens and times show savings. Efficiency weights active time at 50%, reasoning and total tokens at 25% each. Ties share the same rank.',
            )}
          </p>
        </details>
      )}
    </RankingSection>
  )
}
