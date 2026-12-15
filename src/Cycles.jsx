import { useState, useEffect } from 'react'
import data from '../benchmark/ultima-cycles.json'
const { replay, phase, geometry } = data
const sign = (v, fmt, n = 3) => (v > 0 ? '+' : '') + fmt(v, n)

function Wave({ lang: { t, fmt } }) {
  const [step, choose] = useState(3)
  const [trace, set] = useState(null)
  const d = replay.checkpoints[step]
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/dimension-h52-long-block-0.json', { signal: ctrl.signal })
      .then((r) => r.json())
      .then((obj) => set(obj.series['29'][0]))
      .catch(() => {
        if (!ctrl.signal.aborted) set([])
      })
    return () => ctrl.abort()
  }, [])
  const x = trace?.slice(d.t - d.window, d.t) ?? []
  const normalize = (a) => {
    const mean = a.reduce((s, n) => s + n, 0) / a.length
    const z = a.map((n) => n - mean)
    const scale = Math.hypot(...z)
    return z.map((n) => n / scale)
  }
  const u = normalize(x.slice(d.lag)),
    v = normalize(x.slice(0, -d.lag))
  const norm = Math.max(1e-5, ...u.map(Math.abs), ...v.map(Math.abs))
  const line = (a, color) => (
    <polyline
      points={a.map((y, i) => [(500 * i) / (a.length - 1), 77 - (68 * y) / norm].join(',')).join(' ')}
      stroke={color}
      fill="none"
      strokeWidth="1.25"
      vectorEffect="non-scaling-stroke"
    />
  )
  const valid = u.length && Math.abs(u.reduce((s, y, i) => s + y * v[i], 0) - d.r) < 1e-7
  return (
    <section className="panel">
      <div className="rk">E29 · {t('Margini registrati', 'Recorded margins')}</div>
      <h2>{t('Quanto si ripete il segnale?', 'How much does the signal repeat?')}</h2>
      <div className="rChoices">
        {replay.checkpoints.map((c, i) => (
          <button key={c.t} aria-pressed={i === step} onClick={() => choose(i)}>
            {i === 0 ? 'H2 · ' : i === 3 ? 'H1 · ' : ''}
            {c.t}
          </button>
        ))}
      </div>
      <div className="cycleRead">
        <strong>ρ {fmt(d.r, 3)}</strong>
        <span>
          τ {d.lag} token{t('', 's')}
        </span>
        <span>I+ {fmt(d.plus, 3)}</span>
        <span>I− {fmt(d.minus, 3)}</span>
      </div>
      {valid ? (
        <svg
          className="cycleWave"
          viewBox="0 0 500 154"
          preserveAspectRatio="none"
          role="img"
          aria-label={t('Margini centrati e sovrapposti', 'Centered overlapping margins')}
        >
          <path d="M0 77 H500" stroke="#435268" strokeDasharray="4 5" />
          {line(u, 'var(--lime)')}
          {line(v, 'var(--violet)')}
        </svg>
      ) : (
        <p>{trace ? t('Traccia non verificata', 'Unverified trace') : t('Caricamento…', 'Loading…')}</p>
      )}
      <p>
        <span style={{ color: 'var(--lime)' }}>{t('Margine', 'Margin')}</span> ·{' '}
        <span style={{ color: 'var(--violet)' }}>{t('Margine ritardato', 'Lagged margin')}</span> · {d.window} token
        {t('', 's')} {t('prima di', 'before')} {d.t}
      </p>
      <p>
        {t(
          'Le linee sovrapposte indicano ripetizione del punteggio. Il contenuto e gli stati interni potrebbero cambiare.',
          'Overlapping lines show a repeating score. The content and hidden states could still change.',
        )}
      </p>
    </section>
  )
}

