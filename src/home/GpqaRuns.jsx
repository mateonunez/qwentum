import { formulaText } from './weightFormula.js'
import { useEffect, useState } from 'react'
import { Pause } from 'lucide-react'
import { localRead } from '../unifiedView.js'
import { lanes, panels } from './gpqa.js'
import { runArms, runJobs, runScores } from './gpqaRun.js'
import Launch, { LocalOnly, goalNames, route, command, laneName } from './GpqaLaunch.jsx'
import { trialLabels } from './GpqaSelection.jsx'

function useLocal(path, repeat = true) {
  const [result, set] = useState(null)
  useEffect(() => {
    if (!path || !import.meta.env.DEV) return
    const stop = new AbortController()
    let timer
    async function load() {
      try {
        const data = await localRead('bench/gpqa/' + path, stop.signal)
        if (!stop.signal.aborted) set({ path, data })
      } catch {
        if (!stop.signal.aborted) set({ path, error: true })
      }
      if (repeat && !stop.signal.aborted) timer = setTimeout(load, 5000)
    }
    load()
    return () => {
      stop.abort()
      clearTimeout(timer)
    }
  }, [path, repeat])
  return result?.path === path ? result : {}
}

const states = (t) => ({
  running: t('In esecuzione', 'Running'),
  preparing: t('Preparazione', 'Preparing'),
  complete: t('Completato', 'Complete'),
  short: t('Breve completato', 'Short complete'),
  paused: t('In pausa', 'Paused'),
  storage: t('Spazio insufficiente', 'Low disk space'),
  pressure: t('Pressione memoria', 'Memory pressure'),
  power: t('Alimentazione', 'Power hold'),
  error: t('Interrotto', 'Interrupted'),
})
const statuses = (t) => ({
  correct: t('Corretta', 'Correct'),
  wrong: t('Errata', 'Wrong'),
  unfinished: t('Limite', 'Limit'),
  invalid: t('Formato', 'Format'),
  pending: t('In attesa', 'Pending'),
  running: t('In corso', 'In progress'),
})
const marks = { correct: '✓', wrong: '×', unfinished: '…', invalid: '!', pending: '·', running: '◉' }

