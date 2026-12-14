import { useState, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { grades, lanes, replay, reportPath } from './replay.js'
import { metrics } from './contract.js'
import { label, format } from '../library/Labels.js'

function Source({ record, lane, t }) {
  const panel = record.panels[lane]
  return (
    <div>
      <a href={reportPath(panel)} target="_blank" rel="noreferrer">
        {record.id} · {panel.source.slice(7)} {panel.supplement && t('· supplemento', '· supplement')}
      </a>
      <code>SHA-256 {panel.digest}</code>
    </div>
  )
}

function PairsChart({ data, record, reference, lane, spec, lang, t, selection, select, share }) {
  const { rows, timed, prior, correct, corrections, recovered, lost } = data
  const options = ['reasoning', 'emitted', ...(timed ? ['ms'] : [])]
  const metric = options.includes(selection.metric) ? selection.metric : 'reasoning'
  const pick =
    rows.find((q) => q.id === selection.question) ??
    rows.find((q) => q.candidate.status !== q.original.status) ??
    rows[0]
  const choose = (q) => select({ metric, question: q.id })
  const fmt = (n) => format(n, lang, metric === 'ms' ? 1 : 0)
  const signed = (n) => (n > 0 ? '+' : '') + fmt(n)
  const delta = ({ candidate, original }) => candidate[metric] - original[metric]
  const sum = (key) => rows.reduce((v, q) => v + q[key][metric], 0)
  const cap = Math.max(1, ...rows.flatMap((q) => [q.candidate[metric], q.original[metric]]))
  const statuses = [
    t('Corretta', 'Correct'),
    t('Errata', 'Wrong'),
    t('Non valida', 'Invalid'),
    t('Incompleta', 'Unfinished'),
  ]
  const status = (r) => statuses[grades.indexOf(r.status)]
  const index = rows.indexOf(pick)
  const scroll = useRef(null)
  useEffect(() => {
    const node = scroll.current
    const bar = node.querySelector('[aria-pressed=true]')
    const x = bar.getBoundingClientRect().left - node.getBoundingClientRect().left
    if (x < 0 || x + bar.offsetWidth > node.clientWidth)
      node.scrollLeft += x - (node.clientWidth - bar.offsetWidth) / 2
  }, [pick])
  const unit = metric === 'ms' ? 'ms' : 'token' + t('', 's')
  const names = [reference.id, record.id]
  return (
    <>
      <div className="lxStats">
        <div>
          <small>{t('Corrette', 'Correct')}</small>
          <strong>
            {prior} → {correct} / {rows.length}
          </strong>
        </div>
        <div>
          <small>{t('Errori corretti', 'Wrong to correct')}</small>
          <strong>{corrections}</strong>
        </div>
        <div>
          <small>{t('Recuperate¹', 'Recovered¹')}</small>
          <strong>{recovered}</strong>
        </div>
        <div>
          <small>{t('Perse', 'Lost')}</small>
          <strong>{lost}</strong>
        </div>
      </div>
      <div className="lxGrades">
        {grades.slice(1).map((grade, i) => (
          <span key={grade}>
            {statuses[i + 1]}{' '}
            <b className={'lx-' + grade}>
              {rows.filter((q) => q.original.status === grade).length} →{' '}
              {rows.filter((q) => q.candidate.status === grade).length}
            </b>
          </span>
        ))}
      </div>
      <div className="lxLine">
        <label>
          <span className="lxCaption">{t('Metrica', 'Metric')}</span>
          <select value={metric} onChange={(e) => select({ metric: e.target.value, question: pick.id })}>
            {options.map((m) => (
              <option value={m} key={m}>
                {t(...metrics[m])}
              </option>
            ))}
          </select>
        </label>
        <div className="lxTotals">
          {fmt(sum('original'))} → {fmt(sum('candidate'))}
          <b>
            {' '}
            Δ {signed(sum('candidate') - sum('original'))} {unit}
          </b>
        </div>
      </div>
      <div className="lxPlot">
        <div className="lxLegend">
          {names.map((name) => (
            <span key={name}>{name}</span>
          ))}
          <small>{t('Seleziona una coppia per esaminarla', 'Select a pair to inspect it')}</small>
        </div>
        <div className="lxScroll" ref={scroll}>
          <div className="lxBars" style={{ minWidth: rows.length * 31 + 64 }}>
            <div className="lxYAxis" aria-hidden="true">
              {[1, 0.75, 0.5, 0.25, 0].map((v) => (
                <span key={v}>{format(cap * v, lang)}</span>
              ))}
            </div>
            {rows.map((q) => {
              const description =
                q.id +
                ' · ' +
                names[0] +
                ' ' +
                status(q.original) +
                ' ' +
                fmt(q.original[metric]) +
                ' · ' +
                names[1] +
                ' ' +
                status(q.candidate) +
                ' ' +
                fmt(q.candidate[metric]) +
                ' ' +
                unit
              return (
                <button
                  key={q.id}
                  aria-pressed={q === pick}
                  aria-label={description}
                  title={description}
                  onClick={() => choose(q)}
                >
                  <i style={{ height: (100 * q.original[metric]) / cap + '%' }} />
                  <i style={{ height: (100 * q.candidate[metric]) / cap + '%' }} />
                  <span>{q.id}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="lxInspect" aria-live="polite">
          <div className="lxStep">
            <button
              disabled={index === 0}
              onClick={() => choose(rows[index - 1])}
              aria-label={t('Domanda precedente', 'Previous question')}
            >
              <ChevronLeft />
            </button>
            <b>{pick.id}</b>
            <button
              disabled={index === rows.length - 1}
              onClick={() => choose(rows[index + 1])}
              aria-label={t('Domanda successiva', 'Next question')}
            >
              <ChevronRight />
            </button>
          </div>
          {[pick.original, pick.candidate].map((row, i) => (
            <div key={names[i]}>
              <small>{names[i]}</small>
              <strong className={'lx-' + row.status}>{status(row)}</strong>
              <span>
                {fmt(row[metric])} {unit}
              </span>
            </div>
          ))}
          <div>
            <small>Δ {unit}</small>
            <strong>{signed(delta(pick))}</strong>
          </div>
        </div>
      </div>
      <p className="lxNote">
        {t(
          '¹ Incomplete o non valide diventate corrette. Δ = ipotesi − riferimento.',
          '¹ Unfinished or invalid answers that became correct. Δ = hypothesis − reference.',
        )}{' '}
        {!timed &&
          t(
            'Tempi esclusi per pause o condizioni non verificabili.',
            'Timing excluded due to pauses or unverified conditions.',
          )}
      </p>
      <div className="lxLine">
        <details className="lxReceipt">
          <summary>
            {t('Fonti e ordine verificati', 'Sources and order verified')} · {rows.length}/{spec.n}
          </summary>
          <code>
            {t('Ordine', 'Order')} · SHA-256 {spec.order}
          </code>
          <Source record={reference} lane={lane} t={t} />
          <Source record={record} lane={lane} t={t} />
        </details>
        {share([lane, reference.id, metric, pick.id])}
      </div>
    </>
  )
}

export default function Paired({ record, records, data, lang, t, settings, share }) {
  const available = lanes.filter((lane) => record.panels[lane]?.digest)
  const [lane, select] = useState(available.includes(settings[0]) ? settings[0] : available[0])
  const [against, compare] = useState(settings[1])
  const [selection, setSelection] = useState({ metric: settings[2], question: settings[3] })
  const [changed, setChanged] = useState(false)
  const [attempt, retry] = useState(0)
  const [state, set] = useState(null)
  const refs = records.filter((r) => r.id !== record.id && r.panels?.[lane]?.digest)
  const reference = refs.find((r) => r.id === against) ?? refs[0]
  const spec = data.panels[lane]
  const key = [record.id, lane, reference?.id, attempt].join('/')
  useEffect(() => {
    if (!reference) return
    const controller = new AbortController()
    replay(record, reference, lane, spec, async (path) => {
      const response = await fetch(path, { signal: controller.signal, cache: 'no-cache' })
      if (!response.ok) throw Error('source')
      return response.json()
    })
      .then((result) => {
        if (!controller.signal.aborted) set({ key, result })
      })
      .catch((error) => {
        if (!controller.signal.aborted) set({ key, error: error.message })
      })
    return () => controller.abort()
  }, [record, reference, spec, key, lane])
  if (!reference) return <p role="alert">{t('Manca un riferimento completo.', 'No complete reference.')}</p>
  return (
    <>
      <div className="lxLine">
        <div className="lxTabs">
          {lanes.map((l) => (
            <button
              key={l}
              disabled={!available.includes(l)}
              aria-pressed={l === lane}
              onClick={() => {
                select(l)
                setChanged(true)
              }}
            >
              {label(l, lang)} · {available.includes(l) ? data.panels[l].n : '—'}
            </button>
          ))}
        </div>
        <label className="lxCompare">
          {t('Confronta con', 'Compare with')}
          <select
            value={reference.id}
            onChange={(e) => {
              compare(e.target.value)
              setChanged(true)
            }}
          >
            {refs.map((r) => (
              <option value={r.id} key={r.id}>
                {r.id}
              </option>
            ))}
          </select>
        </label>
        <button className="lxAction" onClick={() => retry((n) => n + 1)}>
          <RotateCcw /> {t('Ricalcola', 'Recompute')}
        </button>
      </div>
      <small>
        {t('GPQA in archivio', 'Archived GPQA')} · {format(spec.budget, lang)}{' '}
        {t('token massimi per risposta', 'tokens per answer')}
        {available.length === 1 && ' · ' + t('— gruppo incompleto o assente', '— incomplete or absent panel')}
      </small>
      {settings.length > 0 &&
        state?.key === key &&
        state.result &&
        !changed &&
        (!available.includes(settings[0]) ||
          !refs.some((r) => r.id === settings[1]) ||
          (!state.result.timed && settings[2] === 'ms') ||
          !state.result.rows.some((q) => q.id === settings[3])) && (
          <p role="alert">
            {t(
              'Vista richiesta incompleta. Verifica le selezioni disponibili qui sotto.',
              'Requested view incomplete. Check the available selections below.',
            )}
          </p>
        )}
      {state?.key !== key ? (
        <p role="status">{t('Verifica delle fonti…', 'Checking sources…')}</p>
      ) : state.error ? (
        <p role="alert">
          {t(
            'Confronto sospeso. Controlla le fonti e ricalcola.',
            'Comparison unavailable. Check the sources and recompute.',
          )}{' '}
          ({['order', 'digest', 'incomplete', 'panel'].includes(state.error) ? state.error : 'source'})
        </p>
      ) : (
        <PairsChart
          key={key}
          {...{ data: state.result, record, reference, lane, spec, lang, t, share, selection }}
          select={(value) => {
            setSelection(value)
            setChanged(true)
          }}
        />
      )}
    </>
  )
}
