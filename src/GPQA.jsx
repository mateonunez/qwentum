import Baseline from './Baseline'
import { useEffect, useState } from 'react'
import { Activity, ArrowRight, Download, ChevronDown, Waves } from 'lucide-react'
import './gpqa.css'

function Sweep({ f, english, open, fmt }) {
  const [picked, setPicked] = useState(f.selected[0])
  const curve = f.predictedGain
  const peak = Math.max(1e-10, ...curve.map(Math.abs))
  const y = (v) => 50 - (50 * v) / peak
  const value = curve[picked]
  const x = (i) => (100 * i) / 359
  const positive = curve.filter((v) => v > 0).length
  const start = curve.findIndex((v) => v > 0)
  const end = curve.findLastIndex((v) => v > 0)
  return (
    <section className="panel sweep">
      <div className="row">
        <h2>
          <Waves />
          {english ? 'Interference forecast' : 'Previsione per interferenza'}
        </h2>
        <small>
          {positive && end - start + 1 === positive ? start + '°–' + end + '° · ' : ''}
          {positive} / 360 {english ? 'positive estimates' : 'stime positive'}
        </small>
      </div>
      <p>
        {english
          ? 'Predicted reduction in loss on the 48 development questions, in nats. Above zero is better.'
          : 'Riduzione prevista della perdita sulle 48 domande di sviluppo, in nat. Sopra lo zero è meglio.'}
      </p>
      <div className="waveplot">
        <div className="ticks">
          <span>{fmt(peak)}</span>
          <span>0</span>
          <span>{fmt(-peak)}</span>
        </div>
        <div className="trace">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 50H100" stroke="#8591a5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            <polyline
              fill="none"
              stroke="var(--plot-cyan)"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              points={curve.map((v, i) => x(i) + ',' + y(v)).join(' ')}
            />
          </svg>
          <span className="cursorPhase" style={{ left: x(picked) + '%' }} />
          {f.selected.map((p, i) => (
            <i
              key={p}
              style={{
                left: x(p) + '%',
                top: y(curve[p]) + '%',
                background: i === 2 ? 'var(--red)' : 'var(--lime)',
              }}
            />
          ))}
          <i className="activePhase" style={{ left: x(picked) + '%', top: y(value) + '%' }} />
          <input
            aria-label={english ? 'Inspect phase' : 'Esplora fase'}
            type="range"
            min="0"
            max="359"
            value={picked}
            onChange={(e) => setPicked(Number(e.target.value))}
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
          {picked}° <b className={value > 0 ? 'gain' : 'decline'}>{fmt(value)} nat</b>
        </output>
        <div className="categories">
          {f.selected.map((p, i) => (
            <button key={p} aria-pressed={p === picked} onClick={() => setPicked(p)}>
              {i === 2 ? (english ? 'Control' : 'Controllo') : 'P' + (i + 1)} · {p}°
            </button>
          ))}
        </div>
        <button className="link" onClick={() => open(picked)}>
          {english ? 'Open in lab' : 'Apri nel laboratorio'} <ArrowRight />
        </button>
      </div>
    </section>
  )
}

function PairedEffects({ runs, f, english, fmt }) {
  const finished = runs.slice(1).filter((r) => r.interval)
  if (!finished.length) return null
  const domain = Math.max(
    ...finished.flatMap((r) => [...r.interval, f.predictedGain[r.phi], r.pairedGain]).map(Math.abs),
    1e-8,
  )
  const pos = (v) => 50 + (50 * v) / domain
  return (
    <section className="panel effects">
      <h2>
        <Activity />
        {english ? 'Forecast and measured effect' : 'Previsione ed effetto misurato'}
      </h2>
      <p>
        {english
          ? 'The hollow marker is the local forecast. The solid dot shows the gain on all 198 GPQA questions. The line covers the 95% paired bootstrap interval. When it crosses zero, either direction remains plausible.'
          : 'Il cerchio vuoto indica la previsione locale. Il punto pieno mostra il guadagno sulle 198 domande GPQA. La linea indica l’intervallo al 95% ottenuto ricampionando le domande. Se attraversa lo zero, restano plausibili sia un miglioramento sia un peggioramento.'}
      </p>
      <div className="effectRow axis">
        <span />
        <div>
          <span>{fmt(-domain)}</span>
          <span>0</span>
          <span>{fmt(domain)}</span>
        </div>
        <span>nat</span>
      </div>
      {finished.map((r) => (
        <div key={r.phi} className="effectRow">
          <span>{r.phi}°</span>
          <div className="effectLine" aria-hidden="true">
            <span
              style={{ left: pos(r.interval[0]) + '%', width: pos(r.interval[1]) - pos(r.interval[0]) + '%' }}
            />
            <i style={{ left: pos(r.pairedGain) + '%' }} />
            <i className="prediction" style={{ left: pos(f.predictedGain[r.phi]) + '%' }} />
          </div>
          <span>{fmt(r.pairedGain)}</span>
        </div>
      ))}
    </section>
  )
}

