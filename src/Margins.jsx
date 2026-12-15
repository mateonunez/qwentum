import audit from '../benchmark/margin-audit.json'
import Baseline from './Baseline'
import { useEffect, useState } from 'react'
import { Activity, ChevronDown, Download, Waves } from 'lucide-react'
import './gpqa.css'
import './margins.css'

function Forecast({ f, runs, t, fmt }) {
  const [mode, setMode] = useState('contrast')
  const [phi, setPhi] = useState(f.primary)
  const c = f.curves[mode]
  const valid = c.wins.map((n, i) => n > 0 && !c.losses[i])
  const safe = valid.filter(Boolean).length
  const peak = Math.max(...c.rescue.map(Math.abs), ...c.safety.map(Math.abs))
  const y = (v) => 50 - (50 * v) / peak
  const x = (i) => (100 * i) / 359
  const match = runs.find((r) => r.mode === mode && r.phi === phi && r.split === 'diamond')
  return (
    <section className="panel sweep">
      <div className="row">
        <h2>
          <Waves />
          {t('Dove il margine supera lo zero', 'Where the margin crosses zero')}
        </h2>
        <div className="categories">
          <button aria-pressed={mode === 'contrast'} onClick={() => setMode('contrast')}>
            {t('Onde opposte', 'Opposite phases')}
          </button>
          <button aria-pressed={mode === 'rotation'} onClick={() => setMode('rotation')}>
            {t('Rotazione', 'Rotation')}
          </button>
        </div>
      </div>
      <p>
        {t(
          'Stima su Diamond. Quando entrambe le curve sono sopra lo zero, prevediamo almeno una correzione senza regressioni.',
          'Diamond estimate. When both curves are above zero, we predict at least one correction with no regressions.',
        )}
      </p>
      <div className="row mlegend">
        <span>
          {t('Miglior margine tra gli errori', 'Best margin among errors')} · {fmt(c.rescue[phi])}
        </span>
        <span>
          {t('Peggior margine tra le corrette', 'Worst margin among correct answers')} · {fmt(c.safety[phi])}
        </span>
        <b>
          {safe}/360 {safe ? ' · ' + valid.indexOf(true) + '°–' + valid.lastIndexOf(true) + '°' : ''}
        </b>
      </div>
      <div className="waveplot">
        <div className="ticks">
          <span>{fmt(peak)}</span>
          <span>0</span>
          <span>{fmt(-peak)}</span>
        </div>
        <div className="trace">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {valid.map(
              (yes, i) =>
                yes && <rect key={i} x={x(i)} y="0" width={100 / 359} height="100" fill="#bdf98221" />,
            )}
            <path d="M0 50H100" stroke="#bcc8d8" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            {[c.rescue, c.safety].map((v, i) => (
              <polyline
                key={i}
                fill="none"
                stroke={i ? 'var(--lime)' : 'var(--plot-cyan)'}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                points={v.map((a, j) => x(j) + ',' + y(a)).join(' ')}
              />
            ))}
          </svg>
          <span className="cursorPhase" style={{ left: x(phi) + '%' }} />
          {[c.rescue, c.safety].map((v, i) => (
            <i
              key={i}
              style={{ left: x(phi) + '%', top: y(v[phi]) + '%', background: i ? 'var(--lime)' : 'var(--plot-cyan)' }}
            />
          ))}
          <input
            aria-label={t('Fase prevista', 'Forecast phase')}
            type="range"
            min="0"
            max="359"
            value={phi}
            onChange={(e) => setPhi(Number(e.target.value))}
          />
          <div className="waveTicks">
            {[0, 90, 180, 270, 359].map((v) => (
              <span key={v}>{v}°</span>
            ))}
          </div>
        </div>
      </div>
      <div className="row sweepFoot">
        <output>
          {phi}° · {t('Previste', 'Forecast')} +{c.wins[phi]} / −{c.losses[phi]}
        </output>
        <div className="categories">
          {[f.primary, f.secondary].map((v) => (
            <button key={v} aria-pressed={phi === v} onClick={() => setPhi(v)}>
              {v}°
            </button>
          ))}
        </div>
        <small>
          {match?.n
            ? t('Misurate', 'Measured') +
              ' +' +
              match.wins.length +
              ' / −' +
              match.losses.length +
              ' · ' +
              match.n +
              '/198'
            : t('Nessuna misura per questa fase', 'No measurement at this phase')}
        </small>
      </div>
    </section>
  )
}

