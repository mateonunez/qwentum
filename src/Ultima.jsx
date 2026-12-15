import { ArrowUpRight, ArrowRight, Check, CirclePause, RotateCcw, X } from 'lucide-react'
import Cycles from './Cycles'
import diagnostic from '../benchmark/ultima-h72.json'
import evidence from '../benchmark/ultima-evidence.json'
import { locale } from './Confirmation'
import useTabPreference from './useTabPreference'
import { boundary, crossing } from './ultimaMath'
import './ultima.css'

const { events, fit, diamond, historical } = evidence
const event = (id) => events.find((e) => e.id === id)
const q23 = event(23),
  q26 = event(26),
  q17 = event(17)
const byRole = [23, 26, 14, 19, 15, 16, 17, 20, 29].map(event)
const maxBeta = 1.25
const x = (b) => 42 + (432 * b) / maxBeta
const y = (a) => 230 - 210 * a
const coord = (e, b) => x(b) + ',' + y(boundary(e, b))
const color = ['var(--violet)', 'var(--plot-amber)', 'var(--plot-cyan)']
const signed = (fmt, v) => (v > 0 ? '+' : '') + fmt(v, 3)
const stages = (t) => [
  ['H7.1', t('Vincoli in 2D', '2D constraints')],
  ['H6', t('Stati e risposte', 'States and answers')],
  ['H7.2', t('Norma minima', 'Minimum norm')],
  ['H8', t('Più strati', 'Multiple layers')],
  ['H9', t('Ciclo di verifica', 'Validation loop')],
]