export default function GPQA({ english, open }) {
  const [data, setData] = useState()
  const [failed, setFailed] = useState(false)
  const [clock, setClock] = useState(Date.now)
  useEffect(() => {
    let closed = false,
      timer
    async function read() {
      try {
        const response = await fetch('/gpqa.json', { cache: 'no-store' })
        if (!response.ok) throw Error()
        const d = await response.json()
        if (d.forecast.predictedGain.length !== 360 || !d.runs.length) throw Error()
        if (closed) return
        setData(d)
        setFailed(false)
        setClock(Date.now())
        if (d.status === 'complete') return
      } catch {
        if (!closed) setFailed(true)
      }
      if (!closed) timer = setTimeout(read, 15000)
    }
    read()
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [])
  if (!data)
    return (
      <p>
        {failed
          ? english
            ? 'Waiting for the first GPQA checkpoint…'
            : 'In attesa del primo aggiornamento GPQA…'
          : english
            ? 'Loading…'
            : 'Caricamento…'}
      </p>
    )
  const { setup, forecast: f, status, updated, runs } = data
  const number = (v, d = 4) => v.toFixed(d).replace('.', english ? '.' : ',')
  const fmt = (v) => (v > 0 ? '+' : '') + number(v)
  const done = status === 'complete'
  const candidates = runs.slice(1, 3)
  const accuracyGain = candidates.filter((r) => r.correct > r.baseCorrect)
  const positiveInterval = candidates.filter((r) => r.interval?.[0] > 0)
  const sameOrder = done && runs.slice(1).every((r, i) => i === 0 || r.pairedGain < runs[i].pairedGain)
  const stale = failed || status === 'interrupted' || (!done && clock - Date.parse(updated) > 600000)
  const total = setup.items * (1 + f.selected.length)
  const scored = runs.reduce((n, r) => n + r.n, 0)
  const state = stale
    ? english
      ? 'Updates paused'
      : 'Aggiornamenti sospesi'
    : done
      ? english
        ? 'Complete'
        : 'Completato'
      : status === 'starting'
        ? english
          ? 'Starting'
          : 'Avvio'
        : 'Live'
  const labels = english
    ? ['Original', 'First pick', 'Second pick', 'Control']
    : ['Originale', 'Prima scelta', 'Seconda scelta', 'Controllo']
  return (
    <div className="benchmark gpqa" lang={english ? 'en' : 'it'}>
      <div className="headline">
        <div>
          <h1>GPQA Diamond</h1>
          <div className="meta">Qwen4 Compact · EN · Layer 39 · θ 45° · BF16 → Q8_0</div>
        </div>
        <a className="outline" href="/gpqa.json" download>
          <Download />
          {english ? 'JSON data' : 'Dati JSON'}
        </a>
      </div>
      <section className="panel gpResults">
        <div className="row">
          <h2>
            <Activity />
            {english ? 'Measured results' : 'Risultati misurati'}
          </h2>
          <small role="status">
            <i className={stale ? 'old' : ''} />
            {state} · {scored} / {total} · {new Date(updated).toLocaleTimeString(english ? 'en-GB' : 'it-IT')}
          </small>
        </div>
        {done && (
          <p className="conclusion">
            <strong>
              {english
                ? accuracyGain.length
                  ? 'More correct answers at ' + accuracyGain.map((r) => r.phi + '°').join(', ')
                  : 'Neither candidate increased accuracy.'
                : accuracyGain.length
                  ? 'Più risposte corrette a ' + accuracyGain.map((r) => r.phi + '°').join(', ')
                  : 'Nessuna delle due candidate ha aumentato l’accuratezza.'}
            </strong>{' '}
            {sameOrder &&
              (english
                ? 'The three phases ranked as predicted by mean loss. '
                : 'Le tre fasi seguono l’ordine previsto per perdita media. ')}
            {english
              ? positiveInterval.length
                ? 'The 95% gain interval lies above zero for ' +
                  positiveInterval.map((r) => r.phi + '°').join(', ') +
                  '.'
                : 'Neither candidate has a 95% gain interval entirely above zero.'
              : positiveInterval.length
                ? 'L’intervallo al 95% è sopra zero per ' +
                  positiveInterval.map((r) => r.phi + '°').join(', ') +
                  '.'
                : 'Per entrambe le candidate l’intervallo al 95% comprende lo zero o valori negativi.'}
          </p>
        )}
        <progress value={scored} max={total} />
        <div className="gpGrid">
          {[null, ...f.selected].map((phi, i) => {
            const r = runs[i]
            return (
              <div className="arm" key={i}>
                <div className="row">
                  <strong>{phi === null ? labels[0] : phi + '°'}</strong>
                  <small>{i ? labels[i] : 'θ 0°'}</small>
                </div>
                <div className="score">
                  {r?.n ? r.correct + '/' + r.n : '—'}{' '}
                  <small>
                    {r?.n
                      ? number((r.correct * 100) / r.n, 1) + '%'
                      : r
                        ? english
                          ? 'Starting'
                          : 'Avvio'
                        : english
                          ? 'Queued'
                          : 'In coda'}
                  </small>
                </div>
                <div>
                  {english ? 'Forecast · local' : 'Stima · locale'}{' '}
                  <b>{i ? fmt(f.predictedGain[phi]) : '—'}</b>
                </div>
                <div>
                  {i
                    ? english
                      ? 'Gain · GPQA'
                      : 'Guadagno · GPQA'
                    : english
                      ? 'Mean loss'
                      : 'Perdita media'}{' '}
                  <b className={r?.pairedGain > 0 ? 'gain' : r?.pairedGain < 0 ? 'decline' : ''}>
                    {!r?.n ? '—' : i ? fmt(r.pairedGain) : number(r.loss)}
                  </b>
                </div>
                {i > 0 && r?.n > 0 && (
                  <small>
                    +{r.wins} / −{r.losses} · {english ? 'Original' : 'Originale'} {r.baseCorrect}/{r.n}
                  </small>
                )}
                {r?.n > 0 && (
                  <small>
                    {english ? 'Median time' : 'Tempo mediano'} · {number(r.medianMs / 1000, 2)} s
                  </small>
                )}
                {r?.increased !== undefined && (
                  <small>
                    {english ? 'Higher key probability' : 'Più probabilità alla risposta giusta'} ·{' '}
                    {r.increased}/{r.n}
                  </small>
                )}
                {!!r?.changedItems?.length && (
                  <small>
                    {english ? 'Changed choices' : 'Scelte cambiate'} ·{' '}
                    {r.changedItems.map((i) => '#' + i).join(', ')}
                  </small>
                )}
                {r?.interval && (
                  <small>
                    95% [{fmt(r.interval[0])}, {fmt(r.interval[1])}]
                  </small>
                )}
              </div>
            )
          })}
        </div>
        <p>
          {english
            ? 'Each edit is compared with the original on the same questions. Positive gain means lower A–D loss in nats. + / − counts corrections and regressions.'
            : 'Ogni modifica è confrontata con l’originale sulle stesse domande. Un guadagno positivo indica una perdita minore tra A–D, in nat. + / − conta correzioni e regressioni.'}
        </p>
        {!done && (
          <p>
            {english
              ? 'Partial results. The page checks for updates every 15 seconds.'
              : 'Risultati parziali. La pagina verifica gli aggiornamenti ogni 15 secondi.'}
          </p>
        )}
        <Baseline english={english} />
      </section>
      <Sweep f={f} english={english} open={open} fmt={fmt} />
      <PairedEffects runs={runs} f={f} english={english} fmt={fmt} />
      <details className="panel protocol">
        <summary>
          {english ? 'How the forecast is tested' : 'Come verifichiamo la previsione'} <ChevronDown />
        </summary>
        <p>
          {english
            ? 'We measure first-token A–D logits at 0°, 120° and 240° on 48 local English prompts. A separate a + b cos φ + c sin φ curve per letter and item predicts 360 phases. We freeze the best estimate, the best at least 45° away and the worst as a control before scoring GPQA.'
            : 'Misuriamo i logit A–D al primo token a 0°, 120° e 240° su 48 prompt locali inglesi. Una curva a + b cos φ + c sin φ per lettera e domanda stima 360 fasi. Prima di valutare GPQA fissiamo la migliore, la migliore ad almeno 45° di distanza e la peggiore come controllo.'}
        </p>
        <p>
          {english
            ? 'At 347° on the local set, predicted vs measured gain'
            : 'A 347° sui dati locali, guadagno previsto e misurato'}{' '}
          · {fmt(f.predictedGain[347])} / {fmt(f.observed347)} nat.
        </p>
        <p>
          {english
            ? 'Each arm uses 198 English questions in the same shuffled order, without reasoning. Accuracy uses the largest A–D logit. We subtract mean conditional negative log probability from the original loss. Intervals use 10,000 paired bootstrap draws per completed comparison, without multiple-test correction. This is a local forced-choice protocol. Scores cannot be compared directly to Qwen’s published results.'
            : 'Ogni versione usa 198 domande inglesi nello stesso ordine casuale, con ragionamento disattivato. L’accuratezza usa la lettera con il logit maggiore tra A–D. Dalla perdita originale sottraiamo la media di −ln P(lettera corretta | A–D). Gli intervalli usano 10.000 ricampionamenti appaiati per confronto completo, senza correzione per confronti multipli. I risultati locali a scelta forzata non sono confrontabili direttamente con quelli pubblicati da Qwen.'}
        </p>
        <p>
          {english
            ? 'The classical edit changes columns 233 and 466. Strata Metal runs the BF16 matrix as Q8_0.'
            : 'La trasformazione classica agisce sulle colonne 233 e 466. Strata Metal esegue la matrice BF16 in Q8_0.'}
        </p>
        <a className="link" href="https://github.com/idavidrein/gpqa" target="_blank" rel="noreferrer">
          GPQA · Rein et al. · CC BY 4.0 <ArrowRight />
        </a>
      </details>
    </div>
  )
}
