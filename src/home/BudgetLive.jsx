import nights from '../../benchmark/transfer-nights-v1.json'
import { RankingSection } from './RunBoard'
import { useLayoutEffect, useRef, useState } from 'react'
import { Activity, Grid2X2, ListChecks } from 'lucide-react'
import { pilotCaps, pilotSize, pilotTasks, transferNames } from '../transfer.js'
import { duration } from '../unifiedView.js'
import {
  attempt,
  focusSlot,
  compareBudgets,
  matches,
  nextSlot,
  slots,
  suites,
  summarize,
  tasks,
} from './budgetResults.js'

const number = (fmt, v, digits = 0) => (Number.isFinite(v) ? fmt(v, digits) : '—')
const percent = (fmt, v) => (Number.isFinite(v) ? fmt(100 * v, 1) + '%' : '—')
const tip = (label, text) => ({ 'data-u-tip': label, 'aria-description': text })
const marks = {
  solved: '✓',
  partial: '◐',
  failed: '×',
  limit: '…',
  timeout: '◷',
  invalid: '!',
  held: 'Ⅱ',
  pending: '·',
  running: '●',
}

export function labels(t) {
  return {
    solved: t('Risolta', 'Solved'),
    partial: t('Parziale', 'Partial'),
    failed: t('Errata', 'Failed'),
    limit: t('Limite', 'Token limit'),
    timeout: t('Tempo scaduto', 'Timeout'),
    invalid: t('Formato', 'Invalid'),
    held: t('Sospesa', 'On hold'),
    pending: t('In attesa', 'Pending'),
    running: t('In corso', 'Running'),
    submitted: t('Consegnata', 'Submitted'),
    starting: t('Avvio', 'Starting'),
    generating: t('Generazione', 'Generating'),
    verifying: t('Verifica', 'Grading'),
    capacity: t('Lean richiede 16 GiB e 4 CPU', 'Lean requires 16 GiB and 4 CPUs'),
    image: t('Immagine da preparare', 'Image pending'),
    infrastructure: t('Verifica tecnica necessaria', 'Technical review needed'),
  }
}

function outcome({ row, state }) {
  if (state === 'running') return state
  if (row?.reward === 1) return 'solved'
  if (row?.reward > 0) return 'partial'
  return state === 'submitted' ? 'failed' : state
}

function Columns({ lang, fields }) {
  const { t } = lang
  const headers = {
    suite: ['Benchmark'],
    version: [t('Versione', 'Version')],
    failed: [
      t('Errate', 'Failed'),
      t('Consegne verificate con punteggio zero.', 'Graded submissions with zero reward.'),
    ],
    cap: ['Budget'],
    count: [
      t('Valutate', 'Graded'),
      t('Tentativi verificati sul totale previsto.', 'Graded attempts out of all planned attempts.'),
    ],
    cutoffs: [
      t('Limiti e timeout', 'Cutoffs'),
      t(
        'Tentativi che esauriscono token o tempo sul totale previsto.',
        'Token limits and timeouts out of all planned attempts.',
      ),
    ],
    solved: [
      t('Risolte', 'Solved'),
      t('Prove con punteggio pieno, anche al limite.', 'Full scores, including files saved at the limit.'),
    ],
    score: [
      t('Punteggio', 'Score'),
      t(
        'Media delle prove valutate. In NL2Repo ogni progetto pesa uguale e può ottenere un punteggio parziale.',
        'Mean reward on graded tasks. Each NL2Repo project has equal weight and may receive partial credit.',
      ),
    ],
    limit: [
      t('Limite', 'Limit'),
      t(
        'Tentativi che esauriscono i token. Il risultato dei file viene contato anche in questo caso.',
        'Attempts that ran out of tokens. Saved files still count towards the score.',
      ),
    ],
    invalid: [
      t('Formato', 'Invalid'),
      t(
        'Invii non validi, separati dai limiti di tempo e di token.',
        'Invalid actions, separate from timeouts and token limits.',
      ),
    ],
    timeout: [
      t('Scadute', 'Timeout'),
      t('Tentativi che esauriscono il tempo.', 'Attempts that ran out of time.'),
    ],
    reasoning: [
      t('Ragionamento', 'Reasoning'),
      t(
        'Token di ragionamento su tutti i turni, inclusi nel totale.',
        'Reasoning tokens across turns, included in total tokens.',
      ),
    ],
    generated: [
      t('Token totali', 'Total tokens'),
      t(
        'Token generati, inclusi ragionamento e chiamate agli strumenti. Input escluso.',
        'Generated tokens including reasoning and tool calls. Excludes input.',
      ),
    ],
    active: [
      t('Attivo', 'Active'),
      t('Tempo del modello, lettura del contesto inclusa.', 'Model time including prompt processing.'),
    ],
    wall: [
      t('Totale', 'Elapsed'),
      t(
        'Tempo complessivo con avvio, strumenti e verifica. Le pause tra prove sono escluse.',
        'Elapsed time including setup, tools and grading. Excludes pauses between attempts.',
      ),
    ],
    rate: [
      'tok/s',
      t(
        'Token generati divisi per i secondi attivi del modello.',
        'Generated tokens divided by active model seconds.',
      ),
    ],
    end: [
      t('Fine', 'End'),
      t(
        'Motivo di fine della generazione, distinto dal punteggio dei file.',
        'How generation ended, independent of the file score.',
      ),
    ],
    decision: [
      t('Selezione', 'Selection'),
      t(
        'Un budget è escluso se almeno metà delle prove previste esaurisce token o tempo.',
        'A cap is excluded if at least half the scheduled attempts run out of time or tokens.',
      ),
    ],
  }
  return (
    <thead>
      <tr>
        {fields.map((field) => {
          const [label, help] = headers[field]
          return (
            <th key={field} scope="col">
              {help ? (
                <span tabIndex={0} {...tip(label, help)}>
                  {label}
                </span>
              ) : (
                label
              )}
            </th>
          )
        })}
      </tr>
    </thead>
  )
}

