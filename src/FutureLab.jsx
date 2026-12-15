import { useState } from 'react'
import { ArrowLeft, ArrowUpRight, FlaskConical, RotateCcw } from 'lucide-react'
import StabilityLab from './StabilityLab.jsx'
import PhaseMemoryLab from './PhaseMemoryLab.jsx'
import FirstPassageLab from './FirstPassageLab.jsx'
import InterferenceLab from './InterferenceLab.jsx'
import FirstDivergenceLab from './FirstDivergenceLab.jsx'
import ConvergenceLab from './ConvergenceLab.jsx'
import NativeEvidence from './NativeEvidence.jsx'
import nativeReport from '../research/screen/native-study-v1.json' with { type: 'json' }
import RivalLab from './RivalLab.jsx'
import experiment from '../research/screen/future-weights-v1.json'
import refit from '../research/screen/future-refit-v2.json'
import { futureTrials, futureLink } from '../research/screen/futureProposals.js'
import { changes, savings, stopSegments } from './futurePlane.js'
import './future-lab.css'

const { P101: priceData, P102: mix, P103: guard } = experiment
const colors = ['var(--lime)', 'var(--violet)', 'var(--plot-amber)']
function Plane({ t, caption, labels, ticks, xTitle, children, onPick }) {
  const x = (fraction) => 72 + fraction * 624
  return (
    <svg
      className="fwChart"
      viewBox="0 0 744 340"
      role="img"
      aria-label={caption}
      onPointerDown={(event) => {
        const svg = event.currentTarget
        const screen = svg.getScreenCTM()
        if (!screen) return
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(screen.inverse())
        onPick(Math.max(0, Math.min(1, (point.x - 72) / 624)))
      }}
    >
      <title>{caption}</title>
      {labels.map(([label, y]) => (
        <g key={label}>
          <line className="fwGridLine" x1={72} x2={696} y1={y} y2={y} />
          <text
            x="64"
            y={y + 5}
            textAnchor="end"
            textLength={String(label).length > 4 ? 58 : undefined}
            lengthAdjust="spacingAndGlyphs"
          >
            {label}
          </text>
        </g>
      ))}
      {ticks.map((label, i) => {
        const at = x(i / (ticks.length - 1))
        return (
          <g key={label}>
            <line className="fwGridLine" x1={at} x2={at} y1={20} y2={265} />
            <text x={at} y="291" textAnchor="middle">
              {label}
            </text>
          </g>
        )
      })}
      {children(x)}
      <text className="fwAxisTitle" x="384" y="327" textAnchor="middle">
        {xTitle}
      </text>
    </svg>
  )
}