function Adaptive({ lang }) {
  const { t, fmt } = lang
  const [gate, change] = useState(true)
  return (
    <>
      <div className="uIntro">
        <h2>
          {t(
            'La periodicità sceglie meglio di un semplice timer?',
            'Does periodicity outperform a simple timer?',
          )}
        </h2>
        <code>ρ = max R(τ) · R = (I+ − I−) / 4</code>
      </div>
      <div className="rPanels">
        <Wave lang={lang} />
        <section className="panel">
          <div className="rk">{t('Simulazione retrospettiva', 'Retrospective replay')} · GPQA Extended</div>
          <h2>{t('La scelta avviene alla proposta H2', 'The choice occurs at the H2 proposal')}</h2>
          <div className="rChoices">
            <button aria-pressed={gate} onClick={() => change(true)}>
              {t('Prima di H2', 'Before H2')}
            </button>
            <button aria-pressed={!gate} onClick={() => change(false)}>
              {t('Prima di H1', 'Before H1')}
            </button>
          </div>
          <table className="rScores">
            <thead>
              <tr>
                {[t('Caso', 'Case'), 't', 'τ', 'ρ', 'I+', 'I−', gate ? 'H10' : 'H1'].map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {replay.cases.map((c) => {
                const d = gate ? c.atH2 : c.atH1
                return (
                  <tr key={c.id}>
                    <th>E{c.id}</th>
                    <td>{gate ? c.t2 : c.t1}</td>
                    <td>{d.lag}</td>
                    <td className={d.r >= 0.5 ? 'rBest' : ''}>{fmt(d.r, 3)}</td>
                    <td>{fmt(d.plus, 3)}</td>
                    <td>{fmt(d.minus, 3)}</td>
                    <td>{gate ? 'H' + c.gate : c.h1 === 'correct' ? '✓' : '×'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p>
            {gate
              ? t(
                  'Da 16 a 128 token di ritardo, fino a 512 token precedenti e almeno 64 in comune. Con ρ ≥ 0,5 scegliamo H2. Negli altri casi usiamo H1.',
                  'Lags 16–128, up to 512 previous tokens and at least 64 overlapping samples. At ρ ≥ 0.5 choose H2. Otherwise use H1.',
                )
              : t(
                  'Questi valori spiegano le chiusure di H1 a posteriori. Non entrano nella decisione anticipata di H10.',
                  'These scores describe H1 stops retrospectively. They are unavailable for the earlier H10 decision.',
                )}
          </p>
          <p className="rNote">
            {t(
              'Su E29 al token 545 il segnale vale 0,189. Il picco a 114 token diventa evidente più avanti, quando H2 avrebbe già chiuso.',
              'On E29 at token 545 the signal is 0.189. The 114-token peak emerges later, after H2 would already have stopped.',
            )}
          </p>
        </section>
      </div>
      <section className="panel">
        <div className="rk">
          {t('Quattro casi già osservati · 4.096 token', 'Four previously seen cases · 4,096 tokens')}
        </div>
        <h2>
          {t(
            'Stesse scelte del timer, 102 token in meno di H1',
            'Same choices as the timer, 102 fewer tokens than H1',
          )}
        </h2>
        <div className="tableBox">
          <table className="rScores cycleResults">
            <thead>
              <tr>
                {[
                  t('Versione', 'Version'),
                  t('Corrette', 'Correct'),
                  t('Errate', 'Wrong'),
                  t('Formato', 'Invalid'),
                  t('Ragionamento', 'Reasoning'),
                  t('Totali', 'Total'),
                  t('Tempo', 'Time'),
                ].map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {replay.totals.map((r, i) => (
                <tr key={r.name}>
                  <th>
                    {i === 0 ? lang.names[0] : r.name}
                    {i >= 3 ? ' *' : ''}
                  </th>
                  <td>{r.correct}/4</td>
                  <td>{r.wrong}</td>
                  <td>{r.invalid}</td>
                  <td>{fmt(r.reasoning)}</td>
                  <td>{fmt(r.tokens)}</td>
                  <td>{r.ms == null ? '—' : fmt(r.ms / 1000, 1) + ' s'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            '* Risposte registrate ricombinate, senza tempo misurato. Il risparmio del 3,23% riguarda i token di ragionamento rispetto a H1. Nessun vantaggio sul timer nei quattro casi.',
            '* Recombined recorded answers without measured time. The 3.23% reduction is in reasoning tokens relative to H1. No advantage over the timer on these four cases.',
          )}
        </p>
      </section>
    </>
  )
}

function Geometry({ lang: { t, fmt } }) {
  const g = geometry
  return (
    <div className="rPanels">
      <section className="panel">
        <div className="rk">
          {t('Prima della nuova quantizzazione', 'Before requantization')} · {fmt(g.n)}{' '}
          {t('posizioni', 'positions')}
        </div>
        <h2>{t('Una terza direzione cambia il segno', 'A third direction changes the sign')}</h2>
        <table className="rScores">
          <thead>
            <tr>
              <th>{t('Direzioni', 'Directions')}</th>
              <th>{t('Margine minimo', 'Worst margin')}</th>
            </tr>
          </thead>
          <tbody>
            {g.models.map((r) => (
              <tr key={r.name}>
                <th>{r.name.replace('Mirror', t('Specchio', 'Mirror'))}</th>
                <td>{sign(r.worst, fmt, 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <code className="uFormula">
          ΔC = {fmt(g.models[3].coef[0], 4)} ΔH1 + {fmt(g.models[3].coef[1], 4)} ΔMirror −{' '}
          {fmt(-g.models[3].coef[2], 4)} ΔMin
        </code>
        <p>
          ‖ΔC‖ = {fmt(g.norm, 3)} · ‖C‖ = {fmt(g.baseNorm, 3)}
        </p>
        <p>
          {t(
            'Nei tre punti di chiusura H1, usando solo H1 e Specchio',
            'At the three H1 stops, using H1 and Mirror alone',
          )}
        </p>
        <p>
          m₂₆ = {fmt(g.identity[0], 5)} m₁₇ + {fmt(g.identity[1], 5)} m₂₃ + {fmt(g.identity[2], 5)}
        </p>
      </section>
      <section className="panel">
        <div className="rk">{t('Una domanda esclusa a turno', 'Leave one question out')}</div>
        <h2>
          {g.folds.filter((x) => x.worst > 0).length}/14 · {t('Vincoli rispettati', 'Constraints satisfied')}
        </h2>
        <div className="uFolds">
          {g.folds.map((f) => (
            <span key={f.id} className={f.worst < 0 ? 'negative' : ''}>
              E{f.id}
              <br />
              {sign(f.worst, fmt, 2)}
            </span>
          ))}
        </div>
        <p>
          {t(
            'Il numero indica il margine peggiore sulla domanda esclusa. Un valore negativo viola almeno un vincolo. La correttezza finale rimane ignota.',
            'Each value is the worst held-out margin. A negative value violates at least one constraint. Final accuracy is unknown.',
          )}
        </p>
        <h3>E29 · {t('Quattro soluzioni distinte', 'Four distinct solutions')}</h3>
        <code className="uFormula">{g.points.map((p) => p.t).join(' → ')}</code>
        <p>
          {t(
            'Ogni chiusura richiede coefficienti diversi. La distanza di 114 token concorda con il segnale osservato.',
            'Each stop uses different coefficients. The 114-token spacing agrees with the observed signal.',
          )}
        </p>
      </section>
    </div>
  )
}

export default function Cycles({ id, lang }) {
  const { t, fmt } = lang
  if (id === 'H10') return <Adaptive lang={lang} />
  if (id === '3D') return <Geometry lang={lang} />
  const decoder = id === 'H11'
  return (
    <div className="rPanels">
      <section className="panel">
        <div className="rk">
          {id} ·{' '}
          {decoder
            ? t('Verifica da preparare', 'Planned test')
            : t('Simulazione su Diamond 66', 'Diamond 66 simulation')}
        </div>
        <h2>
          {decoder
            ? t('Un solo stato riconosce il ciclo?', 'Can one state identify the loop?')
            : t('Le fasi cambiano la chiusura?', 'Do phases shift the stop?')}
        </h2>
        <code className="uFormula">
          {decoder ? 'C′ = C + α (Σ + λI)⁻¹ (μloop − μproductive)' : 'C′ = C + α (u cos φ + v sin φ)'}
        </code>
        <p>
          {decoder
            ? t(
                'Prima verifichiamo se lo stato al token t predice la ripetizione del margine passato meglio del tempo e del margine attuale. Poi verifichiamo se chiudere proprio lì migliora la risposta.',
                'First check whether one state predicts past repetition better than elapsed tokens and the current margin. Then test whether stopping there improves the answer.',
              )
            : t(
                'Estraiamo le parti reale e immaginaria della frequenza dominante dagli stati centrati. Le rendiamo ortonormali prima di ruotare la modifica a norma costante.',
                'Extract real and imaginary components at the dominant frequency of centered states. Orthonormalize them before rotating an edit with fixed norm.',
              )}
        </p>
        <p className="rNote">
          {decoder
            ? t(
                'Servono stati completi sincronizzati con le risposte a chiusura forzata. Le tracce GPQA attuali contengono solo proiezioni. Una sola traiettoria completa non basta per escludere una domanda alla volta.',
                'Full states must align with forced-close answers. Existing GPQA traces contain projections. A single dense trajectory cannot support leave-one-question-out validation.',
              )
            : t(
                'Sulla sola traiettoria di calibrazione tutte le fasi mantengono la chiusura originale. Non selezioniamo un vincitore.',
                'On the single calibration path all phases preserve the original stop. No winner selected.',
              )}
        </p>
      </section>
      <section className="panel">
        <h2>
          {decoder
            ? t('Due prove prima di modificare i pesi', 'Two checks before editing')
            : t('360 fasi · 360 righe Q8 distinte', '360 phases · 360 distinct Q8 rows')}
        </h2>
        {decoder ? (
          <ol className="uSteps">
            <li>
              01 ·{' '}
              {t(
                'Escludi domande intere. Controlla la posizione e la difficoltà.',
                'Hold out whole questions. Control for position and difficulty.',
              )}
            </li>
            <li>
              02 ·{' '}
              {t(
                'Confronta l’esito fermandoti e continuando dallo stesso prefisso.',
                'Compare stopping and continuing from the same prefix.',
              )}
            </li>
          </ol>
        ) : (
          <>
            <code className="uFormula">
              τ = {phase.period.lag} · ρ = {fmt(phase.period.r, 3)}
              <br />
              ‖ΔC‖ = {fmt(phase.norm, 5)} · Q8 {fmt(phase.q8Norm[0], 5)}–{fmt(phase.q8Norm[1], 5)}
            </code>
            <h3>
              {phase.stops.filter((s) => s === 686).length}/360 ·{' '}
              {t('prima chiusura a 686', 'first stop at 686')}
            </h3>
            <p>
              {t(
                'Picco debole al bordo della banda, norma di Min. Il periodo di 114 token appartiene a E29. Per studiarlo servono gli stati completi di quella domanda.',
                'Weak peak at the band edge, using the Min norm. The 114-token period belongs to E29. Studying that cycle requires E29 states.',
              )}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