function Usage({ data, fmt }) {
  const ratio = data.generated > 0 && data.reasoning != null ? data.reasoning / data.generated : null
  return (
    <>
      <td>
        {ratio != null && (
          <span
            className="bpBar"
            {...tip(percent(fmt, ratio), number(fmt, data.reasoning) + ' / ' + fmt(data.generated) + ' tok')}
          >
            <i style={{ width: ratio * 100 + '%' }} />
          </span>
        )}
        {number(fmt, data.reasoning)}
      </td>
      <td>{number(fmt, data.generated)}</td>
      <td>{duration(data.active)}</td>
      <td>{duration(data.wall)}</td>
    </>
  )
}

export function LiveStatus({ feed, lang, pinned }) {
  const { t, fmt } = lang
  const active = feed?.current
  const next = nextSlot(feed)
  const copy = labels(t)
  const message = {
    preparing: t('Preparazione isolata di Coq', 'Preparing Coq in isolation'),
    pressure: t('Ripresa manuale dopo il controllo della memoria.', 'Manual resume after a memory check.'),
    watchdog: t(
      'Controlla la durata del processo prima di riprendere.',
      'Review worker duration before resuming.',
    ),
    power: t(
      'Ripresa automatica con alimentazione e carica al 70%.',
      'Resumes automatically on AC at 70% charge.',
    ),
    checking: t('Controllo dei prerequisiti', 'Checking prerequisites'),
    stale: t(
      'Dati salvati. Stato del processo non disponibile.',
      'Saved results. Worker status unavailable.',
    ),
    complete: t('Pilot completato', 'Pilot complete'),
    review: t('Verifica le prove sospese.', 'Review held attempts.'),
  }[feed?.state]
  const held = [...new Set(feed?.holds.map((h) => copy[h.reason] ?? h.reason))]
  return (
    <div className="bpSchedule">
      {active && pinned && (
        <b>
          <Activity /> {t('Live ora', 'Live now')} · {active.id} · {fmt(active.cap)} tok
        </b>
      )}
      {message && <span>{message}</span>}
      {(next || held.length > 0) && (
        <div className="bpQueue">
          {next && (
            <span>
              {t('Prossima', 'Next')} · <b>{next.id}</b> · {fmt(next.cap)} tok
            </span>
          )}
          {held.length > 0 && (
            <span>
              {t('Sospese', 'On hold')} {feed.holds.length} · {held.join(' · ')}
            </span>
          )}
        </div>
      )}
      {Number.isFinite(feed?.updated) && (
        <time dateTime={new Date(feed.updated).toISOString()}>
          {t('Dati delle', 'Updated')} {new Date(feed.updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
        </time>
      )}
    </div>
  )
}

export function Overview({ feed, lang, selected, pick }) {
  const { t, fmt } = lang
  const cap = selected.cap
  const graded = feed?.rows.length
  const all = summarize(feed?.rows ?? [])
  return (
    <section className="panel rBoard bpOverview">
      <div className="row">
        <h2>
          <ListChecks />
          {t('Piano di confronto', 'Comparison plan')}
        </h2>
        <span className="bpTotal">
          {all.count > 0 && (
            <>
              {t('Risolte', 'Solved')}{' '}
              <b>
                {all.solved}/{all.count}
              </b>{' '}
              · {t('Tempo totale', 'Elapsed')} <b>{duration(all.wall)}</b> ·{' '}
            </>
          )}
          {t('Valutate', 'Graded')}{' '}
          <b>
            {graded ?? '—'}/{slots.length}
          </b>
        </span>
      </div>
      <progress
        className="uTrack"
        max={slots.length}
        value={graded ?? 0}
        aria-label={t('Avanzamento del pilot', 'Pilot progress')}
      />

      <div className="rLanes bpCaps" role="group" aria-label={t('Budget da esplorare', 'Inspect budget')}>
        {pilotCaps.map((n, i) => {
          const rows = feed?.rows.filter((r) => r.cap === n)
          const live = feed?.current?.cap === n
          return (
            <button
              key={n}
              aria-pressed={cap === n}
              onClick={() => {
                pick({ ...selected, cap: n })
              }}
            >
              <strong>
                <span>0{i + 1}</span> {fmt(n)} tok {live && <Activity />}
              </strong>
              <b>
                {rows?.length ?? '—'}/{pilotSize}
              </b>
              <progress value={rows?.length ?? 0} max={pilotSize} aria-label={fmt(n) + ' tok'} />
            </button>
          )
        })}
      </div>
      <div className="bpScroll">
        <table className="bpTable">
          <Columns
            lang={lang}
            fields={[
              'suite',
              'count',
              'solved',
              'score',
              'limit',
              'timeout',
              'invalid',
              'reasoning',
              'generated',
              'active',
              'wall',
            ]}
          />
          <tbody>
            {suites.map((suite) => {
              const rows = feed?.rows.filter((r) => r.suite === suite && r.cap === cap) ?? []
              const stats = summarize(rows)
              const active = feed?.current
              return (
                <tr key={suite} className={suite === selected.suite ? 'bpChosen' : ''}>
                  <th scope="row">
                    <button
                      onClick={() =>
                        pick(
                          active?.suite === suite && active.cap === cap
                            ? active
                            : (rows.at(-1) ?? slots.find((s) => s.suite === suite && s.cap === cap)),
                        )
                      }
                    >
                      {transferNames[suite]}
                    </button>
                  </th>
                  <td>
                    {feed ? stats.count : '—'}/{pilotTasks[suite].length}
                  </td>
                  <td>{stats.solved ?? '—'}</td>
                  <td>{percent(fmt, stats.score)}</td>
                  <td className={stats.limit ? 'bpLimit' : ''}>{stats.limit ?? '—'}</td>
                  <td>{stats.timeout ?? '—'}</td>
                  <td>{stats.invalid ?? '—'}</td>
                  <Usage data={stats} fmt={fmt} />
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function AttemptDetails({ feed, lang, selected, pick, viewReasoning }) {
  const { t, fmt } = lang
  const text = labels(t)
  const { row, reason, state } = attempt(feed, selected)
  const more = [
    [t('Turni', 'Turns'), number(fmt, row?.turns)],
    ['Input', number(fmt, row?.inputs) + ' tok'],
    [t('Strumenti', 'Tools'), number(fmt, row?.toolSeconds, 1) + ' s'],
    [t('Verifica', 'Grading'), number(fmt, row?.verifySeconds, 1) + ' s'],
    [
      t('Test superati', 'Tests passed'),
      row?.expected != null && row?.passed != null ? fmt(row.passed) + '/' + fmt(row.expected) : null,
    ],
  ]
  return (
    <div className="bpDetail">
      <div className="bpDetailTitle">
        <b>{selected.id}</b>
        <span>
          {transferNames[selected.suite]} · {fmt(selected.cap)} tok
        </span>
        <button className="bpInspect" onClick={viewReasoning}>
          {t('Vedi ragionamento', 'View reasoning')} ↑
        </button>
      </div>
      <div className="bpScroll">
        <table className="bpTable">
          <Columns
            lang={lang}
            fields={['cap', 'end', 'score', 'reasoning', 'generated', 'active', 'wall', 'rate']}
          />
          <tbody>
            {pilotCaps.map((cap) => {
              const slot = { ...selected, cap }
              const entry = attempt(feed, slot)
              const item = entry.row
              const key = outcome(entry)
              return (
                <tr key={cap} className={selected.cap === cap ? 'bpChosen' : ''}>
                  <th scope="row">
                    <button onClick={() => pick(slot)}>{fmt(cap)}</button>
                  </th>
                  <td className={'bpEnd bp-' + entry.state}>
                    {text[item?.phase] ?? text[entry.state] ?? '—'}
                  </td>
                  <td className={'bp-' + key}>{percent(fmt, item?.reward)}</td>
                  <Usage data={item ?? {}} fmt={fmt} />
                  <td>{item?.active > 0 ? number(fmt, item.generated / item.active, 1) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="bpMeta">
        {row ? (
          more.map(
            ([label, value]) =>
              value && (
                <span key={label}>
                  {label} <b>{value}</b>
                </span>
              ),
          )
        ) : (
          <span>{text[reason] ?? text[state]}</span>
        )}
      </div>
    </div>
  )
}

export function TaskMatrix({ feed, lang, selected, pick, pinned, follow, viewReasoning }) {
  const { t, fmt } = lang
  const text = labels(t)
  const grid = useRef(null)
  useLayoutEffect(() => {
    const box = grid.current
    const cell = box.querySelector('[aria-pressed="true"]')
    if (!cell) return
    const left = cell.getBoundingClientRect().left - box.getBoundingClientRect().left
    if (left < 66 || left + cell.offsetWidth > box.clientWidth)
      box.scrollLeft += left + cell.offsetWidth / 2 - box.clientWidth / 2
  }, [selected.id, selected.cap])
  const visible = new Set(slots.map((slot) => outcome(attempt(feed, slot))))
  return (
    <section className="hmPanel hmQuestions" id="home-questions">
      <div className="hmLine">
        <h2>
          <Grid2X2 />
          {t('Domanda per domanda', 'Question by question')}
        </h2>
        <div className="bpLegend">
          {Object.keys(marks)
            .filter((key) => visible.has(key))
            .map((key) => (
              <span key={key}>
                <i className={'bp-' + key}>{marks[key]}</i>
                {text[key]}
              </span>
            ))}
          {feed && (
            <button aria-pressed={!pinned} onClick={follow}>
              <Activity />
              {t('Segui live', 'Follow live')}
            </button>
          )}
        </div>
      </div>
      <div className="bpScroll" ref={grid}>
        <table className="bpGrid">
          <thead>
            <tr>
              <th />
              {suites.map((suite) => (
                <th key={suite} scope="colgroup" colSpan={pilotTasks[suite].length}>
                  {suite === 'terminal' ? t('Matematica', 'Math') : transferNames[suite]}
                </th>
              ))}
            </tr>
            <tr>
              <th>Budget</th>
              {tasks.map((task) => (
                <th scope="col" key={task.id} className={task.id === selected.id ? 'bpFocus' : ''}>
                  {task.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pilotCaps.map((cap) => (
              <tr key={cap}>
                <th scope="row" className={selected.cap === cap ? 'bpFocus' : ''}>
                  {fmt(cap)}
                </th>
                {tasks.map((task) => {
                  const slot = { ...task, cap }
                  const entry = attempt(feed, slot)
                  const key = outcome(entry)
                  const label = task.id + ' · ' + fmt(cap) + ' tok'
                  const detail = [
                    text[key],
                    text[entry.reason],
                    entry.row?.reward != null && percent(fmt, entry.row.reward),
                    entry.row?.generated != null && fmt(entry.row.generated) + ' tok',
                    entry.row?.wall != null && duration(entry.row.wall),
                    entry.row && entry.state !== key && text[entry.state],
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <td key={task.id}>
                      <button
                        className={'bp-' + key}
                        aria-pressed={matches(selected, slot)}
                        aria-label={label + ' · ' + detail}
                        {...tip(label, detail)}
                        data-u-preview=""
                        onClick={() => pick(slot)}
                      >
                        {marks[key]}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AttemptDetails viewReasoning={viewReasoning} feed={feed} lang={lang} selected={selected} pick={pick} />
    </section>
  )
}

export function BudgetRanking({ feed, lang, names, selected, pick }) {
  const { t, fmt } = lang
  const [budgets, showBudgets] = useState(false)
  const { suite, cap } = selected
  const { stages, shared, size } = compareBudgets(feed, suite)
  const stage = stages.find((s) => s.cap === cap)
  const choose = (suite, cap) => {
    const rows = feed?.rows.filter((r) => r.suite === suite && r.cap === cap)
    const current = feed?.current
    pick(
      current?.suite === suite && current.cap === cap
        ? current
        : (rows?.at(-1) ?? slots.find((s) => s.suite === suite && s.cap === cap)),
    )
  }
  return (
    <RankingSection
      t={t}
      controls={
        <>
          <button aria-pressed={!budgets} onClick={() => showBudgets(false)}>
            {t('Versioni', 'Versions')}
          </button>
          <button aria-pressed={budgets} onClick={() => showBudgets(true)}>
            Budget
          </button>
        </>
      }
    >
      <div className="hmLine hmRankTools">
        <select value={suite} aria-label="Benchmark" onChange={(e) => pick(focusSlot(feed, e.target.value))}>
          {suites.map((id) => (
            <option key={id} value={id}>
              {transferNames[id]}
            </option>
          ))}
        </select>
        {!budgets && (
          <select value={cap} aria-label="Budget" onChange={(e) => choose(suite, Number(e.target.value))}>
            {pilotCaps.map((n) => (
              <option key={n} value={n}>
                {fmt(n)} tok
              </option>
            ))}
          </select>
        )}
        {budgets ? (
          <span>
            {shared}/{size}{' '}
            {shared
              ? t('prove comuni ai tre budget', 'tasks shared across all caps')
              : t(
                  'prove comuni. Risultati parziali, senza graduatoria.',
                  'shared tasks. Partial results, unranked.',
                )}
          </span>
        ) : (
          <span>{t('Solo Originale nel pilot', 'Original only in the pilot')}</span>
        )}
      </div>
      <div className="bpScroll">
        <table className="bpTable">
          <Columns
            lang={lang}
            fields={
              budgets
                ? [
                    'cap',
                    'count',
                    'cutoffs',
                    'solved',
                    'score',
                    'reasoning',
                    'generated',
                    'active',
                    'wall',
                    'decision',
                  ]
                : [
                    'version',
                    'count',
                    'solved',
                    'score',
                    'failed',
                    'limit',
                    'timeout',
                    'invalid',
                    'reasoning',
                    'generated',
                    'active',
                    'wall',
                    'rate',
                  ]
            }
          />
          <tbody>
            {budgets ? (
              stages.map((s) => {
                const stats = shared ? s.paired : s
                return (
                  <tr key={s.cap} className={s.proposed ? 'bpChosen' : ''}>
                    <th scope="row">
                      <button
                        onClick={() => {
                          choose(suite, s.cap)
                          showBudgets(false)
                        }}
                      >
                        {fmt(s.cap)}
                      </button>
                    </th>
                    <td>
                      {feed ? s.count : '—'}/{size}
                    </td>
                    <td>{s.cutoffs == null ? '—' : s.cutoffs + '/' + size}</td>
                    <td>{stats.solved ?? '—'}</td>
                    <td>{percent(fmt, stats.score)}</td>
                    <Usage data={stats} fmt={fmt} />
                    <td className={s.excluded ? 'bpLimit' : ''}>
                      {s.excluded
                        ? t('Escluso · limiti', 'Excluded · cutoffs')
                        : s.proposed
                          ? t('Proposto', 'Proposed')
                          : s.count === size
                            ? t('Valutato', 'Graded')
                            : t('In attesa', 'Pending')}
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr className="bpChosen">
                <th scope="row">
                  {t('Originale', 'Original')} <small>{names.Original}</small>
                </th>
                <td>
                  {feed ? stage.count : '—'}/{size}
                </td>
                <td>{stage.solved ?? '—'}</td>
                <td>{percent(fmt, stage.score)}</td>
                <td>{stage.failed ?? '—'}</td>
                <td>{stage.limit ?? '—'}</td>
                <td>{stage.timeout ?? '—'}</td>
                <td>{stage.invalid ?? '—'}</td>
                <Usage data={stage} fmt={fmt} />
                <td>
                  {stage.active > 0 && stage.generated != null ? fmt(stage.generated / stage.active, 1) : '—'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {budgets ? (
        <details className="pilotMethod">
          <summary>{t('Come leggere la classifica', 'How to read the ranking')}</summary>
          <p>
            {t(
              'Quando ci sono prove comuni, punteggi e consumi usano solo quelle prove. A parità di punteggio contano le prove risolte e poi il budget minore. Limiti ed esclusioni usano l’intero piano. La proposta finale ha precedenza.',
              'Once tasks overlap, only shared tasks count for scores and usage. Ties use solved tasks, then lower caps. Cutoffs and exclusions use the full plan. The final recommendation takes precedence.',
            )}
          </p>
        </details>
      ) : (
        <div className="bpCandidates">
          {t('Prossimo confronto · Da approvare', 'Next comparison · Pending approval')}
          {nights.rotation
            .filter((id) => id !== 'Original')
            .map((id) => (
              <a key={id} href={'#hypotheses/' + id + t('/it', '/en')}>
                {id} · {names[id]} ↗
              </a>
            ))}
        </div>
      )}
    </RankingSection>
  )
}