function Plane({ lang, point, set }) {
  const { t, fmt } = lang
  const [a, b] = point
  const [third, toggle] = useTabPreference('ultima.e17', false, (v) => typeof v === 'boolean')
  const low = boundary(q23, b),
    high = boundary(q26, b)
  const inBand = a > low && a < high
  const presets = [
    ['H1', 1, 0],
    [t('Specchio', 'Mirror'), 0, 1],
    ['H7.1', fit.alpha, 1],
    [t('Arrotondata', 'Rounded'), 0.35, 1],
  ]
  function place(e) {
    const svg = e.currentTarget
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    const clamp = (n, m) => Math.round(Math.max(0, Math.min(m, n)) * 1000) / 1000
    set([clamp((230 - pos.y) / 210, 1), clamp(((pos.x - 42) * maxBeta) / 432, maxBeta)])
  }
  return (
    <section className="panel uPlane">
      <div className="row">
        <h2>{t('Due decisioni, una miscela', 'Two decisions, one mixture')}</h2>
        <button
          className="uReset"
          aria-label={t('Ripristina H7.1', 'Reset H7.1')}
          onClick={() => {
            set([fit.alpha, 1])
            toggle(false)
          }}
        >
          <RotateCcw />
          H7.1
        </button>
      </div>
      <p>
        {t(
          'Scegli un punto. Nel verde E23 chiude al token 256 ed E26 continua al 334, a parità di prefisso.',
          'Pick a point. In green, E23 closes at token 256 and E26 continues at 334 on the same prefixes.',
        )}
      </p>
      <div className="uPlot">
        <svg
          viewBox="0 0 500 268"
          role="img"
          aria-label={t(
            'Margini nulli di E23 ed E26 in funzione di α e β',
            'Zero margins of E23 and E26 as a function of α and β',
          )}
          onClick={place}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <path
                d={'M42 ' + y(i / 5) + ' H474 M' + x(i / 4) + ' 20 V230'}
                stroke="var(--edge)"
                strokeWidth="1"
              />
              <text x="32" y={y(i / 5) + 4} textAnchor="end">
                {fmt(i / 5, 1)}
              </text>
              <text x={x(i / 4)} y="248" textAnchor="middle">
                {fmt(i / 4, 2)}
              </text>
            </g>
          ))}
          <text x="7" y="12">
            α
          </text>
          <text x="488" y="261">
            β
          </text>
          <polygon
            points={[coord(q23, fit.betaMin), coord(q23, maxBeta), coord(q26, maxBeta)].join(' ')}
            fill={third ? '#98a5ba20' : '#bbfa8040'}
          />
          {[q23, q26, ...(third ? [q17] : [])].map((e, i) => (
            <line
              key={e.id}
              x1={x(0)}
              x2={x(maxBeta)}
              y1={y(boundary(e, 0))}
              y2={y(boundary(e, maxBeta))}
              stroke={color[i]}
              strokeWidth="2.3"
            />
          ))}
          <path
            d={'M42 ' + y(a) + ' H' + x(b) + ' V230'}
            fill="none"
            stroke="#b1bed3"
            strokeDasharray="4 4"
          />
          <circle cx={x(b)} cy={y(a)} r="12" fill={inBand && !third ? '#bdf98230' : '#fff2'} />
          <circle
            cx={x(b)}
            cy={y(a)}
            r="5.5"
            stroke="var(--plot-bg)"
            fill={inBand && !third ? 'var(--lime)' : '#fff'}
          />
        </svg>
        <div className="uKey">
          <span>
            <i style={{ background: color[0] }} />
            {t('Sopra E23', 'Above E23')}
          </span>
          <span>
            <i style={{ background: color[1] }} />
            {t('Sotto E26', 'Below E26')}
          </span>
          <button aria-pressed={third} onClick={() => toggle(!third)}>
            {third ? '−' : '+'} {third ? t('Sopra E17', 'Above E17') : t('Vincolo E17', 'E17 constraint')}
          </button>
        </div>
      </div>
      <div className="uControls">
        {['α · H1', 'β · ' + t('Specchio', 'Mirror')].map((name, i) => (
          <label key={name}>
            <span>
              {name}
              <output>{fmt(point[i], i ? 3 : 5)}</output>
            </span>
            <input
              aria-label={name}
              type="range"
              min="0"
              max={i ? maxBeta : 1}
              value={point[i]}
              step={i ? 0.001 : 0.00001}
              onChange={(e) => set(i ? [a, +e.target.value] : [+e.target.value, b])}
              style={{ '--progress': (100 * point[i]) / (i ? maxBeta : 1) + '%' }}
            />
          </label>
        ))}
      </div>
      <div className="rChoices">
        {presets.map(([label, alpha, beta]) => (
          <button key={label} aria-pressed={alpha === a && beta === b} onClick={() => set([alpha, beta])}>
            {label}
          </button>
        ))}
      </div>
      <div className={'uBand' + (third || !inBand ? ' outside' : '')} aria-live="polite">
        {third ? (
          t('Nessuna miscela soddisfa i tre vincoli.', 'No mixture satisfies all three constraints.')
        ) : low >= high ? (
          t('I due vincoli sono incompatibili a questo β.', 'The two constraints conflict at this β.')
        ) : (
          <>
            {inBand ? <Check /> : <X />} {fmt(low, 5)} &lt; α &lt; {fmt(high, 5)}
          </>
        )}
      </div>
    </section>
  )
}

