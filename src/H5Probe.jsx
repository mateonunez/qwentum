import { useState } from 'react'
import './h5-probe.css'
import useReport from './useReport'

export default function H5Probe({ lang, compact }) {
  const { t, fmt, labels } = lang
  const [data, failed] = useReport('/dimension-probe.json', 3000, true)
  if (!data)
    return failed ? (
      <p role="alert">{t('H5.1 · Riprovo tra 3 secondi', 'H5.1 · Retrying in 3 seconds')}</p>
    ) : null
  const { count, total, status, phase, base, h1, predicted, updated } = data
  const done = status === 'complete'
  const stale = status === 'running' && Date.now() - Date.parse(updated) > 120000
  const label =
    failed || stale
      ? t('Ultimo dato disponibile', 'Last available update')
      : done
        ? t('Completato', 'Complete')
        : status === 'interrupted'
          ? t('Interrotto', 'Interrupted')
          : status === 'running'
            ? 'Live'
            : t('In preparazione', 'Preparing')
  const pair = data.arms.length === 2
  const completed = data.arms.filter((a) => a.finished).length
  const matches = data.arms.filter(
    (a) => a.finished && a.prefixMatch && a.stop != null && a.stop === a.predicted,
  ).length
  const description = {
    controls: t('Riproduzione di originale e H1', 'Replaying original and H1'),
    check: t('Verifica della lettura per token', 'Checking per-token extraction'),
    extract: t('Lettura della sequenza originale', 'Reading the original sequence'),
    verify: t('Verifica della ricostruzione', 'Validating reconstruction'),
    pair: t('Verifica di 315 e del suo specchio', 'Testing 315 and its mirror'),
    result: pair
      ? t(matches + ' su 2 chiusure previste correttamente', matches + ' of 2 stops predicted correctly')
      : predicted === h1?.stop
        ? t('Chiusura di H1 riprodotta', 'H1 stop reproduced')
        : t('La previsione differisce da H1', 'Prediction differs from H1'),
  }[phase]
  return (
    <section className="panel cfBoard h5Probe">
      <div className="row">
        <div>
          <div className="cfKicker" role="status">
            H5.1 · {label} · GPQA Diamond 66 · High ·{' '}
            {new Date(updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
          </div>
          <h2>{description}</h2>
        </div>
        <div className="cfLive" style={{ minWidth: 'min(290px,100%)' }}>
          {pair ? (
            <>
              <strong>{completed} / 2</strong> {t('generazioni H5', 'H5 generations')}
              <progress value={completed} max={2} aria-label="H5" />
            </>
          ) : (
            <>
              <strong>
                {count} / {total}
              </strong>{' '}
              {t('posizioni lette', 'positions read')}
              <progress value={count} max={total} aria-label={t('Lettura', 'Extraction')} />
            </>
          )}
          {compact ? (
            <a className="link" href={'#archivio/dimensions' + t('/it', '/en')}>
              {t('Apri H5', 'Open H5')} ↗
            </a>
          ) : (
            <small>
              {pair
                ? count + '/' + total + ' ' + t('posizioni lette', 'positions read')
                : t('Aggiornamento ogni 3 s', 'Updates every 3 s')}
            </small>
          )}
        </div>
      </div>
      <p className="cfGuide">
        {t('Chiusura in token', 'Stop in tokens')} · {t('Originale', 'Original')} <b>{base?.stop ?? '—'}</b>
        {base && ' (' + fmt(base.ms / 1000, 1) + ' s)'} · {t('H1 osservata', 'Observed H1')}{' '}
        <b>{h1?.stop ?? '—'}</b>
        {h1 && ' (' + fmt(h1.ms / 1000, 1) + ' s)'} · {t('H1 prevista', 'Predicted H1')}{' '}
        <b>{predicted ?? '—'}</b>
      </p>
      {pair && (
        <div className="tableBox">
          <table className="cfCompare">
            <thead>
              <tr>
                <th>H5 · 2048 D</th>
                <th>{t('Prevista', 'Predicted')}</th>
                <th>{t('Osservata', 'Observed')}</th>
                <th>Δ token</th>
                <th>{t('Tempo', 'Time')}</th>
                <th>{t('Risposta', 'Answer')}</th>
              </tr>
            </thead>
            <tbody>
              {data.arms.map((a) => (
                <tr key={a.name}>
                  <th scope="row">{a.name === '315' ? '315' : t('Specchio', 'Mirror')}</th>
                  <td data-label={t('Prevista', 'Predicted')}>{a.predicted ?? '—'}</td>
                  <td
                    data-label={t('Osservata', 'Observed')}
                    className={a.finished && a.stop === a.predicted && a.prefixMatch ? 'gain' : ''}
                  >
                    {a.stop ?? '—'}
                  </td>
                  <td data-label="Δ token">{a.stop != null ? fmt(a.stop - base.stop) : '—'}</td>
                  <td data-label={t('Tempo', 'Time')}>{a.finished ? fmt(a.ms / 1000, 1) + ' s' : '—'}</td>
                  <td data-label={t('Risposta', 'Answer')}>
                    {a.finished
                      ? labels[['correct', 'wrong', 'unfinished', 'invalid'].indexOf(a.status)]
                      : a.started && status === 'running'
                        ? a.generated
                          ? fmt(a.generated) + ' token'
                          : t('In corso', 'Running')
                        : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!compact && pair && <StopTrace data={data} lang={lang} />}
      {!compact && !pair && (
        <p className="cfGuide">
          {t(
            'Cerchiamo il primo token in cui la chiusura supera tutte le alternative. È una verifica del metodo su un caso noto.',
            'We look for the first token where stopping beats every alternative. This checks the method on a known case.',
          )}
        </p>
      )}
    </section>
  )
}

function StopTrace({ data, lang }) {
  const { t, fmt } = lang
  const [picked, choose] = useState(0)
  const [cursor, seek] = useState(null)
  const names = ['315', t('Specchio', 'Mirror'), 'H1', t('Originale', 'Original')]
  const series = [...data.arms.map((a) => a.margins), data.h1Margins, data.originalMargins]
  const trace = series[picked]
  const split = Math.min(...data.arms.map((a) => a.margins.length)) - 1
  const last = trace.length - 1
  const token = Math.min(cursor ?? last, last)
  const min = Math.floor(Math.min(...trace, -1))
  const max = Math.ceil(Math.max(...trace, 2))
  const x = (i) => 12 + (976 * i) / Math.max(last, 1)
  const y = (m) => 10 + (116 * (max - m)) / (max - min)
  const signed = (v) => (v > 0 ? '+' : '') + fmt(v, 2)
  const readout = names[picked] + ' · t = ' + token + ' · ' + signed(trace[token])
  return (
    <div className="h5Trace">
      {data.arms[0].predicted !== data.arms[1].predicted && (
        <p className="cfGuide">
          <button
            className="link"
            onClick={() => {
              choose(0)
              seek(split)
            }}
          >
            {t('Confronta al token ', 'Compare at token ')}
            {split} ↗
          </button>
          {' · '}315 <b>{signed(series[0][split])}</b> · {names[1]} <b>{signed(series[1][split])}</b>
        </p>
      )}
      <div className="row">
        <div className="categories">
          {names.map((name, i) => (
            <button
              key={i}
              aria-pressed={i === picked}
              onClick={() => {
                choose(i)
                seek(null)
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <code>{readout}</code>
      </div>
      <p className="cfGuide">
        {t(
          'Sopra lo zero il modello sceglie di chiudere. La linea termina alla prima chiusura prevista.',
          'Above zero the model chooses to stop. The line ends at the first predicted stop.',
        )}
      </p>
      <svg
        viewBox="0 0 1000 140"
        preserveAspectRatio="none"
        role="img"
        aria-label={readout}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          seek(Math.max(0, Math.round(((((e.clientX - box.left) * 1000) / box.width - 12) * last) / 976)))
        }}
      >
        <rect x="0" y="0" width="1000" height={y(0)} fill="#bbff7910" />
        <path d={'M0 ' + y(0) + 'H1000'} stroke="var(--lime)" strokeDasharray="5 5" />
        <polyline
          points={trace.map((v, i) => x(i) + ',' + y(v)).join(' ')}
          fill="none"
          stroke="var(--plot-cyan)"
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
        <path d={'M' + x(token) + ' 0V140'} stroke="var(--muted)" strokeDasharray="3 4" />
        <circle cx={x(token)} cy={y(trace[token])} r="5" fill={trace[token] > 0 ? 'var(--lime)' : '#fff'} />
      </svg>
      <div className="h5Seek">
        <span>0</span>
        <input
          type="range"
          style={{ '--progress': (100 * token) / Math.max(1, last) + '%' }}
          min="0"
          max={last}
          value={token}
          aria-label={t('Posizione in token', 'Token position')}
          aria-valuetext={readout}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span>{last}</span>
      </div>
      <p className="cfGuide">
        {t(
          'Il margine è il punteggio di chiusura meno quello della migliore alternativa. Una domanda di calibrazione misura la precisione della previsione. Per valutare l’accuratezza servono domande nuove.',
          'The margin is the stop score minus the strongest alternative. One calibration question checks the prediction. Accuracy needs fresh questions.',
        )}
      </p>
    </div>
  )
}
