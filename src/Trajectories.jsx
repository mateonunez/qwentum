import { useState } from 'react'
import { Activity, ChevronDown, Download, Route } from 'lucide-react'
import { timing, predict, change, matched } from './trajectory'
import useReport from './useReport'
import './trajectory.css'

const palette = ['var(--plot-cyan)', 'var(--violet)', 'var(--plot-amber)', 'var(--plot-pink)', 'var(--lime)', 'var(--plot-gold)']
const itemName = (item) => (item.split === 'main' ? 'Main' : 'Diamond') + ' #' + item.id
const number = (v, english) => (v > 0 ? '+' : '') + v.toFixed(3).replace('.', english ? '.' : ',')
const phase = (v, t) => (v == null ? t('Originale', 'Original') : v + '°')

function Trace({ lines, t, title, fixed, cap }) {
  const values = lines.flatMap((l) => l.points.map((p) => Math.abs(p.margin)))
  if (!values.length)
    return <div className="pendingTrace">{t('In attesa di misure', 'Waiting for measurements')}</div>
  const extent = fixed ?? Math.max(1, Math.ceil(Math.max(...values)))
  const x = (t) => 36 + (t / cap) * 336
  const y = (m) => 94 - (m / extent) * 75
  return (
    <svg viewBox="0 0 392 201" className="traceChart" role="img" aria-label={title}>
      <rect x="36" y="19" width="336" height="75" fill="#bdf98207" />
      <rect x="36" y="94" width="336" height="75" fill="#ffa78f07" />
      {[-extent, 0, extent].map((m) => (
        <g key={m}>
          <text x="28" y={y(m) + 4} textAnchor="end">
            {m > 0 ? '+' : ''}
            {m}
          </text>
          <path
            d={'M36 ' + y(m) + 'h336'}
            stroke={m ? 'var(--edge)' : '#8592a7'}
            strokeDasharray={m ? '3 4' : undefined}
          />
        </g>
      ))}
      {[0, 256, 512, 768, 1024].map((v) => (
        <g key={v}>
          <path d={'M' + x(v) + ' 19v150'} stroke="var(--edge)" />
          <text x={x(v)} y="189" textAnchor="middle">
            {v}
          </text>
        </g>
      ))}
      {lines.map((l) => {
        const stable = l.finished ? timing(l.points).stable : null
        return (
          <g key={l.name} stroke={l.color}>
            <polyline
              points={l.points.map((p) => x(p.t) + ',' + y(p.margin)).join(' ')}
              fill="none"
              strokeWidth={l.predicted ? 2 : 1.9}
              strokeLinejoin="round"
              strokeDasharray={l.predicted ? '5 5' : undefined}
            />
            {l.points.map((p) => (
              <g key={p.t}>
                <title>{l.name + ' · ' + p.t + ' tok · ' + p.margin.toFixed(4)}</title>
                {p.t === stable && (
                  <circle cx={x(p.t)} cy={y(p.margin)} r="6.5" strokeWidth="1.7" fill="none" />
                )}
                <circle
                  cx={x(p.t)}
                  cy={y(p.margin)}
                  r={l.predicted ? 2.3 : 3.1}
                  strokeWidth="1.3"
                  fill={l.predicted ? 'var(--panel)' : l.color}
                />
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

function Question({ item, lines, t, english, cap, fixed, active }) {
  const title = itemName(item)
  return (
    <section className={'panel questionTrace' + (active ? ' liveTrace' : '')}>
      <div className="row">
        <h2>{title}</h2>
        <small>{active ? '● Live' : t('Margine · token', 'Margin · tokens')}</small>
      </div>
      <Trace {...{ title, lines, t, cap, fixed }} />
      {lines.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>{t('Fase', 'Phase')}</th>
                <th>{t('Primo +', 'First +')}</th>
                <th>{t('Stabile da', 'Stable from')}</th>
                <th>{t('Ultimo', 'Latest')}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => {
                const { first, stable } = timing(l.points)
                const last = l.points.at(-1)
                return (
                  <tr key={l.name}>
                    <td style={{ color: l.color }}>{l.name}</td>
                    <td>{first ?? '—'}</td>
                    <td>{l.finished ? (stable ?? '—') : '…'}</td>
                    <td style={{ color: last.margin > 0 ? 'var(--lime)' : 'var(--red)' }}>
                      {number(last.margin, english)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <details className="protocol">
            <summary>
              {t('Valori per token', 'Values by token')}
              <ChevronDown />
            </summary>
            {lines.map((l) => (
              <div key={l.name} className="pointRow">
                <small style={{ color: l.color }}>
                  {l.name} ·{' '}
                  {l.predicted
                    ? t('stima', 'estimate')
                    : !l.finished
                      ? 'Live'
                      : l.natural
                        ? t('fine naturale', 'natural end')
                        : t('limite', 'cap')}
                </small>
                <div>
                  {l.points.map((p) => (
                    <span key={p.t}>
                      {p.t} <b>{number(p.margin, english)}</b>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  )
}

function Comparison({ t, arms, labels, forecast }) {
  const compared = arms.map((arm) => matched(arms[0].rows, arm.rows))
  function validation(k) {
    const measured = arms[k]?.rows.filter((r) => r.finished) ?? []
    const selected = forecast?.scores[arms[k]?.phi]
    const stableHits = measured.filter((row, j) => timing(row.points).stable === selected.starts[j]).length
    const finalHits = measured.filter((row, j) => timing(row.points).final === selected.end[j]).length
    const sameStarts = measured.filter(
      (row, j) => timing(row.points).stable === timing(arms[0].rows[j].points).stable,
    ).length
    const sameEnds = measured.filter(
      (row, j) => timing(row.points).final === timing(arms[0].rows[j].points).final,
    ).length
    return (
      !!measured.length && (
        <p key={k} className="readout">
          <strong>
            {k === 4 ? t('Verifica', 'Validation') : t('Esplorazione', 'Exploration')} · {labels[k]}{' '}
          </strong>{' '}
          · {t('Esito finale previsto correttamente', 'Correctly predicted end sign')} {finalHits}/
          {measured.length} ·{' '}
          {t('Inizio stabile esatto, incluse le assenze', 'Exact stable start, including absences')}{' '}
          {stableHits}/{measured.length}
          <br />
          {t(
            'Prevedendo semplicemente gli stessi esiti dell’originale si ottengono',
            'Simply repeating the original predictions gives',
          )}{' '}
          {sameEnds}/{measured.length} {t('segni finali e', 'final signs and')} {sameStarts}/{measured.length}{' '}
          {t('inizi stabili esatti.', 'exact stable starts.')}
        </p>
      )
    )
  }
  return (
    <section className="panel trComparison">
      <h2>{t('Risultati misurati rispetto all’originale', 'Measured results against the original')}</h2>
      <div className="trScroll">
        <table>
          <thead>
            <tr>
              <th>{t('Fase', 'Phase')}</th>
              <th>{t('Stabili', 'Stable')}</th>
              <th>{t('Prima', 'Earlier')}</th>
              <th>{t('Dopo', 'Later')}</th>
              <th>{t('Nuove', 'New')}</th>
              <th>{t('Perse', 'Lost')}</th>
              <th>{t('Finale +', 'Final +')}</th>
              <th>{t('Correzioni', 'Corrections')}</th>
              <th>{t('Regressioni', 'Regressions')}</th>
            </tr>
          </thead>
          <tbody>
            {compared.map(
              (r, k) =>
                r.n > 0 && (
                  <tr key={k}>
                    <td style={{ color: palette[k] }}>{labels[k]}</td>
                    <td>
                      {r.stable}/{r.n}
                    </td>
                    {['earlier', 'later', 'new', 'lost'].map((key) => (
                      <td key={key}>{k ? r[key] : '—'}</td>
                    ))}
                    <td>
                      {r.positive}/{r.n}
                    </td>
                    <td>{k ? r.corrections : '—'}</td>
                    <td>{k ? r.regressions : '—'}</td>
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Prima e dopo confrontano gli inizi stabili osservati in entrambe le versioni. Nuove e perse contano le domande che acquistano o perdono stabilità. Correzioni e regressioni confrontano il segno all’ultima lettura. Contiamo solo le traiettorie complete.',
          'Earlier and later compare stable starts observed in both versions. New and lost count questions that gain or lose stability. Corrections and regressions compare signs at the last reading. Only completed trajectories count.',
        )}
      </p>
      {[4, 5].map(validation)}
    </section>
  )
}

const keyColors = {
  earlier: 'var(--plot-cyan)',
  later: 'var(--plot-amber)',
  new: 'var(--lime)',
  lost: 'var(--plot-red)',
  same: '#4f607b',
  none: '#292f3b',
}
function Forecast({ t, forecast, items, angle, choose, anchors }) {
  const { base, scores, selected } = forecast
  const labels = {
    earlier: t('Prima', 'Earlier'),
    later: t('Dopo', 'Later'),
    new: t('Nuova', 'New'),
    lost: t('Persa', 'Lost'),
    same: t('Invariata', 'Same'),
    none: t('Assente', 'Absent'),
  }
  const promising = scores.map((s) => !s.regressions && !s.lost && !s.later && !!(s.new || s.earlier))
  const count = promising.filter(Boolean).length
  const ranges = promising.flatMap((ok, i) => {
    if (!ok || promising[i - 1]) return []
    let end = i
    while (promising[end + 1]) end++
    return [i === end ? i + '°' : i + '°–' + end + '°']
  })
  const current = scores[angle]
  return (
    <section className="panel trForecast">
      <div className="row">
        <h2>{t('Previsione su 360 fasi', 'Forecast across 360 phases')}</h2>
        <button className="outline" onClick={() => choose(selected)}>
          {t('Fase di verifica', 'Validation phase')} · {selected}°
        </button>
      </div>
      <p>
        {t(
          'Fasi con almeno un anticipo o una nuova stabilità, senza ritardi, perdite o regressioni finali',
          'Phases with at least one earlier or new stable start and no delays, losses or final regressions',
        )}{' '}
        · <strong>{count}/360</strong>
        {count > 0 && <span className="gain"> · {ranges.join(' · ')}</span>}
      </p>
      <div className="phaseMap">
        <div className="mapNames">
          {items.map((item, j) => (
            <span key={j}>{itemName(item)}</span>
          ))}
        </div>
        <div className="phaseBands">
          {items.map((item, j) => {
            const types = scores.map((s) => change(base.starts[j], s.starts[j]))
            const segments = []
            for (let i = 0; i < types.length; i++) {
              const last = segments.at(-1)
              if (last?.type === types[i]) last.n++
              else segments.push({ type: types[i], n: 1 })
            }
            return (
              <div key={j} className="phaseBand">
                {segments.map(({ type, n }, i) => (
                  <span key={i} style={{ width: (n / 360) * 100 + '%', background: keyColors[type] }} />
                ))}
              </div>
            )
          })}
          <div className="phaseMarker" style={{ left: ((angle + 0.5) / 360) * 100 + '%' }} />
          <input
            type="range"
            min="0"
            max="359"
            value={angle}
            onChange={(e) => choose(Number(e.target.value))}
            aria-label={t('Fase prevista', 'Forecast phase')}
          />
          <div className="waveTicks">
            {[0, 90, 180, 270, 359].map((v) => (
              <span key={v}>{v}°</span>
            ))}
          </div>
        </div>
        <div className="mapNames trDelta">
          {current.starts.map((v, j) => (
            <span key={j} style={{ color: keyColors[change(base.starts[j], v)] }}>
              <b>
                {base.starts[j] ?? '—'} → {v ?? '—'}
              </b>
            </span>
          ))}
        </div>
      </div>
      <div className="phaseKey">
        {Object.entries(labels).map(([key, l]) => (
          <span key={key}>
            <i style={{ background: keyColors[key] }} />
            {l}
          </span>
        ))}
      </div>
      <div className="row readout">
        <div className="stepper">
          <button
            onClick={() => choose((angle + 359) % 360)}
            aria-label={t('Grado precedente', 'Previous degree')}
          >
            −
          </button>
          <output>{angle}°</output>
          <button onClick={() => choose((angle + 1) % 360)} aria-label={t('Grado seguente', 'Next degree')}>
            +
          </button>
        </div>
        <span>
          {anchors.includes(angle) ? t('Calibrazione', 'Calibration') : t('Stima', 'Estimate')} ·{' '}
          {t('Prima', 'Earlier')} {current.earlier} · {t('Dopo', 'Later')} {current.later} ·{' '}
          {t('Nuove', 'New')} {current.new} · {t('Perse', 'Lost')} {current.lost} ·{' '}
          {t('Regressioni finali', 'Final regressions')} {current.regressions}
        </span>
      </div>
      <p>
        {t(
          'Sposta il cursore per cambiare le curve tratteggiate. A destra trovi il passaggio dall’inizio stabile originale a quello previsto, in token. L’ultimo punto previsto indica la fine entro 1.024 token. Le tre fasi di calibrazione sono misurate. Le previsioni restano fisse anche dopo la verifica.',
          'Move the slider to change the dashed curves. On the right, compare original and predicted stable starts in tokens. The final predicted point represents the endpoint within 1,024 tokens. Three calibration phases were measured. Forecasts stay frozen after validation.',
        )}
      </p>
    </section>
  )
}

export default function Trajectories({ english }) {
  const t = (it, en) => (english ? en : it)
  const [primary, failed] = useReport('/trajectories.json', 5000)
  const [cost] = useReport('/efficiency.json', 5000)
  const extra = cost?.arms.find((a) => a.trace)
  const data =
    primary && extra
      ? {
          ...primary,
          arms: [...primary.arms, { ...extra, phi: extra.config.phi }],
          status: extra.finished ? 'complete' : cost.status,
          updated: extra.finished ?? cost.updated,
          step: extra.finished
            ? null
            : {
                item: cost.item ?? 0,
                kind: cost.mode === 'trace' ? 'probe' : 'generate',
                t: cost.t,
                generated: cost.generated ?? 0,
              },
        }
      : primary
  const [manual, hide] = useState(null)
  const [phaseView, choose] = useState(null)
  const [same, scale] = useState(false)
  if (!data)
    return <p>{failed ? t('Dati non disponibili', 'Data unavailable') : t('Caricamento…', 'Loading…')}</p>
  const { items, arms, grid, forecast, status, step, anchors } = data
  const hidden = manual ?? (forecast ? [1, 2, 3] : [])
  const angle = phaseView ?? (extra && !extra.finished ? extra.config.phi : forecast?.selected)
  const count = arms.reduce((total, a) => total + a.rows.filter((r) => r.finished).length, 0)
  const total = items.length * (anchors.length + 2 + Number(!!extra))
  const done = status === 'complete'
  const labels = [null, ...anchors, forecast?.selected].map((p, i) =>
    i === 4 && !forecast ? t('Verifica', 'Validation') : phase(p, t),
  )
  if (extra) labels.push(phase(extra.config.phi, t))
  const all = items.map((_, j) =>
    arms.flatMap((a, k) => {
      const row = a.rows[j]
      return row?.points.length ? [{ ...row, name: labels[k], color: palette[k], index: k }] : []
    }),
  )
  if (forecast) {
    labels.push(t('Stima ', 'Est. ') + angle + '°')
    all.forEach((lines, j) =>
      lines.push({
        name: labels.at(-1),
        color: 'var(--plot-ink)',
        index: labels.length - 1,
        predicted: true,
        finished: true,
        points: predict(forecast.fits[j], angle),
      }),
    )
  }
  const series = all.map((lines) => lines.filter((l) => !hidden.includes(l.index)))
  const fixed = same
    ? Math.max(1, ...series.flat(1).flatMap((l) => l.points.map((p) => Math.ceil(Math.abs(p.margin)))))
    : null
  return (
    <div className="benchmark gpqa trajectories" lang={t('it', 'en')}>
      <div className="headline">
        <div>
          <h1>{t('Traiettorie del margine', 'Margin trajectories')}</h1>
          <div className="meta">Qwen4 Compact · High · GPQA · EN · {t('6 domande', '6 questions')}</div>
        </div>
        {extra && (
          <a className="outline" href="/efficiency.json" download>
            <Download />
            100° JSON
          </a>
        )}
        <a className="outline" href="/trajectories.json" download>
          <Download />
          {t('Dati JSON', 'JSON data')}
        </a>
      </div>
      <section className="panel trProgress">
        <div className="row">
          <h2>
            <Activity />
            {failed
              ? t('Dati non aggiornati', 'Stale data')
              : status === 'interrupted'
                ? t('Interrotto', 'Interrupted')
                : done
                  ? t('Completato', 'Complete')
                  : status === 'fitting'
                    ? t('Calcolo delle previsioni', 'Fitting forecasts')
                    : 'Live · ' + labels[arms.length - 1]}
          </h2>
          <small role="status">
            {count}/{total} {t('traiettorie', 'trajectories')} ·{' '}
            {new Date(data.updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
          </small>
        </div>
        <progress max={total} value={count} aria-label={t('Avanzamento', 'Progress')} />
        {!done && (
          <p>
            {step
              ? itemName(items[step.item]) +
                ' · ' +
                (step.kind === 'generate'
                  ? t('Generazione', 'Generation') + ' ' + step.generated + '/' + grid.at(-1)
                  : t('Lettura a ', 'Readout at ') + step.t) +
                ' token'
              : t('Preparazione del modello', 'Preparing model')}
          </p>
        )}
        <p>
          {t(
            'Sopra lo zero, la risposta corretta è in testa tra A–D. Il cerchio indica la prima lettura positiva che resta tale fino alla fine osservata, con almeno una conferma successiva.',
            'Above zero, the correct answer leads among A–D. A ring marks the first positive reading that stays positive through the observed end, with at least one later confirmation.',
          )}
        </p>
      </section>
      {cost && (
        <a className="readout trNext" href={english ? '#archivio/efficiency/en' : '#archivio/efficiency/it'}>
          <strong>{t('Risposte generate e costi', 'Generated answers and cost')} →</strong>
          <small>
            {cost.status === 'complete'
              ? t('Completato', 'Complete')
              : cost.status === 'running'
                ? 'Live'
                : t('Ricerca', 'Study')}{' '}
            · {cost.arms.reduce((n, a) => n + a.rows.length, 0)} {t('prove', 'trials')}
          </small>
        </a>
      )}
      {extra && (
        <p>
          {t(
            'Un secondo test esplorativo a 100° verifica se la #138 anticipa la stabilità, anche accettando un ritardo sulla #115.',
            'An exploratory test at 100° checks for an earlier stable start on #138 even with a delay on #115.',
          )}
        </p>
      )}
      {forecast && <Forecast {...{ t, forecast, items, angle, choose, anchors }} />}
      <div className="traceControls">
        {labels.map((label, k) => (
          <button
            key={k}
            className={forecast && k === labels.length - 1 ? 'estimated' : ''}
            style={{ '--ink': forecast && k === labels.length - 1 ? 'var(--plot-ink)' : palette[k] }}
            aria-pressed={!hidden.includes(k)}
            disabled={!(forecast && k === labels.length - 1) && !arms[k]}
            onClick={() => hide(hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k])}
          >
            {label}
          </button>
        ))}
        <label>
          <input type="checkbox" checked={same} onChange={(e) => scale(e.target.checked)} />
          {t('Scala Y comune', 'Shared Y scale')}
        </label>
      </div>
      <div className="traceGrid">
        {items.map((item, j) => (
          <Question
            key={j}
            {...{ item, t, english, fixed }}
            cap={grid.at(-1)}
            lines={series[j]}
            active={!done && step?.item === j}
          />
        ))}
      </div>
      {arms[0]?.finished && <Comparison {...{ arms, labels, t, forecast }} />}
      <section className="panel">
        <h2>
          <Route />
          {t('Come leggere le traiettorie', 'Reading the trajectories')}
        </h2>
        <p>
          {t(
            'Ogni fase genera il proprio ragionamento. Su copie separate chiudiamo il ragionamento a 0, 64, 128, 256, 512 e 1.024 token, oppure alla fine naturale se arriva prima. Il margine in logit è il punteggio della lettera corretta meno il migliore fra gli altri tre.',
            'Each phase generates its own reasoning. On separate copies we close reasoning at 0, 64, 128, 256, 512 and 1,024 tokens or at the natural end if earlier. The margin in logits is the score of the correct letter minus the strongest of the other three.',
          )}
        </p>
        <p>
          {t(
            'Le linee collegano letture discrete. Un valore stabile da 0 era già positivo. Un trattino indica che la condizione non è stata osservata. Ogni lettura è una scelta forzata e può differire dalla risposta che il modello darebbe spontaneamente.',
            'Lines connect discrete readings. A stable start of 0 means the margin was already positive. A dash means the condition was not observed. Each forced choice may differ from the answer the model would generate spontaneously.',
          )}
        </p>
        <p>
          {t(
            'Dopo l’originale e tre fasi di calibrazione stimiamo 360 fasi intere e ne verifichiamo una nuova. Le domande sono state selezionate sui risultati precedenti.',
            'After measuring the original and three calibration phases we estimate 360 integer phases and test one new phase. Questions were selected using earlier results.',
          )}
        </p>
      </section>
    </div>
  )
}