function Trace({ plan, job, row, index, lang: { t, fmt } }) {
  const { data, error } = useLocal(plan.digest + '/turns/' + index, !row)
  const valid = data?.digest === plan.digest && data.index === index
  return (
    <div className="glTrace">
      <div className="glLine">
        <strong>
          {job.arm} · {job.question}
        </strong>
        <span>{statuses(t)[row?.status ?? 'running']}</span>
      </div>
      {row && (
        <div className="glStats">
          {[
            [t('Ragionamento', 'Reasoning'), fmt(row.reasoning)],
            [t('Token totali', 'Total tokens'), fmt(row.emitted)],
            [t('Attivo', 'Active'), fmt(row.ms / 1000, 1) + ' s'],
            [t('Totale', 'Elapsed'), fmt(row.wallMs / 1000, 1) + ' s'],
            ['tok/s', fmt((row.emitted * 1000) / row.ms, 1)],
          ].map(([key, v]) => (
            <div key={key}>
              <small>{key}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
      )}
      <pre tabIndex={0} aria-label={t('Traccia locale', 'Local trace')}>
        {valid && data.text
          ? data.text
          : error
            ? t('Traccia locale non disponibile', 'Local trace unavailable')
            : t('In attesa della traccia…', 'Waiting for trace…')}
      </pre>
    </div>
  )
}

function Pairs({ plan, rows, lane, lang: { t, fmt } }) {
  const pairs = runScores(plan, rows, lane),
    labels = trialLabels(t)
  const delta = (n) => (n == null ? '—' : (n > 0 ? '+' : '') + fmt(n, 1) + '%')
  return (
    <div className="glCard">
      <h2>
        {t('Risultati a parità di domanda', 'Matched results')} · {laneName(lane, t)}
      </h2>
      <div className="glScroll">
        <table>
          <thead>
            <tr>
              {[
                t('Ipotesi', 'Hypothesis'),
                'vs',
                t('Corrette', 'Correct'),
                t('Guadagni', 'Gains'),
                t('Perdite', 'Losses'),
                t('Errori corretti', 'Mistakes fixed'),
                t('Ragionamento', 'Reasoning'),
                t('Token', 'Tokens'),
                t('Tempo attivo', 'Active time'),
                t('Esito', 'Outcome'),
              ].map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pairs.flatMap(({ id, main, versus, reason }, i) =>
              [main, versus].map((v, j) => (
                <tr key={id + j}>
                  <th>{id}</th>
                  <td>{plan.entries[i][j ? 'control' : 'reference']}</td>
                  {v ? (
                    <>
                      <td>
                        {v.correct}/{v.n}
                      </td>
                      <td>{v.gains}</td>
                      <td>{v.lost}</td>
                      <td>{v.fixes}</td>
                      <td>{delta(v.reasoning)}</td>
                      <td>{delta(v.tokens)}</td>
                      <td>{delta(v.time)}</td>
                    </>
                  ) : (
                    <td colSpan={7}>—</td>
                  )}
                  {!j && (
                    <td rowSpan={2}>{reason ? (labels[reason] ?? reason) : t('Incompleto', 'Incomplete')}</td>
                  )}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Solo domande valutate per tutte e tre le versioni. Le percentuali positive indicano risparmio. Serve una conferma su nuove domande.',
          'Only questions scored for all three versions. Positive percentages indicate savings. Confirmation needs new questions.',
        )}
      </p>
    </div>
  )
}

function Questions({ plan, live, active, lang }) {
  const { t } = lang,
    [pick, select] = useState(null)
  const jobs = runJobs(plan),
    rows = live.rows
  const latest = live.current && active ? rows.length : rows.length - 1
  const index = pick?.index ?? latest
  const job = jobs[index]
  const lane = pick?.lane ?? job?.lane ?? 'short'
  const arms = runArms(plan.entries),
    labels = statuses(t)
  const lookup = new Map(jobs.map((j, i) => [j.arm + '/' + j.question, i]))
  const shown = job && job.lane === lane && (rows[index] || (active && live.current && index === rows.length))
  return (
    <>
      <div className="glCard">
        <div className="glLine">
          <h2>{t('Domanda per domanda', 'Question by question')}</h2>
          <div className="gsActions">
            {lanes.map((l) => (
              <button
                className="hmBtn"
                aria-pressed={lane === l}
                key={l}
                onClick={() => select({ lane: l, index: rows.findLastIndex((r) => r.lane === l) })}
              >
                {laneName(l, t)} · {rows.filter((r) => r.lane === l).length}/{panels[l].n * arms.length}
              </button>
            ))}
            <button className="hmBtn" aria-pressed={!pick} onClick={() => select(null)}>
              {t('Segui', 'Follow')}
            </button>
          </div>
        </div>
        <div className="glArms">
          {Object.entries(labels).map(([k, label]) => (
            <span key={k}>
              <b className={'glMark ' + k}>{marks[k]}</b> {label}
            </span>
          ))}
        </div>
        <div className="glScroll">
          <table className="glGrid">
            <thead>
              <tr>
                <th>{t('Versione', 'Version')}</th>
                {panels[lane].ids.map((q) => (
                  <th key={q}>{q}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {arms.map((arm) => (
                <tr key={arm}>
                  <th>{arm}</th>
                  {panels[lane].ids.map((q) => {
                    const i = lookup.get(arm + '/' + q)
                    const status =
                      rows[i]?.status ?? (active && i === rows.length && live.current ? 'running' : 'pending')
                    const description = [arm, q, labels[status]].join(' · ')
                    return (
                      <td key={q}>
                        <button
                          type="button"
                          className={'glMark ' + status}
                          aria-label={description}
                          title={description}
                          disabled={status === 'pending'}
                          aria-pressed={i === index}
                          onClick={() => select({ lane, index: i })}
                        >
                          {marks[status]}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown ? (
          <Trace
            key={[index, rows[index]?.sequence ?? live.session].join('-')}
            plan={plan}
            job={job}
            row={rows[index]}
            index={index}
            lang={lang}
          />
        ) : (
          <p>
            {t('Nessuna risposta disponibile per questo gruppo.', 'No answers available for this panel.')}
          </p>
        )}
      </div>
      <Pairs plan={plan} rows={rows} lane={lane} lang={lang} />
    </>
  )
}

function Snapshot({ digest, lang }) {
  const { t } = lang
  const { data, error } = useLocal(digest)
  const [sent, set] = useState(null)
  const [waiting, start] = useState(null)
  if (error)
    return (
      <p role="alert">
        {t(
          'Risultati locali non disponibili. Nuovo tentativo tra 5 s.',
          'Local results unavailable. Retrying in 5 s.',
        )}
      </p>
    )
  if (!data) return <p>{t('Lettura…', 'Reading…')}</p>
  const { plan, live, pending, other, failed } = data
  if (!live)
    return (
      <p role="status">
        {pending
          ? t('Avvio in corso…', 'Starting…')
          : failed
            ? t('Avvio non riuscito. Controlla il servizio locale.', 'Start failed. Check the local service.')
            : t('Nessun risultato locale per questo identificativo.', 'No local result for this ID.')}
      </p>
    )
  const names = states(t)
  const fresh = Date.now() - live.updated < 45000
  const restarted = waiting === live.session && !failed
  const working = ['running', 'preparing'].includes(live.state)
  const active = working && !failed && (pending || fresh)
  const total = runJobs(plan).length,
    done = live.rows.length
  const paused = sent === live.session
  async function pause() {
    set(live.session)
    try {
      await command('pause', { digest, session: live.session })
    } catch {
      set('error')
    }
  }
  return (
    <>
      <div className="glCard">
        <div className="glLine">
          <h2>
            {restarted ? t('Ripresa…', 'Resuming…') : working && !active ? names.error : names[live.state]}
          </h2>
          <code>
            {done} / {total} · {new Date(live.updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
          </code>
        </div>
        <progress value={done} max={total} />
        <div className="glLine">
          <span>Qwen4 Compact · High · {goalNames(t)[plan.goal]}</span>
          {active && live.current && (
            <strong>
              {live.current.arm} · {live.current.question} · {live.generated}/{live.current.cap} token
            </strong>
          )}
          {active && (
            <button className="hmBtn" disabled={paused} onClick={pause}>
              <Pause />
              {paused ? t('Pausa richiesta', 'Pause requested') : t('Pausa', 'Pause')}
            </button>
          )}
        </div>
        {!fresh && active && (
          <p role="alert">{t('Ultimo segnale oltre 45 s fa.', 'Last signal over 45 s ago.')}</p>
        )}
        {sent === 'error' && <p role="alert">{t('Pausa non confermata', 'Pause unconfirmed')}</p>}
        <details>
          <summary>
            {t('Piano e ricevuta', 'Plan and receipt')} · {digest.slice(0, 10)}
          </summary>
          {plan.entries.map((e) => (
            <p key={e.id}>
              {e.id} · vs {e.reference} · {t('controllo', 'control')} {e.control} ·{' '}
              {e.formula ? formulaText(e.formula) : e.strength + '%'}
            </p>
          ))}
          <code>{live.protocol}</code>
          <br />
          <code>{live.receipt}</code>
        </details>
      </div>
      {!active &&
        !pending &&
        !restarted &&
        done < total &&
        (other ? (
          <p>{t('Un’altra esecuzione è attiva.', 'Another test is running.')}</p>
        ) : (
          <Launch
            lang={lang}
            entries={plan.entries}
            key={digest + live.session + done}
            done={done}
            resume
            build={() => plan}
            onStart={() => start(live.session)}
          />
        ))}
      <Questions plan={plan} live={live} active={active} lang={lang} />
    </>
  )
}

export default function GpqaRuns({ lang, seed }) {
  const { t } = lang,
    { data, error } = useLocal('runs')
  const target = seed?.startsWith('runs-') ? seed.slice(5) : null
  const digest = target ?? data?.worker ?? data?.items[0]?.plan.digest
  if (!import.meta.env.DEV) return <LocalOnly t={t} />
  return (
    <div className="glRuns">
      <div className="glLine">
        <h2>{t('Test locali', 'Local runs')} · 5 s</h2>
        <a className="hmBtn" href={route(t, 'new')}>
          + {t('Nuova variante', 'New variant')}
        </a>
      </div>
      {error && (
        <p role="alert">
          {t(
            'Servizio locale non disponibile. Riprovo tra 5 s.',
            'Local service unavailable. Retrying in 5 s.',
          )}
        </p>
      )}
      {data?.invalid > 0 && (
        <p role="alert">
          {t('Risultati non verificabili', 'Unverified results')} · {data.invalid}
        </p>
      )}
      {data && !!(data.items.length || target || data.worker) && (
        <select
          aria-label={t('Scegli test', 'Choose test')}
          value={digest}
          onChange={(e) => (location.hash = route(t, 'runs-' + e.target.value))}
        >
          {[...new Set([digest, data.worker, ...data.items.map((i) => i.plan.digest)].filter(Boolean))].map(
            (id) => {
              const item = data.items.find((i) => i.plan.digest === id)
              return (
                <option key={id} value={id}>
                  {item
                    ? [
                        new Date(item.updated).toLocaleString(t('it-IT', 'en-GB')),
                        item.plan.entries.map((e) => e.id).join(', '),
                        item.done,
                        id.slice(0, 8),
                      ].join(' · ')
                    : id.slice(0, 12)}
                </option>
              )
            },
          )}
        </select>
      )}
      {digest ? (
        <Snapshot key={digest} lang={lang} digest={digest} />
      ) : data ? (
        <p className="glNote">
          {t(
            'Nessun test locale. Prepara una variante o scegli un’ipotesi nel confronto.',
            'No local runs. Create a variant or choose a hypothesis under Compare.',
          )}
        </p>
      ) : null}
    </div>
  )
}