function Crossings({ runs, t, fmt }) {
  const events = runs.flatMap((r) =>
    (r.changes ?? []).map((row) => ({ ...row, phi: r.phi, split: r.split, mode: r.mode })),
  )
  if (!events.length) return null
  const domain = Math.max(...events.flatMap((r) => [r.before, r.predicted, r.after]).map(Math.abs)) * 1.08
  const pos = (v) => 50 + (50 * v) / domain
  return (
    <section className="panel crosses">
      <h2>
        <Activity />
        {t('Attraversamenti dello zero', 'Zero crossings')}
      </h2>
      <p>
        {t(
          'Il margine è il punteggio della lettera giusta meno quello della migliore alternativa. Un valore positivo indica una scelta corretta. Qui compaiono solo i cambi previsti o misurati.',
          'Margin is the correct letter’s score minus the strongest competing score. A positive value means a correct choice. Only predicted or observed changes are shown.',
        )}
      </p>
      <div className="mlegend row">
        <span>{t('Originale', 'Original')}</span>
        <span>{t('Misura', 'Measured')}</span>
        <span>○ {t('Previsione', 'Prediction')}</span>
      </div>
      {events.map((r) => (
        <div className="event" key={[r.mode, r.phi, r.split, r.id].join('-')}>
          <span>
            {r.split === 'main' ? 'Main' : 'Diamond'} #{r.id} · {r.phi}° ·{' '}
            {r.mode === 'rotation' ? t('Rotazione', 'Rotation') : t('Onde opposte', 'Opposite phases')}
          </span>
          <div className="effectLine" aria-hidden="true">
            {r.after != null && (
              <span
                style={{
                  left: pos(Math.min(r.before, r.after)) + '%',
                  width: Math.abs(pos(r.before) - pos(r.after)) + '%',
                }}
              />
            )}
            <i style={{ left: pos(r.before) + '%' }} />
            {r.after != null && <i style={{ left: pos(r.after) + '%', background: 'var(--lime)' }} />}
            {r.predicted != null && <i className="prediction" style={{ left: pos(r.predicted) + '%' }} />}
          </div>
          <div>
            <output>
              {fmt(r.before)} → {fmt(r.after)}
            </output>
            <small>
              {t('Previsione', 'Prediction')} {fmt(r.predicted)}
            </small>
          </div>
        </div>
      ))}
    </section>
  )
}