function Slider({ label, value, max, step = 1, change, display, marks }) {
  return (
    <div className="fwControl">
      <label>
        <span>
          {label}
          <output>{display}</output>
        </span>
        <input
          type="range"
          style={{ '--progress': (100 * value) / max + '%' }}
          min={0}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={display}
          onChange={(e) => change(Number(e.target.value))}
        />
      </label>
      <div className="fwPills">
        {marks.map(([n, name]) => (
          <button type="button" key={n} aria-pressed={n === value} onClick={() => change(n)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Pair({ name, value }) {
  return (
    <div className="fwPair">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  )
}
function Key({ color, children }) {
  return (
    <span>
      <i style={{ background: color }} />
      {children}
    </span>
  )
}

function Crossing({ t, fmt }) {
  const [trace, choose] = useState(1)
  const [pct, set] = useState(50)
  const q = mix.traces[trace]
  const linear = q.linear[pct],
    packed = q.q8[pct]
  const label = (step) => (step === null ? t('Aperta', 'Open') : step)
  const y = (step) => (step === null ? 30 : 265 - (step * 188) / 512)
  const disagreement = linear !== packed
  const prompt = t('Prima chiusura del ragionamento', 'First reasoning stop')
  const note = disagreement
    ? t('L’arrotondamento Q8 cambia il primo arresto.', 'Q8 rounding changes the first stop.')
    : linear === null
      ? t(
          'La soglia non è stata superata entro il passo 512.',
          'The threshold was never crossed through step 512.',
        )
      : t(
          'Il margine di chiusura diventa positivo per la prima volta a questo passo.',
          'The stop margin first becomes positive at this step.',
        )
  return (
    <>
      <section className="fwPanel">
        <div className="fwLine">
          <h2>{prompt}</h2>
          <label>
            {t('Traccia', 'Trace')}
            <select value={trace} onChange={(e) => choose(Number(e.target.value))}>
              {mix.traces.map((_, i) => (
                <option key={i} value={i}>
                  D{i + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          {t(
            'Ogni posizione orizzontale è una diversa miscela dei pesi. In alto il ragionamento è ancora aperto a 512 token.',
            'Each horizontal position is a different weight mixture. The top strip means reasoning is still open at 512 tokens.',
          )}
        </p>
        <Plane
          t={t}
          caption={prompt + ' · D' + (trace + 1)}
          labels={[[t('Aperta', 'Open'), 30], ...[512, 384, 256, 128, 0].map((n) => [n, y(n)])]}
          ticks={['0%', '20%', '40%', '60%', '80%', '100%']}
          xTitle={t('Quota di H37 nella riga di chiusura', 'H37 share of the stop row')}
          onPick={(v) => set(Math.round(v * 100))}
        >
          {(x) => (
            <>
              <rect x={72} y={12} width={624} height={36} fill="var(--violet)" opacity=".085" rx="6" />
              {stopSegments(q).map((b) => (
                <g key={b.from}>
                  {b.step === null && (
                    <rect
                      x={x(b.from)}
                      y={49}
                      width={x(b.to) - x(b.from)}
                      height={216}
                      fill="var(--violet)"
                      opacity=".06"
                    />
                  )}
                  <path
                    d={'M' + x(b.from) + ' ' + y(b.step) + ' H' + x(b.to)}
                    stroke={colors[1]}
                    strokeWidth="5"
                  />
                </g>
              ))}
              <line
                x1={x(pct / 100)}
                x2={x(pct / 100)}
                y1={10}
                y2={268}
                stroke="#fff"
                opacity=".8"
                strokeDasharray="4 5"
              />
              {q.q8.map((v, i) => (
                <circle
                  key={i}
                  cx={x(i / 100)}
                  cy={y(v)}
                  r={q.linear[i] === v ? 1.95 : 5}
                  fill={q.linear[i] === v ? colors[0] : colors[2]}
                />
              ))}
              <circle cx={x(pct / 100)} cy={y(linear)} r={11} stroke={colors[1]} strokeWidth="3" fill="none" />
              <circle
                cx={x(pct / 100)}
                cy={y(packed)}
                r={6}
                stroke="var(--plot-bg)"
                strokeWidth="2"
                fill={disagreement ? colors[2] : colors[0]}
              />
            </>
          )}
        </Plane>
        <div className="fwLegend">
          <Key color={colors[1]}>{t('Miscela continua', 'Continuous mix')}</Key>
          <Key color={colors[0]}>Q8 · 101 {t('campioni', 'samples')}</Key>
          <Key color={colors[2]}>{t('Q8 cambia il risultato', 'Q8 changes the result')}</Key>
        </div>
      </section>
      <aside className="fwPanel">
        <Slider
          label={t('Quota H37', 'H37 share')}
          value={pct}
          max={100}
          change={set}
          display={pct + '%'}
          marks={[
            [0, 'H16.3'],
            [48, '48%'],
            [50, '50%'],
            [100, 'H37'],
          ]}
        />
        <div className="fwReadouts" aria-live="polite">
          <Pair name={t('Prima di Q8', 'Before Q8')} value={label(linear)} />
          <Pair name={t('Dopo Q8', 'After Q8')} value={label(packed)} />
        </div>
        <p>{note}</p>
        <div className="fwInsight">
          <h3>
            {fmt(q.open * 100, 2)}% · {t('miscele aperte', 'open mixtures')}
          </h3>
          <p>
            {t(
              'Quota dell’intervallo continuo ancora aperta a 512. Non è una probabilità di risposta corretta.',
              'Share of the continuous interval still open at 512. This is not an answer probability.',
            )}
          </p>
          <button
            type="button"
            className="fwLink"
            onClick={() => {
              choose(1)
              set(48)
            }}
          >
            {t('Vedi il confine Q8 su D2', 'Inspect the Q8 boundary on D2')} <ArrowUpRight />
          </button>
        </div>
      </aside>
    </>
  )
}

function Protection({ t }) {
  const [index, select] = useState(5)
  const target = mix.h37
  const stress = guard.stress[index]
  const excluded = refit.folds.map((f) => f.steps[refit.columns.indexOf('P103')])
  const rows = [
    ['H37', target],
    ['P102', mix.repaired],
    ['P103', stress],
    [t('Parziale', 'Partial'), guard.removed],
    [t('Completa', 'Full'), excluded],
  ]
  const open = t('Aperta', 'Open')
  const same = changes(target, stress)
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Quando cambia la prima chiusura?', 'When does the first stop change?')}</h2>
        <p>
          {t(
            'Ogni colonna è una traccia. Confronta il passo di chiusura con H37. Una cella aperta ha raggiunto il limite di 512.',
            'Each column is a trace. Compare its stop with H37. Open means no stop through the limit of 512.',
          )}
        </p>
        <div className="fwMatrix">
          <table>
            <thead>
              <tr>
                <th>{t('Passo', 'Step')}</th>
                {target.map((_, i) => (
                  <th key={i}>D{i + 1}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, values], k) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {values.map((v, i) => (
                    <td key={i} className={k === 0 ? '' : v === target[i] ? 'fwMatch' : 'fwMiss'}>
                      {v === null ? (
                        <>
                          <span className="fwOpenLong">{open}</span>
                          <span className="fwOpenShort" role="img" aria-label={open}>
                            ○
                          </span>
                        </>
                      ) : (
                        v
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fwLegend">
          <Key color={colors[0]}>{t('Uguale a H37', 'Matches H37')}</Key>
          <Key color={colors[2]}>{t('Passo diverso', 'Different step')}</Key>
          <span className="fwOpenShort">○ {open}</span>
        </div>
        <p>
          {t(
            'Le ultime due righe escludono una traccia alla volta, a intensità 100%. L’esclusione parziale riguarda solo la correzione. Quella completa ricalcola anche i pesi di partenza, mantenendo gli obiettivi fissati.',
            'The last two rows omit one trace at a time at 100% strength. Partial exclusion refits only the correction. Full exclusion also refits the parent weights, keeping the schedules fixed.',
          )}
        </p>
      </section>
      <aside className="fwPanel">
        <Slider
          label={t('Intensità di P103', 'P103 strength')}
          value={index}
          max={10}
          display={guard.scalePercent[index] + '%'}
          change={select}
          marks={[
            [0, '95%'],
            [5, '100%'],
            [10, '105%'],
          ]}
        />
        <div className="fwReadouts" aria-live="polite">
          <Pair name={t('Con vincoli', 'Protected')} value={same + '/6'} />
          <Pair name={t('Esclusione completa', 'Full exclusion')} value={changes(target, excluded) + '/6'} />
        </div>
        <div className="fwInsight">
          <h3>
            {guard.stress.filter((row) => changes(target, row) === 6).length}/11{' '}
            {t('intensità stabili', 'stable strengths')}
          </h3>
          <p>
            {t(
              'P102 vincola due punti. P103 protegge anche i passi precedenti, per un totale di 1.830 vincoli. Riprodurre la chiusura non dimostra che la risposta sia corretta.',
              'P102 constrains two points. P103 also protects the preceding steps, for 1,830 constraints in total. Matching a stop does not establish answer quality.',
            )}
          </p>
          <p>
            {t(
              'In D4 e D6 anche H37 ricalcolata fallisce il controllo di intensità sui dati di sviluppo.',
              'For D4 and D6 the refitted H37 parent also fails its strength check on the training data.',
            )}
          </p>
        </div>
      </aside>
    </>
  )
}

function Costs({ t, fmt }) {
  const [price, set] = useState(priceData.price)
  const { policies, tokens } = priceData
  const names = [t('Riga Q8', 'Q8 row'), t('Solo testo', 'Text only'), t('Disallineata', 'Shifted')]
  const lines = [policies.row, policies.text, policies.shift]
  const y = (v) => 265 - (v + 5) * 9.6
  const net = (p) => savings(p, price, tokens)
  const max = 1.5
  const pct = (p) => fmt(net(p), 2) + '%'
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Quanto può costare una verifica?', 'How expensive can a check be?')}</h2>
        <p>
          {t(
            'Asse verticale · risparmio simulato rispetto alla generazione seriale. Sotto zero la verifica costa più dei token anticipati.',
            'Vertical axis · modeled savings over serial generation. Below zero, checks cost more than the skipped tokens.',
          )}
        </p>
        <Plane
          t={t}
          caption={t('Costo e risparmio simulato', 'Cost and modeled savings')}
          labels={[-5, 0, 5, 10, 15, 20].map((v) => [v + '%', y(v)])}
          ticks={[0, 0.3, 0.6, 0.9, 1.2, 1.5].map((v) => fmt(v, 1))}
          xTitle={t('Costo extra di un blocco, in passi seriali', 'Extra cost per block in serial steps')}
          onPick={(f) => set(Math.round(100 * f * max) / 100)}
        >
          {(x) => (
            <>
              <rect x={72} y={y(20)} height={y(10) - y(20)} width={624} fill="var(--lime)" opacity=".04" />
              <line x1={72} x2={696} y1={y(10)} y2={y(10)} stroke="#c3ccdd" strokeDasharray="6 6" />
              <line
                x1={x(price / max)}
                x2={x(price / max)}
                y1={20}
                y2={265}
                stroke="#fff"
                opacity=".75"
                strokeDasharray="4 5"
              />
              {lines.map((p, i) => (
                <g key={i}>
                  <line
                    x1={72}
                    x2={696}
                    y1={y(savings(p, 0, tokens))}
                    y2={y(savings(p, max, tokens))}
                    stroke={colors[i]}
                    strokeWidth="3"
                    strokeDasharray={i === 2 ? '4 5' : undefined}
                  />
                  <circle
                    cx={x(price / max)}
                    cy={y(net(p))}
                    r={i === 0 ? 8 : 4}
                    fill={i === 0 ? 'none' : colors[i]}
                    stroke={colors[i]}
                    strokeWidth="3"
                  />
                </g>
              ))}
            </>
          )}
        </Plane>
        <div className="fwLegend">
          {lines.map((p, i) => (
            <Key key={i} color={colors[i]}>
              {names[i]} · {pct(p)}
            </Key>
          ))}
        </div>
      </section>
      <aside className="fwPanel">
        <Slider
          label={t('Costo ipotizzato', 'Assumed cost')}
          value={price}
          change={set}
          max={max}
          step={0.01}
          display={fmt(price, 2)}
          marks={[
            [0, '0'],
            [0.5, fmt(0.5, 1)],
            [1, '1'],
            [1.5, fmt(1.5, 1)],
          ]}
        />
        <div className="fwReadouts" aria-live="polite">
          <Pair name={names[0]} value={pct(lines[0])} />
          <Pair name={names[1]} value={pct(lines[1])} />
        </div>
        <p>
          {t(
            'Decisioni fisse. Cambia soltanto il prezzo di ciascuna verifica, senza riaddestrare la riga.',
            'Decisions stay fixed. Only the cost of each check changes, without refitting the row.',
          )}
        </p>
        <div className="fwInsight">
          <h3>{t('Obiettivo del 10%', '10% target')}</h3>
          <p>
            {t(
              'La riga anticipa 521 token con 387 verifiche. Il testo ne anticipa 465 con 300. Il modello di costo esclude il recupero degli stati e il ripristino della cache.',
              'The row skips 521 tokens with 387 checks. Text skips 465 with 300. The cost model excludes state retrieval and cache restoration.',
            )}
          </p>
        </div>
      </aside>
    </>
  )
}

const planes = {
  P101: Costs,
  P102: Crossing,
  P103: Protection,
  'answer-stability-v1': StabilityLab,
  'historical-rival-v1': RivalLab,
  'phase-memory-v1': PhaseMemoryLab,
  'first-passage-susceptibility-v1': FirstPassageLab,
  'interference-memory-v1': InterferenceLab,
  'first-divergence-v1': FirstDivergenceLab,
  'semantic-convergence-v1': ConvergenceLab,
}
export default function FutureLab({ id, t, lang, embedded = false, expected }) {
  const [revision, reset] = useState(0)
  const proposal = futureTrials.find((p) => p.id === id)
  const phase = proposal?.family === 'phase-memory-v1'
  const View = planes[id] ?? planes[proposal?.family]
  if (!proposal || !View || (expected && proposal.revision !== expected))
    return <p role="alert">{t('Vista non disponibile per questa revisione.', 'View unavailable for this revision.')}</p>
  const rivals = View === RivalLab
  const passage = View === FirstPassageLab
  const memory = View === InterferenceLab
  const divergence = View === FirstDivergenceLab
  const convergence = View === ConvergenceLab
  const fmt = (v, d) =>
    v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
  return (
    <div className="fw">
      {!embedded && <>
      <div className="fwLine fwTop">
        <a href={'#lab/view/' + id + '/' + lang}>
          <ArrowLeft />
          {t('Laboratorio', 'Lab')} · {id}
        </a>
        <span>
          <FlaskConical /> Qwen4 {memory || convergence || divergence ? 'Unsloth UD-IQ3_XXS' : 'Compact'} ·{' '}
          {divergence ? t('Replay su GPQA già viste', 'Replay on previously seen GPQA questions') :
          memory || convergence ? t('Studio nativo e replay', 'Native study and replay') :
          passage ? t('19 chiusure forzate · Sviluppo', '19 forced stops · Development') :
            phase ? t('Verifica offline', 'Offline screen') : View === StabilityLab
            ? t('Stabilità · replay offline', 'Stability · offline replay')
            : rivals
              ? t('Analisi offline · H33.1', 'Offline analysis · H33.1')
              : t('Replay di sviluppo · 6 tracce', 'Development replay · 6 traces')}
        </span>
      </div>
      <h1>Future-Weight Programming</h1>
      {['P106', 'P112'].includes(id) && <p>
        <a href={'#home/ud-future/' + lang}>{t('Confronto separato su Unsloth', 'Separate Unsloth comparison')} · GPQA · H39 / H39.1 ↗</a>
      </p>}
      <p>
        {divergence ? t('P119 · Cosa cambia quando il primo token diverso chiude il ragionamento?',
          'P119 · What changes when the first different token ends reasoning?') :
          convergence ? t('P118 · Quando conviene proseguire per correggere una risposta sbagliata?',
          'P118 · When does more reasoning rescue a wrong early answer?') :
          memory ? t('P117 · Quando il testo si ripete, lo stato interno aiuta a scegliere come proseguire?',
          'P117 · When text repeats, can the hidden state help pick the continuation?') :
          passage ? t('P116 · Possiamo prevedere se un altro token cambierà la correttezza?',
          'P116 · Can we tell whether another token will change correctness?') :
          phase ? t('Quanto possiamo anticipare durante il ragionamento, e cosa succede dopo la prima chiusura?',
          'How far can we draft during reasoning, and what happens after the first close?') : View === StabilityLab
          ? t(
              'Possiamo distinguere una risposta corretta da una risposta sicura ma errata?',
              'Can we distinguish a correct answer from a confident mistake?',
            )
          : rivals
            ? t(
                'Possiamo ritrovare il rivale di H33.1 e decidere se sceglierlo senza nuove richieste?',
                'Can we recover the H33.1 rival and decide whether to switch without new requests?',
              )
            : t(
                'Possiamo usare ciò che accadrà fra qualche token per costruire un peso che agisca già ora?',
                'Can we use what happens a few tokens later to build a weight that acts now?',
              )}
      </p>
      </>}
      <div className="fwLine fwPicker">
        {embedded ? <a href={futureLink(id, lang)}>
          {t('Vista ampia', 'Wide view')} <ArrowUpRight /></a> :
          <select aria-label={t('Esperimento', 'Experiment')} value={id}
            onChange={(e) => { location.hash = futureLink(e.target.value, lang) }}>
            {futureTrials.map((trial) => <option key={trial.id} value={trial.id}>
              {trial.id} · {t(...trial.title)}
            </option>)}
          </select>}
        <button onClick={() => reset((x) => x + 1)}>
          <RotateCcw />
          {t('Ripristina', 'Reset')}
        </button>
      </div>
      <div className="fwPlanes">
        {(memory || convergence) && <NativeEvidence key={'native-' + id + revision} id={id} t={t} fmt={fmt} report={nativeReport} />}
        <View key={id + revision} t={t} fmt={fmt} id={id} lang={lang} />
      </div>
      <section className="fwPanel fwDecision">
        <div className="fwLine">
          <h2>
            {proposal.revision} · {t(...proposal.title)}
          </h2>
          <a className="fwLink" href={'#hypotheses/' + id + '/' + lang}>
            {t('Scheda ipotesi', 'Hypothesis card')} <ArrowUpRight />
          </a>
        </div>
        <p>{t(...proposal.how)}</p>
        <p>
          <strong>
            {memory || convergence ? t('Prima del test nativo', 'Before native testing') : proposal.verdict === 'hold'
              ? t('In attesa', 'On hold')
              : t('Versione scartata', 'Revision dropped')}
          </strong>{' '}
          · {t(...proposal.finding)}
        </p>
        <details>
          <summary>{memory || convergence ? t('Protocollo originale e criteri', 'Original protocol and criteria') :
            t('Formula e criterio di prova', 'Formula and test criterion')}</summary>
          <code>{proposal.formula}</code>
          {[proposal.prediction, proposal.control, proposal.test, proposal.reopen].map(([it, en]) => (
            <p key={en}>{t(it, en)}</p>
          ))}
          <a className="fwLink" href={proposal.source} target="_blank" rel="noopener noreferrer">
            {t('Lettura scientifica', 'Related research')} ↗
          </a>
        </details>
      </section>
      <p className="fwFoot">
        {passage || memory || convergence ? t('Risultati di sviluppo registrati sul modello locale. Aprire il Lab non avvia il modello.',
          'Development results recorded on the local model. Opening the Lab does not start inference.') : t(
          'Simulazione classica su dati registrati. Nessun peso installato, nessuna nuova risposta GPQA.',
          'Classical replay on recorded data. No weights installed or new GPQA answers generated.',
        )}
      </p>
    </div>
  )
}