function Margins({ lang, point }) {
  const { t, fmt } = lang
  return (
    <section className="panel uMargins">
      <div className="row">
        <h2>{t('Al momento della chiusura di H1', 'At the H1 stop')}</h2>
        <span>{t('Prima della nuova Q8', 'Before requantization')}</span>
      </div>
      <p>
        {t(
          'Vogliamo ripetere le chiusure corrette e rinviare quelle errate. Sopra zero si chiude, sotto zero si continua.',
          'Keep correct stops and defer wrong ones. Above zero, stop. Below zero, continue.',
        )}
      </p>
      <div className="uTable" role="table" aria-label={t('Margini di chiusura', 'Stop margins')}>
        <div className="uTr" role="row">
          {[t('Caso', 'Case'), 't', t('Obiettivo', 'Target'), 'H1', t('Miscela', 'Mixture')].map((s) => (
            <span role="columnheader" key={s}>
              {s}
            </span>
          ))}
        </div>
        {byRole.map((e) => {
          const { at, met, early, first } = crossing(e, ...point)
          const h1 = crossing(e, 1, 0).at
          const Icon = met ? Check : X
          return (
            <div key={e.id} className="uTr" role="row">
              <strong role="cell">
                E{e.id}
                {e.fit ? ' *' : ''}
              </strong>
              <span role="cell">{e.t}</span>
              <span role="cell">{e.h1 === 'correct' ? t('Chiudi', 'Stop') : t('Continua', 'Continue')}</span>
              <span role="cell">{signed(fmt, h1)}</span>
              <span role="cell" className={'uValue ' + (met ? 'met' : 'miss')}>
                <span className="uBar" aria-hidden="true">
                  <i
                    style={{
                      width: Math.min(50, Math.abs(at) * 4) + '%',
                      [at > 0 ? 'left' : 'right']: '50%',
                    }}
                  />
                </span>
                {early ? 't ' + first : signed(fmt, at)} <Icon />
              </span>
            </div>
          )
        })}
      </div>
      <p className="uSmall">
        {t(
          '* Calibrazione. E29 ha un limite di 4.096 token, le altre 1.024. Se la miscela chiude prima, mostriamo il primo token t.',
          '* Calibration. E29 has a 4,096-token limit, the others 1,024. An earlier stop is shown as its first token t.',
        )}
      </p>
      <p className="uSmall">
        {t(
          'Le altre sei tracce non hanno una chiusura H1. Una chiusura rinviata lascia incerto l’esito finale.',
          'Six other traces have no H1 stop. A delayed stop leaves the final answer unknown.',
        )}
      </p>
    </section>
  )
}