function Calibration({ t, english }) {
  const num = (v) => v.toFixed(5).replace('.', english ? '.' : ',')
  return (
    <details className="panel protocol calibration">
      <summary>
        {t('Quanto è precisa la previsione su Diamond?', 'How accurate is the Diamond forecast?')}{' '}
        <ChevronDown />
      </summary>
      <p>
        {t(
          'Errore assoluto medio tra margine previsto e misurato, in unità di logit. Confrontiamo la curva di interferenza con una previsione semplice che lascia il margine originale invariato. Un valore più basso è migliore.',
          'Mean absolute error between forecast and measured margin, in logit units. We compare interference against predicting that each original margin stays unchanged. Lower is better.',
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>{t('Modifica', 'Edit')}</th>
            <th>{t('Interferenza', 'Interference')}</th>
            <th>{t('Invariato', 'Unchanged')}</th>
            <th>{t('Errori di segno', 'Sign errors')}</th>
          </tr>
        </thead>
        <tbody>
          {audit.results.map((r) => (
            <tr key={r.sha256}>
              <td>
                {r.phase}° ·{' '}
                {r.mode === 'rotation' ? t('Rotazione', 'Rotation') : t('Onde opposte', 'Opposite phases')}
              </td>
              <td>{num(r.error)}</td>
              <td>{num(r.unchangedError)}</td>
              <td>
                {r.signErrors}/{r.n}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'Solo tre dei 594 confronti cambiano segno. Per due di questi si tratta della stessa domanda. Questi numeri misurano la previsione su domande già usate per la calibrazione.',
          'Only three of the 594 comparisons change sign. Two involve the same question. These numbers measure prediction on the questions used for calibration.',
        )}
      </p>
    </details>
  )
}

export default function Margins({ english }) {
  const [data, setData] = useState()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let closed = false,
      timer
    async function load() {
      try {
        const res = await fetch('/margins.json', { cache: 'no-store' })
        if (!res.ok) throw Error()
        const d = await res.json()
        if (d.forecast.arms.length !== 5 || !d.runs.length) throw Error()
        if (closed) return
        setData(d)
        setFailed(false)
        if (d.status === 'complete') return
      } catch {
        if (!closed) setFailed(true)
      }
      if (!closed) timer = setTimeout(load, 60000)
    }
    load()
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [])
  const t = (it, en) => (english ? en : it)
  const fmt = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(4).replace('.', english ? '.' : ','))
  if (!data)
    return (
      <p>{failed ? t('Risultati non disponibili', 'Results unavailable') : t('Caricamento…', 'Loading…')}</p>
    )
  const { setup, runs, forecast: f, status, updated } = data
  const count = runs.reduce((a, r) => a + r.n, 0)
  const total = f.arms.reduce((a, r) => a + setup.banks[r.split].n, 0)
  const complete = status === 'complete'
  const stalled =
    failed || status === 'interrupted' || (!complete && Date.now() - Date.parse(updated) > 135000)
  const test = runs[4]
  return (
    <div className="benchmark gpqa margins" lang={t('it', 'en')}>
      <div className="headline">
        <div>
          <h1>{t('Margini su GPQA', 'GPQA margins')}</h1>
          <div className="meta">Qwen4 Compact · EN · Layer 39 · 233 × 466 · BF16 → Q8_0</div>
        </div>
        <a className="outline" href="/margins.json" download>
          <Download />
          {t('Dati JSON', 'JSON data')}
        </a>
      </div>
      <section className="panel gpResults">
        <div className="row">
          <h2>
            <Activity />
            {t('Correzioni e regressioni', 'Corrections and regressions')}
          </h2>
          <small role="status">
            <i className={stalled ? 'old' : ''} />
            {stalled
              ? t('In pausa', 'Paused')
              : complete
                ? t('Completato', 'Complete')
                : 'Live · 60 s'} · {count} / {total} ·{' '}
            {new Date(updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
          </small>
        </div>
        <p>
          {complete ? (
            <strong>
              {test.wins.length && !test.losses.length
                ? t('Obiettivo raggiunto sul test indipendente.', 'Target met on the independent test.')
                : t(
                    'Obiettivo non raggiunto sul test indipendente.',
                    'Target missed on the independent test.',
                  )}{' '}
              {test.baseCorrect}/{test.n} → {test.correct}/{test.n} · {test.wins.length}{' '}
              {t('correzioni', 'corrections')} · {test.losses.length} {t('regressioni', 'regressions')}
            </strong>
          ) : (
            t(
              'Obiettivo su 250 domande nuove a 294° · almeno un errore corretto e nessuna risposta giusta persa.',
              'Goal on 250 unseen items at 294° · at least one correction and no regressions.',
            )
          )}
        </p>
        <progress value={count} max={total} />
        {['diamond', 'main'].map((split, j) => (
          <div key={split}>
            <h3>
              {j
                ? t('Verifica indipendente · Main senza Diamond', 'Independent test · Main excluding Diamond')
                : t('Selezione della fase · Diamond', 'Phase selection · Diamond')}
            </h3>
            <div className="mRow mHead">
              <span>{t('Modifica', 'Edit')}</span>
              <span>{t('Avanzamento', 'Progress')}</span>
              <span>{t('Originale', 'Original')}</span>
              <span>{t('Corrette', 'Correct')}</span>
              <span>{t('Correzioni', 'Fixes')}</span>
              <span>{t('Perse', 'Lost')}</span>
            </div>
            {f.arms.map((arm, i) => {
              if (split !== arm.split) return null
              const r = runs[i],
                n = setup.banks[split].n
              const base = arm.mode === 'base'
              return (
                <div key={i} className={'mRow ' + (r && !r.finished ? 'running' : '')}>
                  <span>
                    {base
                      ? t('Originale', 'Original')
                      : arm.phi +
                        '° · ' +
                        (arm.mode === 'contrast'
                          ? t('Onde opposte', 'Opposite phases')
                          : t('Rotazione', 'Rotation'))}
                  </span>
                  <span>
                    {r?.n ?? 0}/{n}
                  </span>
                  <span>{r?.n ? (base ? r.correct : r.baseCorrect) : '—'}</span>
                  <span>{r?.n && !base ? r.correct : '—'}</span>
                  <span className={r?.wins?.length ? 'gain' : ''}>
                    {r?.n && !base ? '+' + r.wins.length : '—'}
                  </span>
                  <span className={r?.losses?.length ? 'decline' : ''}>
                    {r?.n && !base ? '−' + r.losses.length : '—'}
                  </span>
                </div>
              )
            })}
          </div>
        ))}
        <p>
          {t(
            'Confronto sulle stesse domande. Primo token A–D, ragionamento disattivato.',
            'Each row compares matched items. A–D at the first token, reasoning off.',
          )}
        </p>
        <Baseline english={english} />
      </section>
      <Forecast f={f} runs={runs} t={t} fmt={fmt} />
      <Crossings runs={runs} t={t} fmt={fmt} />
      {setup.plan === audit.plan && runs[2]?.finished && <Calibration t={t} english={english} />}
      <details className="panel protocol">
        <summary>
          {t('Metodo e limiti', 'Method and limitations')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Usiamo i logit delle quattro lettere già misurati a 152°, 197° e 332° su Diamond. Per ogni domanda e lettera stimiamo una curva a + b cos φ + c sin φ. Poiché abbiamo usato le risposte di Diamond per selezionare le fasi, la verifica indipendente usa solo le 250 domande di Main assenti da Diamond.',
            'We fit a + b cos φ + c sin φ per question and letter using the saved Diamond logits at 152°, 197° and 332°. We used Diamond answers to select phases. The independent test uses only the 250 Main questions outside Diamond.',
          )}
        </p>
        <pre>W′(φ) = W + R(φ)W − R(φ + 180°)W</pre>
        <p>
          {t(
            'R mescola le due colonne con θ = 45°. Sottrarre le due rotazioni cancella la parte costante e raddoppia la parte oscillante. Questo triplica la somma dei quadrati delle due colonne prima dell’arrotondamento. La trasformazione è classica e non unitaria. L’effetto sui logit resta una stima.',
            'R mixes both columns at θ = 45°. Subtracting opposite rotations cancels the constant component and doubles the oscillating one. The sum of squares of the two columns triples before rounding. This classical transformation is nonunitary. The logit response remains an approximation.',
          )}
        </p>
        <p>
          {t(
            'A 294° massimizziamo il più piccolo dei due margini mostrati. A 251° privilegiamo la correzione più forte. Solo 294° passa al test indipendente, come deciso prima di misurare le modifiche. I prompt inglesi usano una scelta forzata A–D al primo token con ragionamento disattivato. La domanda 157 del test indipendente contiene due opzioni identiche alla risposta corretta. Manteniamo la posizione indicata dalla chiave ufficiale.',
            '294° maximizes the smaller of the two margins. 251° favors the strongest correction. Only 294° enters the independent test, as fixed before measuring the edits. English prompts use first-token forced choice A–D with reasoning off. Independent item 157 repeats the correct answer text. We keep the official key position.',
          )}
        </p>
        <a className="link" href="https://github.com/idavidrein/gpqa" target="_blank" rel="noreferrer">
          GPQA · Rein et al. · CC BY 4.0
        </a>
      </details>
    </div>
  )
}
