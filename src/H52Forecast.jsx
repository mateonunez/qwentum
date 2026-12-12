import { useEffect, useState } from 'react'
import { comparisonStatus } from './h52Stats'
import useTabPreference from './useTabPreference'

export default function H52Forecast({ focus, report, lang }) {
  const { t, fmt, names } = lang
  const idx = report.ids.indexOf(focus.id)
  const forecast = report.forecasts[idx]
  const valid = forecast?.valid && comparisonStatus(forecast, focus.rows, 0) !== 'invalid'
  const [arm, choose] = useTabPreference('h52.arm', 4, (i) => Number.isInteger(i) && i >= 0 && i < 6)
  const [lines, setLines] = useState(null)
  const block = Math.floor(idx / (report.n / 6))
  const panel = report.budget === 1024 ? 'main' : 'long'
  const q = focus.id
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    setError(false)
    fetch('/dimension-h52-' + panel + '-block-' + block + '.json', {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.plan !== report.plan || data.series[q]?.length !== 6) throw Error()
        if (!controller.signal.aborted) setLines(data.series[q])
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [panel, block, q, valid, report.plan])
  const labels = {
    pending: t('In attesa', 'Pending'),
    hit: t('Esatta', 'Exact'),
    miss: t('Diverge', 'Mismatch'),
    noStop: t('Nessuna chiusura', 'No stop'),
    beyond: t('Oltre la traccia', 'Beyond trace'),
    invalid: t('Traccia non verificata', 'Unverified trace'),
  }
  const signed = (v) => (v > 0 ? '+' : '') + fmt(v, 2)
  return (
    <details className="h52Forecast" open={!!forecast}>
      <summary>
        {t('Previsione e interferenza', 'Prediction and interference')} · E{q}
      </summary>
      {!forecast ? (
        <p>
          {t(
            'La previsione viene calcolata prima delle varianti modificate di ogni blocco.',
            'Forecasts are calculated before edited runs in each block.',
          )}
        </p>
      ) : !valid ? (
        <p>{labels.invalid}</p>
      ) : (
        <>
          <p>
            {t(
              'Primo token con margine positivo. Se l’originale si ferma prima, la traiettoria successiva resta sconosciuta.',
              'First token with a positive margin. If the original stops earlier, the later path is unknown.',
            )}
          </p>
          <div className="tableBox">
            <table className="cfCompare">
              <thead>
                <tr>
                  {[
                    t('Versione', 'Version'),
                    t('Prevista', 'Predicted'),
                    t('Osservata', 'Observed'),
                    t('Verifica', 'Check'),
                    t('Margine', 'Margin'),
                    t('Δ logit', 'Δ logit'),
                  ].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {forecast.predictions.map((pred, i) => {
                  const r = focus.rows[i]
                  const result = comparisonStatus(forecast, focus.rows, i)
                  return (
                    <tr key={i}>
                      <th>
                        <button aria-pressed={i === arm} onClick={() => choose(i)}>
                          {names[i]}
                        </button>
                      </th>
                      <td>{pred.stop ?? '—'}</td>
                      <td>{r?.closed ? r.reasoning : '—'}</td>
                      <td>{labels[result]}</td>
                      <td>
                        {signed(pred.margin)} · t{pred.peak}
                      </td>
                      <td>{signed(pred.shift)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {error ? (
            <p role="alert">{t('Grafico non disponibile', 'Chart unavailable')}</p>
          ) : (
            lines && <Chart key={arm} arm={arm} lines={lines} lang={lang} />
          )}
          <p>
            {t(
              'Scegli una versione. Il margine confronta la chiusura con la migliore alternativa. Δ logit misura lo spostamento dovuto ai pesi alla chiusura prevista o, se assente, nel punto più vicino allo zero.',
              'Choose a version. Margin compares stopping with the strongest alternative. Δ logit measures the weight edit at the predicted stop or, without a stop, at the closest approach to zero.',
            )}
          </p>
        </>
      )}
    </details>
  )
}
function Chart({ arm, lines, lang }) {
  const { t, fmt, names } = lang
  const edited = lines[arm],
    base = lines[0].slice(0, edited.length)
  const end = edited.length - 1
  const [pos, seek] = useState(end)
  const low = Math.min(...base, ...edited, -1),
    high = Math.max(2, ...base, ...edited)
  const x = (i) => 8 + (984 * i) / Math.max(1, end)
  const y = (v) => 9 + (122 * (high - v)) / (high - low)
  const points = (arr) => arr.map((v, i) => x(i) + ',' + y(v)).join(' ')
  return (
    <div className="h5Trace">
      <code>
        t = {pos} · {names[arm]} {fmt(edited[pos], 2)}{' '}
        {arm !== 0 && (
          <span>
            {' '}
            · {names[0]} {fmt(base[pos], 2)}
          </span>
        )}
      </code>
      <svg
        role="img"
        aria-label={t('Margine per token', 'Margin by token')}
        viewBox="0 0 1000 140"
        preserveAspectRatio="none"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          seek(
            Math.max(
              0,
              Math.min(end, Math.round(((((e.clientX - box.left) * 1000) / box.width - 8) * end) / 984)),
            ),
          )
        }}
      >
        <rect width="1000" height={y(0)} fill="#bbff7910" />
        <path d={'M0 ' + y(0) + 'H1000'} stroke="var(--lime)" strokeDasharray="5 6" />
        <polyline points={points(base)} fill="none" stroke="#8995ad" strokeWidth="1.3" />
        <polyline points={points(edited)} fill="none" stroke="var(--lime)" strokeWidth="1.25" />
        <path d={'M' + x(pos) + ' 0V140'} stroke="white" strokeDasharray="4 5" />
        <circle cx={x(pos)} cy={y(edited[pos])} r="4" fill="white" />
      </svg>
      <div className="h5Seek">
        <span>0</span>
        <input
          type="range"
          min="0"
          max={end}
          value={pos}
          style={{ '--progress': (100 * pos) / Math.max(1, end) + '%' }}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t('Posizione in token', 'Token position')}
        />
        <span>{end}</span>
      </div>
    </div>
  )
}