function Replay({ lang }) {
  const { t, fmt } = lang
  const [point, set] = useTabPreference(
    'ultima.point',
    [fit.alpha, 1],
    (p) =>
      Array.isArray(p) &&
      p.length === 2 &&
      p.every((v, i) => Number.isFinite(v) && v >= 0 && v <= (i ? maxBeta : 1)),
  )
  return (
    <>
      <div className="uIntro">
        <h2>
          {t(
            'Possiamo far chiudere E23 e lasciare che E26 continui?',
            'Can we stop E23 and let E26 continue?',
          )}
        </h2>
        <code>C′ = C + α ΔH1 + β Δ{t('Specchio', 'Mirror')}</code>
      </div>
      <div className="rPanels">
        <Plane lang={lang} point={point} set={set} />
        <Margins lang={lang} point={point} />
      </div>
      <div className="rPanels">
        <section className="panel">
          <div className="rk">{t('Limite geometrico', 'Geometric limit')}</div>
          <h2>{t('E17 richiede una terza scelta', 'E17 adds a third decision')}</h2>
          <p>
            {t(
              'Con H1 da sola servirebbero insieme α > 0,7732 e α < 0,7255. Lo specchio risolve il conflitto per β > 0,2351. Ma per conservare anche la chiusura di E17 e rinviare E26 occorre β < −0,5001.',
              'H1 alone needs both α > 0.7732 and α < 0.7255. Adding the mirror solves the conflict for β > 0.2351. Preserving the E17 stop while delaying E26 requires β < −0.5001.',
            )}
          </p>
          <p>
            {t(
              'Questi tre segni sono incompatibili nel piano. E17 potrebbe comunque rispondere bene più tardi. H7.2 potrà cercare altre direzioni.',
              'The three signs conflict in this plane. E17 could still answer correctly later. H7.2 can search other directions.',
            )}
          </p>
        </section>
        <section className="panel">
          <div className="rk">{t('Due righe fisse · Dopo Q8', 'Two fixed rows · After Q8')}</div>
          <h2>Diamond 66 · β = 1</h2>
          <table className="rScores">
            <thead>
              <tr>
                {[
                  'α',
                  t('Prima chiusura', 'First stop'),
                  t('Max prima', 'Prior max'),
                  t('Margine', 'Margin'),
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {diamond.map((row) => (
                <tr key={row.row}>
                  <th>{fmt(row.alpha, 5)}</th>
                  <td>{row.stop}</td>
                  <td>{signed(fmt, row.priorPeak)}</td>
                  <td>{signed(fmt, row.margin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {t(
              'Previsioni su 687 stati registrati. I due coefficienti generano pesi Q8 diversi. Solo la prima riga è nel piano.',
              'Forecasts on 687 recorded states. The coefficients produce different Q8 weights. Only the first row is in the plan.',
            )}
          </p>
        </section>
      </div>
    </>
  )
}

function History({ lang: { t } }) {
  const transitions = [
    ['correct-correct', t('Corretta → Corretta', 'Correct → Correct')],
    ['wrong-correct', t('Errata → Corretta', 'Wrong → Correct')],
    ['unfinished-correct', t('Limite → Corretta', 'Limit → Correct')],
    ['unfinished-wrong', t('Limite → Errata', 'Limit → Wrong')],
    ['unfinished-invalid', t('Limite → Formato', 'Limit → Invalid')],
    ['unfinished-unfinished', t('Limite → Limite', 'Limit → Limit')],
    ['wrong-wrong', t('Errata → Errata', 'Wrong → Wrong')],
  ]
  return (
    <section className="panel">
      <div className="rk">{t('Misure reali · Prima di H6', 'Measured · Before H6')}</div>
      <h2>GPQA Extended · {historical.n} × 1024</h2>
      <table className="rScores">
        <thead>
          <tr>
            <th>{t('Dall’originale', 'From original')}</th>
            <th>H1</th>
            <th>H2</th>
          </tr>
        </thead>
        <tbody>
          {transitions.map(([key, label]) => (
            <tr key={key}>
              <th>{label}</th>
              {historical.pairs.map((arm, i) => (
                <td key={i}>{arm[key] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'H1 e H2 recuperano due risposte incomplete e ne trasformano dodici in errori espliciti. Nessuna risposta errata diventa corretta.',
          'H1 and H2 recover two unfinished answers and turn twelve into explicit errors. No wrong answer becomes correct.',
        )}
      </p>
    </section>
  )
}

function Diagnostic({ lang: { t, fmt } }) {
  return (
    <section className="panel">
      <div className="rk">{t('Simulazione dopo Q8 · Un solo caso', 'Post-Q8 simulation · One case')}</div>
      <h2>Diamond 66 · {t('Chiusura al token 134', 'Stop at token 134')}</h2>
      <p>
        {t(
          'Imponiamo 134 passi senza chiudere e una chiusura. ε è la distanza minima richiesta dallo zero.',
          'Require 134 steps without stopping, then one stop. ε is the minimum distance from zero.',
        )}
      </p>
      <table className="rScores">
        <thead>
          <tr>
            {['ε', t('Chiusura', 'Stop'), t('Margine', 'Margin'), t('Vincoli', 'Constraints'), '‖ΔC‖'].map(
              (name) => (
                <th key={name}>{name}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {diagnostic.checks.map((r) => (
            <tr key={r.row}>
              <th>{fmt(r.epsilon, 1)}</th>
              <td>{r.stop}</td>
              <td>{signed(fmt, r.margin)}</td>
              <td className={r.count === r.satisfied ? 'rBest' : 'rBad'}>
                {r.satisfied}/{r.count}
              </td>
              <td>{fmt(r.decodedNorm, 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rNote">
        {t(
          'Entrambe prevedono la chiusura voluta. Con ε = 0,5 il margine scende a +0,457 dopo Q8. La decisione regge, il vincolo di distanza no.',
          'Both predict the intended stop. With ε = 0.5 the margin drops to +0.457 after Q8. The stop survives and the distance constraint fails.',
        )}
      </p>
      <p>
        {t(
          'Prova sullo stesso caso usato per scegliere il token. Queste due righe restano fuori dal confronto.',
          'This case supplied the target token. Both rows stay outside the comparison.',
        )}
      </p>
    </section>
  )
}

function Protocol({ lang, index }) {
  const { t } = lang
  const [title, formula, idea, needs, decision] = [
    null,
    [
      t('Quando conviene chiudere?', 'When is it worth stopping?'),
      'v = (Σ + λI)⁻¹ (μ₊ − μ₋)',
      t(
        'Confrontiamo gli stati in cui una chiusura forzata porta a una risposta corretta con quelli che portano a un errore. Proviamo la differenza dei centroidi e la sua variante di Fisher.',
        'Separate states where a forced stop yields a correct answer from those yielding a wrong answer. Compare the centroid difference with a regularized Fisher direction.',
      ),
      t(
        'Servono stati e risposte complete agli stessi prefissi. I soli punteggi delle lettere sono indizi. Limiti e formati invalidi restano separati.',
        'Collect states and full answers on identical prefixes. Letter scores are proxies. Keep limits and format failures separate.',
      ),
      t(
        'Escludi una domanda intera per volta. Confronta con il solo tempo trascorso e con il margine originale.',
        'Hold out one whole question at a time. Compare against elapsed tokens alone and the original margin.',
      ),
    ],
    [
      t('Qual è la modifica minima?', 'What is the smallest edit?'),
      'min ½‖ΔC‖²   ·   sᵢ(mᵢ + hᵢᵀΔC) ≥ ε',
      t(
        'Usiamo tutte le 2.048 coordinate disponibili. Il segno desiderato è +1 per chiudere e −1 per continuare. I prefissi precedenti devono restare aperti.',
        'Use all 2,048 coordinates. The desired sign is +1 to stop and −1 to continue. Earlier prefixes must stay open.',
      ),
      t(
        'Serve la matrice degli stati di H6 con obiettivi compatibili. Le due proiezioni di H7.1 non bastano a ricostruirla.',
        'Requires H6 states and compatible targets. Two H7.1 projections cannot recover the state matrix.',
      ),
      t(
        'Dopo Q8 ricontrolla ogni disuguaglianza e la prima chiusura. Confronta con H7.1 e la norma minima H5 sugli stessi casi.',
        'Recheck each inequality and the first stop after Q8. Compare against H7.1 and the H5 minimum norm on identical cases.',
      ),
    ],
    [
      t('Quali strati cambiano la decisione?', 'Which layers change the decision?'),
      'ΔWₗ = αₗ uₗ vₗᵀ',
      t(
        'Perturbiamo uno strato per volta in due direzioni opposte su copie isolate. Misuriamo il margine a prefisso fisso prima di combinare gli interventi.',
        'Apply opposite perturbations to one layer at a time on isolated copies. Measure the fixed-prefix margin before combining edits.',
      ),
      t(
        'Servono le matrici locali verificate e nuove misure per ±ε e ±ε/2. Se la quantizzazione annulla la modifica, la sensibilità rimane sconosciuta.',
        'Verify local tensors and measure ±ε and ±ε/2. If quantization erases an edit, its sensitivity remains unknown.',
      ),
      t(
        'Confronta la somma prevista con l’effetto congiunto misurato. Gli stati cambiano e la formula della sola riga di uscita perde esattezza.',
        'Compare the predicted sum with the measured joint effect. Internal states change, so the output-row formula loses exactness.',
      ),
    ],
    [
      t('Quale versione conservare?', 'Which version should we keep?'),
      'J = A − λₜ T − λₑ E − λᵣ R',
      t(
        'Confrontiamo accuratezza, costo normalizzato, errori espliciti e regressioni. I candidati devono prima superare le soglie del benchmark.',
        'Compare accuracy, normalized cost, explicit errors and regressions. Candidates must first clear the benchmark thresholds.',
      ),
      t(
        'Prima del ciclo servono pesi di utilità, limite cumulativo alle modifiche, verificatore e domande indipendenti mai usate nella selezione.',
        'Before iteration, fix the utility weights, cumulative edit cap, verifier and independent questions never used for selection.',
      ),
      t(
        'Blocca le regressioni e verifica il candidato su dati nuovi. Conserva la versione precedente finché il confronto resta inconcludente.',
        'Reject regressions and verify the candidate on fresh data. Keep the prior version while evidence is inconclusive.',
      ),
    ],
  ][index]
  return (
    <div className="rPanels">
      <section className="panel">
        <div className="rk">
          {stages(t)[index][0]} · {t('Protocollo proposto', 'Proposed protocol')}
        </div>
        <h2>{title}</h2>
        <p>{idea}</p>
        <code className="uFormula">{formula}</code>
        <h3>{t('Dati necessari', 'Required inputs')}</h3>
        <p>{needs}</p>
        <h3>{t('Verifica', 'Check')}</h3>
        <p>{decision}</p>
      </section>
      {index === 1 ? (
        <History lang={lang} />
      ) : index === 2 ? (
        <Diagnostic lang={lang} />
      ) : (
        <section className="panel">
          <div className="rk">{t('Dipendenze', 'Dependencies')}</div>
          <h2>{t('Dagli stati alla verifica', 'From states to validation')}</h2>
          <ol className="uSteps">
            {[
              t('H6 · Etichetta gli stati con l’esito osservato', 'H6 · Label states by observed answer'),
              t('H7.2 · Risolvi i vincoli sui pesi', 'H7.2 · Solve constraints on weights'),
              t('H8 · Misura gli effetti tra strati', 'H8 · Measure cross-layer effects'),
              t('H9 · Valuta con domande indipendenti', 'H9 · Evaluate on independent questions'),
            ].map((step, i) => (
              <li key={step} aria-current={index === i + 1 ? 'step' : undefined}>
                <ArrowRight />
                {step}
              </li>
            ))}
          </ol>
          <p>
            {t(
              'Questi passaggi sono in preparazione. H7.1 è già calcolabile dai dati salvati.',
              'These steps are in preparation. H7.1 can already be computed from saved data.',
            )}
          </p>
        </section>
      )}
    </div>
  )
}

export default function Ultima({ english, resources }) {
  const lang = locale(english)
  const { t } = lang
  const options = [
    ['H10', t('Interferenza adattiva', 'Adaptive interference')],
    ['H11', t('Riconoscere i cicli', 'Loop detection')],
    ['H12', t('Fasi native', 'Native phases')],
    ['3D', t('Vincoli su 14 casi', 'Constraints on 14 cases')],
    ...stages(t),
  ]
  const [id, select] = useTabPreference('ultima.hypothesis', 'H10', (v) => options.some(([key]) => key === v))
  const index = stages(t).findIndex(([key]) => key === id)
  return (
    <div className="research benchmark ultima">
      <div className="headline">
        <div>
          <h1>
            Ultima <span>· {t('Dalle decisioni ai pesi', 'From decisions to weights')}</span>
          </h1>
          <p>
            Qwen4 Compact · High ·{' '}
            {t('Progettazione e verifica delle modifiche', 'Designing and testing weight edits')}
          </p>
        </div>
        <a className="rAction" href={'#ultima/live' + t('/it', '/en')}>
          {t('Piano e live', 'Plan and live results')} <ArrowUpRight />
        </a>
      </div>
      {resources}
      <div className="uStages">
        <select
          aria-label={t('Ipotesi di Ultima', 'Ultima hypothesis')}
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          {options.map(([id, name]) => (
            <option key={id} value={id}>
              {id === '3D' ? 'H7 · 3D' : id} · {name}
            </option>
          ))}
        </select>
        <div className="uState">
          <CirclePause />
          {id === 'H10'
            ? t(
                'Analisi storica · Apri il live per i test attuali',
                'Historical analysis · Open live results for current tests',
              )
            : index === 0 || id === '3D' || id === 'H12'
              ? t(
                  'Simulazione offline · Il piano resta invariato',
                  'Offline simulation · The plan stays unchanged',
                )
              : index === 2
                ? t('Prova di calibrazione · Senza inferenza', 'Calibration check · No inference')
                : t('In preparazione · Nessuna inferenza', 'In preparation · No inference')}
        </div>
      </div>
      {index < 0 ? (
        <Cycles id={id} lang={lang} />
      ) : index === 0 ? (
        <Replay lang={lang} />
      ) : (
        <Protocol lang={lang} index={index} />
      )}
    </div>
  )
}
