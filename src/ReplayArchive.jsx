import FutureReadouts from './FutureReadouts.jsx'
import { useState } from 'react'
import { catalog } from '../research/catalog.js'
import { reviews } from '../research/reviews.js'
import './replay-archive.css'

// Only the local development UI loads archived source and console results.
const files = import.meta.env.DEV
  ? import.meta.glob('../research/evidence/R*.md', { query: '?raw', import: 'default' })
  : {}

const decisions = new Map(reviews.map(([n, decision, it, en]) => [n, { decision, it, en }]))

export function reviewLabels(t) {
  return {
    advance: t('Da approfondire', 'Pursue'),
    reference: t('Riferimenti', 'References'),
    retire: t('Scartate', 'Set aside'),
    pending: t('In attesa', 'Pending'),
    all: t('Tutte', 'All'),
  }
}

export function replayGroups(t) {
  const labels = {
    control: t('Riferimento', 'Reference'),
    signal: t('Segnale esplorativo', 'Exploratory signal'),
    negative: t('Nessun vantaggio', 'No advantage'),
    mixed: t('Risultato misto', 'Mixed evidence'),
    open: t('Da verificare', 'Untested'),
  }
  return catalog
    .map(([n, status, it, en, formula, resultIt, resultEn]) => ({
      id: 'R' + n,
      title: t(it, en),
      scope: 'research',
      replay: true,
      decision: decisions.get(n)?.decision ?? 'pending',
      n,
      status,
      formula,
      verdict: labels[status],
      items: [['R' + n, t(resultIt, resultEn), it, en, formula, labels[status]]],
    }))
    .reverse()
}

export function testFor(n, t) {
  if (n === 105)
    return t(
      'Usare più domande con le posizioni A–D bilanciate. Tenere intere famiglie di domande fuori dalla stima dei pesi.',
      'Use more questions with balanced A–D positions. Hold out entire question families when fitting weights.',
    )
  if (n === 106)
    return t(
      'Per isolare il contributo della fase, confrontare con gli stessi tre segnali a fase zero e con la media.',
      'Isolate phase effects by comparing the same three signals at zero phase and with arithmetic averaging.',
    )
  if (n === 107)
    return t(
      'Confrontare posizioni apprese e posizioni neutre a parità di lunghezza e costo.',
      'Compare learned and neutral positions at matched length and cost.',
    )
  if (n === 108)
    return t(
      'Chiedere conferma su due letture riduce le perdite da cinque a due in 30 traiettorie correlate. Il costo delle letture annulla il risparmio stimato.',
      'Requiring a repeated winner with rising confidence reduces losses from five to two across 30 correlated paths. Probe costs erase the estimated savings.',
    )

  if (n === 104)
    return t(
      'Fissare soglia e pesi, cambiare domande e misurare il tempo totale. Una sola differenza nella sequenza invalida il test.',
      'Freeze the cutoff and weights, change questions and time the full run. Any sequence mismatch invalidates the test.',
    )
  if (n === 102)
    return t('Separare domande di sviluppo e verifica. Confrontare gli stessi checkpoint.', 'Split development and validation questions. Match checkpoint times.')
  if (n === 103)
    return t('Senza la traccia più favorevole il confronto diventa 48 a 47. Misurare il costo della verifica.', 'Removing the strongest trace leaves 48 versus 47. Measure verification cost.')
  if (n === 101)
    return t(
      'Ripetere senza la traccia migliore, includendo il costo del feedback e confrontando entrambe le soglie fisse.',
      'Repeat without the strongest trace, include feedback overhead and compare with both fixed cutoffs.',
    )
  if (n >= 96 && n <= 100)
    return t(
      'Alternare le soglie sullo stesso hardware con identici token verificati. Registrare il tempo di ogni verifica e confrontare anche la generazione seriale.',
      'Alternate cutoffs on the same hardware with identical verified tokens. Time each verification and include serial decoding as a reference.',
    )
  if (n >= 91 && n <= 95)
    return t(
      'Fissare soglie e predittore prima di raccogliere nuove tracce. Misurare separatamente il costo della verifica e il tempo totale per token confermato.',
      'Freeze cutoffs and predictor before collecting new traces. Measure verification cost separately from total time per confirmed token.',
    )
  if (n === 85 || n === 86)
    return t(
      'La scelta ideale usa il futuro. Confrontare una regola che vede solo il passato con il riferimento, includendo il costo del predittore.',
      'Hindsight uses future outcomes. Test a rule that sees only the past against the reference, including predictor cost.',
    )
  if (n >= 87 && n <= 90)
    return t(
      'Fissare le soglie prima di raccogliere nuove tracce e misurare la latenza nativa. Le sei domande hanno già orientato la scelta delle prove.',
      'Freeze cutoffs before collecting new traces and measure native latency. These six questions already informed the experiment design.',
    )
  if (n === 82)
    return t(
      'Confrontare l’errore recente e quello ritardato con la previsione senza correzione. La prima verifica perde token su tutte e sei le tracce.',
      'Compare fresh and delayed errors against the uncorrected prediction. Adding the latest error loses hits on all six traces.',
    )
  if (n === 83 || n === 84)
    return t(
      'B è il piano orientato dei due ultimi stati verificati. Fissare il peso a 0,125 e confrontare il valore assoluto con il segno su tracce nuove, includendo il costo della ricerca.',
      'B is the oriented plane of the last two verified states. Freeze the weight at 0.125 and compare absolute and signed scores on new traces, including retrieval cost.',
    )
  if (n === 79)
    return t(
      'A parità di 300 tentativi, la seconda scelta con entropia indovina 75 volte. Abbassare la soglia della prima scelta arriva a 181. Ripetere con una soglia fissata prima del test.',
      'At 300 attempts, the entropy-based retry gets 75 right. Relaxing the initial threshold gets 181. Repeat with a cutoff fixed in advance.',
    )
  if ([78, 81].includes(n))
    return t(
      'Il simbolo ∧ descrive un’area orientata. Confrontare coppie opposte, concordi e neutre su nuove tracce, mantenendo fisso il numero di tentativi. Qui contiamo token previsti, prima della verifica.',
      'The ∧ symbol describes an oriented area. Compare opposing, aligned and neutral pairs on fresh traces with equal retry budgets. Counts here are token predictions before verification.',
    )
  if (n === 80)
    return t(
      'Fissare la soglia su nuove tracce e misurare il tempo totale. Qui H usa solo i token già disponibili al predittore.',
      'Freeze the cutoff on fresh traces and measure total time. H uses only tokens already available to the predictor.',
    )
  if (n === 77)
    return t(
      'Confrontare λ pari a 1 e 1,5 su nuove tracce con costi di verifica misurati.',
      'Compare λ of 1 and 1.5 on new traces with measured verification costs.',
    )
  if (n === 76)
    return t(
      'Ripetere su nuove domande con lo stesso limite di proposte e includere i suffissi del prompt. Confrontare anche il decoder nativo.',
      'Repeat on new questions with equal proposal budgets and include prompt suffixes. Compare against the native decoder too.',
    )
  if (n === 74 || n === 75)
    return t(
      'Misurare sullo stesso hardware generazione seriale, suffissi nativi e soglia 0,70. Tenere fissi prompt e token. Il costo dei suffissi è solo una stima per il nuovo metodo.',
      'Time serial decoding, native suffixes and threshold 0.70 on the same hardware. Match prompts and tokens. Suffix cost is only a proxy for the new method.',
    )
  if (n === 5)
    return t(
      'Registrare gli stati intermedi e prevedere il passo successivo da un livello precedente. Includere il costo di lettura.',
      'Record intermediate states and predict the next step from an earlier layer. Include readout cost.',
    )
  if (n <= 15)
    return t(
      'Tenere fisso lo storico disponibile. Il vantaggio deve superare il suffisso più lungo su domande nuove.',
      'Freeze available history. Beat longest-suffix matching on unseen questions.',
    )
  if (n <= 27)
    return t(
      'Usare lo stesso vocabolario per tutti i metodi. Confrontare con il vicino più simile e contare anche le regressioni.',
      'Match vocabularies across methods. Compare with the closest neighbor and count regressions too.',
    )
  if (n <= 38)
    return t(
      'Rimescolare le direzioni e ripetere a parità di candidati. Se il controllo eguaglia il risultato, la geometria resta da dimostrare.',
      'Shuffle directions and repeat with identical candidates. A tie leaves the geometry claim unproven.',
    )
  if (n <= 50)
    return t(
      'Ripetere a cache fredda e calda. Contare letture e tempo di verifica, poi confrontare ogni decisione col riferimento.',
      'Repeat with cold and warm caches. Include reads and verification time, then compare every decision with the reference.',
    )
  if (n <= 62)
    return t(
      'Escludere la domanda valutata anche dalla memoria di calibrazione. Confrontare a uguale copertura e contare le posizioni uniche.',
      'Exclude each test question from calibration memory too. Compare at equal coverage and count unique positions.',
    )
  return t(
    'Bloccare la soglia prima del test. Verificare su tracce nuove la sequenza completa e la latenza, incluso il costo delle proposte rifiutate.',
    'Freeze the threshold before testing. Check full-sequence equality and latency on new traces, including rejected drafts.',
  )
}

function Records({ id, t }) {
  const [runs, setRuns] = useState(null)
  const [choice, choose] = useState(0)
  const [error, setError] = useState(false)
  const read = files['../research/evidence/' + id + '.md']
  async function load() {
    try {
      const raw = await read()
      const items = raw
        .split(/^## Run /m)
        .slice(1)
        .map((block) => {
          const parts = block.split('```')
          if (!parts[3]) throw Error('Incomplete record')
          return { source: parts[1].slice(7).trimEnd(), output: parts[3].slice(5).trimEnd() }
        })
      if (!items.length) throw Error('Missing evidence')
      choose(items.length - 1)
      setRuns(items)
    } catch {
      setError(true)
    }
  }
  return (
    <details
      className="raRecords"
      onToggle={(e) => {
        if (e.currentTarget.open && read && !runs) load()
      }}
    >
      <summary>{t('Risultati e riproduzione', 'Results and reproduction')}</summary>
      {read && !runs && (
        <p role="status">
          {error
            ? t('Lettura fallita. Riapri per riprovare.', 'Read failed. Reopen to retry.')
            : t('Caricamento…', 'Loading…')}
        </p>
      )}
      {runs && (
        <div className="lgVariants">
          {runs.map((_, j) => (
            <button key={j} aria-pressed={choice === j} onClick={() => choose(j)}>
              {t('Prova', 'Run')} {j + 1}
            </button>
          ))}
        </div>
      )}
      <p>
        {t('Archivio locale', 'Local archive')} · research/evidence/{id}.md
      </p>
      <code>
        python3 -B research/replay.py {id}
        {runs ? ' ' + (choice + 1) : ''} --run
      </code>
      <p>
        {t(
          'Richiede i dati locali originali. Aprire questa scheda non esegue il codice.',
          'Requires the original local inputs. Opening this card never executes code.',
        )}
      </p>
      {runs && (
        <>
          <pre tabIndex={0}>{runs[choice].output}</pre>
          <details>
            <summary>{t('Script Python', 'Python source')}</summary>
            <pre tabIndex={0}>{runs[choice].source}</pre>
          </details>
        </>
      )}
    </details>
  )
}

const comparisons = {
  72: [
    ['Copia', 'Copy', 1472, 9.42],
    ['Due passi + copia', 'Two steps + copy', 1406, 126.08],
    ['Rotazione', 'Rotation', 1378, 382.83],
    ['Propagazione', 'Propagation', 1003, 389.21],
    ['Affine', 'Affine', 906, 336.92],
    ['Traslazione', 'Translation', 878, 282.83],
  ],
}

function Segments({ rows, t, fmt }) {
  return (
    <div className="lgViz raSegments">
      <strong>{t('8 token consecutivi esatti', '8 consecutive exact tokens')}</strong>
      <p>
        {t(
          '24.357 partenze comuni · mediana del solo predittore',
          '24,357 shared starts · predictor median only',
        )}
      </p>
      {rows.map(([it, en, count, us]) => (
        <div key={en}>
          <span>{t(it, en)}</span>
          <i>
            <b style={{ width: (100 * count) / Math.max(...rows.map((r) => r[2])) + '%' }} />
          </i>
          <strong>{fmt(count, 0)}</strong>
          <span>{fmt(us, 2)} µs</span>
        </div>
      ))}
      <p>
        {t(
          'La copia vince sui blocchi da otto. Sommando tutti i prefissi esatti, due passi più copia ottiene 36.890 token, la copia 32.424.',
          'Copy wins on full blocks of eight. Summing all exact prefixes, two steps plus copy yields 36,890 tokens versus 32,424 for copy.',
        )}
      </p>
    </div>
  )
}

function RelatedPaper({ n, t }) {
  const [title, url] =
    n === 101
      ? ['When Drafts Evolve', '2603.12617']
      : n >= 91 && n <= 94
        ? ['Draft Calibration', '2611.33111']
        : (n >= 85 && n <= 90) || (n >= 95 && n <= 100)
          ? ['CoRe-Draft', '2612.06332']
          : n === 82
            ? ['Feedback Shortcut', '2611.28227']
            : [78, 79, 81].includes(n)
              ? [
                  'Van Heijst · Fig. 3',
                  'https://people.eng.unimelb.edu.au/imarusic/proceedings/18/412%20-%20van%20Heijst.pdf',
                ]
              : n === 80
                ? ['AdaEDL', '2410.18351']
                : n === 65
                  ? ['Loschmidt Echo', '1206.6348']
                  : n === 69
                    ? ['Dephasing channels', 'https://www.nature.com/articles/s41534-022-00550-2']
                    : n === 70
                      ? ['LibraSpec', '2608.08721']
                      : n === 71
                        ? ['Learning to Draft', '2603.01639']
                        : n === 72 || n === 66
                          ? ['Multi-token prediction', '2404.19737']
                          : n <= 15 || n === 50 || n === 73 || n === 76
                            ? ['SuffixDecoding', '2411.04975']
                            : n <= 38
                              ? ['EAGLE', '2401.15077']
                              : ['Speculative decoding', '2211.17192']
  return (
    <p>
      {t('Lettura correlata', 'Related paper')} ·{' '}
      <a
        href={url.startsWith('https:') ? url : 'https://arxiv.org/abs/' + url}
        target="_blank"
        rel="noreferrer"
      >
        {title} ↗
      </a>
    </p>
  )
}

function CopyCost({ t, fmt }) {
  const rows = [
    [0, 116, 22746, 1.36641],
    [1, 153, 23472, 1.35828],
    [2, 170, 23830, 1.35739],
    [4, 153, 23746, 1.35894],
  ]
  return (
    <div className="lgViz raCost">
      <strong>{t('Costo della copia', 'Cost of copying')}</strong>
      <table>
        <thead>
          <tr>
            {[
              t('Contesto', 'Context'),
              t('Blocchi esatti', 'Exact blocks'),
              t('Proposte', 'Drafts'),
              t('Stima', 'Estimate'),
            ].map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([min, hits, count, speed]) => (
            <tr key={min}>
              <td>{min ? '≥ ' + min : 'R68.1'}</td>
              <td>{hits}</td>
              <td>{fmt(count, 0)}</td>
              <td>{fmt(speed, 4)}×</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'Contesto minimo prima del token corrente. Un blocco esatto contiene otto token consecutivi.',
          'Minimum matching context before the current token. An exact block contains eight consecutive tokens.',
        )}
      </p>
    </div>
  )
}

function ThresholdCost({ t, fmt, methods = false }) {
  const rows = methods
    ? [
        [t('Copia', 'Copy'), 68.11, 1.06934, 1.01835],
        [t('Ibrido', 'Hybrid'), 77.74, 1.21859, 1.0723],
        [t('Geometria', 'Geometry'), 81.75, 1.22716, 1.08277],
      ]
    : [
        [0.18, 49.42, 1.36733, 0.97444],
        [0.55, 72.56, 1.28804, 1.0784],
        [0.7, 81.75, 1.22707, 1.0827],
        [0.8, 89.51, 1.17068, 1.07345],
        [0.9, 94.81, 1.08369, 1.0395],
        [0.95, 98.03, 1.02056, 1.00903],
      ]
  return (
    <div className="lgViz raCost raThreshold">
      <strong>
        {t('Velocità stimata rispetto alla generazione seriale', 'Estimated speed relative to serial decoding')}
      </strong>
      <table>
        <thead>
          <tr>
            <th>{methods ? t('Metodo', 'Method') : t('Soglia', 'Cutoff')}</th>
            <th>{t('Accettati', 'Accepted')}</th>
            <th>β 12.5%</th>
            <th>β 52.33%</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([cut, hit, low, fit]) => (
            <tr key={cut}>
              <td>{methods ? cut : fmt(cut, 2)}</td>
              <td>{fmt(hit, 2)}%</td>
              <td>{fmt(low, 3)}×</td>
              <td>{fmt(fit, 3)}×</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'β misura il costo aggiuntivo per proposta in frazioni di un passo. Sotto 1× si perde tempo.',
          'β is extra cost per proposal as a fraction of a step. Below 1× is slower.',
        )}
      </p>
    </div>
  )
}

function RotationTable({ t, fmt }) {
  const rows = [
    [t('Iniziale', 'Initial'), 10946, 10946],
    [t('Neutra', 'Neutral'), 10601, 10601],
    [t('Opposta', 'Opposing'), 10581, 10354],
    [t('Concorde', 'Aligned'), 10353, 10537],
  ]
  return (
    <div className="lgViz raCost">
      <strong>{t('Token indovinati per centro di rotazione', 'Correct tokens by center of rotation')}</strong>
      <table>
        <thead>
          <tr>
            <th>{t('Scelta', 'Choice')}</th>
            <th>{t('Stato attuale', 'Current state')}</th>
            <th>{t('Media locale', 'Local mean')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, a, b]) => (
            <tr key={name}>
              <td>{name}</td>
              <td>{fmt(a, 0)}</td>
              <td>{fmt(b, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(
          'Stessi casi in entrambe le colonne. Servono almeno tre vicini per distinguere le coppie.',
          'Both columns use the same cases. At least three neighbors are needed to distinguish pairs.',
        )}
      </p>
    </div>
  )
}

function VerificationCosts({ t, fmt, first = false }) {
  const rows = first
    ? [
        [43.211, 1.12417, 1.11656],
        [52.326, 1.08831, 1.08636],
        [60.793, 1.05699, 1.05973],
        [70.782, 1.02228, 1.02995],
      ]
    : [
        [43.211, 1.11265, 1.12161],
        [52.326, 1.08269, 1.08654],
        [60.793, 1.05627, 1.05588],
        [70.782, 1.02671, 1.02186],
      ]
  return (
    <div className="lgViz raCost">
      <strong>
        {t('Velocità stimata rispetto alla generazione seriale', 'Estimated speed relative to serial decoding')}
      </strong>
      <table>
        <thead>
          <tr>
            <th>{t('Costo β', 'Cost β')}</th>
            <th>{first ? t('Base 0,625', 'Base 0.625') : t('Fissa a 0,70', 'Fixed at 0.70')}</th>
            <th>{first ? t('Prudente 0,70', 'Cautious 0.70') : t('Calibrata', 'Fitted')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([cost, a, b]) => (
            <tr key={cost}>
              <td>{fmt(cost, 2)}%</td>
              <td>{fmt(a, 4)}×</td>
              <td>{fmt(b, 4)}×</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {first
          ? t(
              'β è il costo di una proposta rispetto a un passo. Il punto di pareggio vale solo per questi due metodi. La tabella include il tempo CPU del predittore.',
              'β is the cost of a proposal relative to a step. Break-even applies only to these two methods. The table includes predictor CPU time.',
            )
          : t(
              'β è il costo di una proposta rispetto a un passo. La soglia calibrata su cinque domande rimane uguale per tutta la sesta. CPU inclusa.',
              'β is the cost of a proposal relative to a step. The cutoff fitted on five questions stays fixed throughout the sixth. CPU included.',
            )}
      </p>
    </div>
  )
}

function CutoffComparison({ t, fmt }) {
  const [percent, setPercent] = useState(52.5)
  const beta = percent / 100
  const ms = (rounds, offers, cpu) => ((rounds + beta * offers) * 21.76278 + cpu) / 30720
  const low = ms(22942, 9879, 2633.1)
  const high = ms(25378, 5968, 2593.22)
  const highWins = high < low
  const count = [0.6551, 0.7867, 0.5852, 0.4275, 0.7239, 0.586].filter(
    (cross) => beta > cross === highWins,
  ).length
  return (
    <div className="lgViz raCost">
      <label>
        {t('Costo per proposta in % di un passo', 'Offer cost as % of one step')} ·{' '}
        <strong>{fmt(percent, 1)}%</strong>
        <input
          style={{ display: 'block', width: '100%', accentColor: 'currentColor' }}
          type="range"
          min="33"
          max="80"
          step="0.5"
          value={percent}
          onChange={(event) => setPercent(Number(event.target.value))}
        />
      </label>
      <p aria-live="polite">
        <strong>
          {t('Soglia più veloce', 'Faster cutoff')} {fmt(highWins ? 0.8 : 0.625, 3)}
        </strong>
        {' · '}
        {fmt(Math.abs(high - low), 3)} ms/token · {count}/6 {t('tracce concordi', 'traces agree')}
      </p>
      <p>
        {t(
          'Stima del replay con tempo CPU incluso. Sposta il cursore per simulare il costo della verifica.',
          'Replay estimate including CPU time. Move the slider to simulate verification cost.',
        )}
      </p>
    </div>
  )
}

export function StudyVisuals({ n, t, fmt }) {
  return (
    <>
      {comparisons[n] && <Segments rows={comparisons[n]} t={t} fmt={fmt} />}
      {n === 108 && <FutureReadouts t={t} fmt={fmt} />}
      {n === 104 && (
        <div className="raRecords">
          <strong>{t('Turni di verifica simulati · meno è meglio', 'Simulated verification rounds · lower is better')}</strong>
          {[
            [t('Seriale', 'Serial'), 3072],
            [t('Un salto', 'One step'), 2737],
            [t('Due diretti', 'Two direct'), 2723],
            [t('Due in catena', 'Two chained'), 2700],
          ].map(([label, count]) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <span style={{ flex: 1 }}>{label}</span>
              <meter min={0} max={3072} value={count} aria-label={label} style={{ width: '38%' }} />
              <b>{fmt(count, 0)}</b>
            </div>
          ))}
          <p>{t(
            'In catena, 46 coppie esatte contro 18 dirette. Il verificatore corregge gli errori prima di avanzare.',
            'Chaining yields 46 exact pairs versus 18 direct. The verifier corrects errors before advancing.',
          )}</p>
        </div>
      )}
      {n === 73 && <CopyCost t={t} fmt={fmt} />}
      {n === 75 && <ThresholdCost t={t} fmt={fmt} />}
      {n === 81 && <RotationTable t={t} fmt={fmt} />}
      {n === 90 && <VerificationCosts t={t} fmt={fmt} />}
      {n === 94 && <VerificationCosts t={t} fmt={fmt} first />}
      {n === 100 && <CutoffComparison t={t} fmt={fmt} />}
      {n === 76 && <ThresholdCost t={t} fmt={fmt} methods />}
      {n === 76 && (
        <p>
          {t(
            'Copia con soglia 0,60 · 3.612 proposte. Ibrido con copia prioritaria a 0,70 · 8.636. Geometria a 0,70 · 8.382. Ogni metodo restituisce la sequenza registrata dopo verifica.',
            'Copy at 0.60 · 3,612 proposals. Copy first at 0.70 · 8,636. Geometry at 0.70 · 8,382. Each method returns the recorded sequence after verification.',
          )}
        </p>
      )}
    </>
  )
}

export default function ReplayArchive({ group, t, fmt, onNavigate, sequence }) {
  const { n, id, formula, status } = group
  const review = decisions.get(n)
  const index = sequence.findIndex((g) => g.id === id)
  const previous = sequence[index - 1]
  const next = sequence[index + 1]
  return (
    <div className="raCard">
      {review && (
        <div className="raReview" data-decision={review.decision}>
          <strong>{reviewLabels(t)[review.decision]}</strong>
          <p>{t(review.it, review.en)}</p>
        </div>
      )}
      <code>{formula}</code>
      <StudyVisuals n={n} t={t} fmt={fmt} />
      <div className="lgSource">{t('Come metterla alla prova', 'How to challenge it')}</div>
      <p>{testFor(n, t)}</p>
      <p>
        {n === 105 || n === 106 || n === 108 || n === 102 || n === 50 || n === 74 || (n >= 96 && n <= 99)
          ? t('Log già registrati. Nessuna nuova inferenza.', 'Archived logs. No new inference.')
          : status === 'open'
            ? t('Nessuna esecuzione registrata.', 'No recorded run.')
            : t(
                'Replay offline · 6 tracce Qwen4 Compact High. I confronti ripetuti sono correlati. I fattori × di velocità sono stime.',
                'Offline replay · 6 Qwen4 Compact High traces. Repeated comparisons are correlated. Speedup factors are estimates.',
              )}
      </p>
      {n >= 63 && n <= 73 && (
        <p>
          {t(
            'Scenario standard · 20 ms per passo e 12,5% per proposta. R70 esclude il tempo del predittore nel calcolo del limite.',
            'Default scenario · 20 ms per step and 12.5% per proposal. R70 excludes predictor time from its bound.',
          )}
        </p>
      )}
      {n === 74 && (
        <p>
          {t(
            'Le 24 prove lunghe riutilizzano domande delle 84 originali. β varia dal 43,21% al 60,79% ricampionando i sei blocchi.',
            'The 24 long runs reuse questions from the original 84. Resampling six blocks gives a β range of 43.21% to 60.79%.',
          )}
        </p>
      )}
      {n === 75 && (
        <p>
          {t(
            '30.720 transizioni correlate · 21,76 ms per passo. Solo 11 prove native su 84 raggiungono la densità della soglia 0,70.',
            '30,720 correlated transitions · 21.76 ms per step. Only 11 of 84 native runs reach the offer density of threshold 0.70.',
          )}
        </p>
      )}
      {n >= 105 && n <= 108 ? (
        <p>
          {t('Lettura correlata', 'Related paper')} ·{' '}
          {n === 107 ? (
            <a href="https://arxiv.org/abs/2310.02226" target="_blank" rel="noreferrer">Pause tokens ↗</a>
          ) : (
            <a href="https://arxiv.org/abs/2610.15501" target="_blank" rel="noreferrer">Large Decision Models ↗</a>
          )}
        </p>
      ) : <RelatedPaper n={n} t={t} />}
      {status !== 'open' && <Records key={id} id={id} t={t} />}
      <nav onClick={onNavigate} className="raNav" aria-label={t('Navigazione ricerca', 'Research navigation')}>
        {previous && <a href={'#ultima/hypotheses/' + previous.id + t('/it', '/en')}>← {previous.id}</a>}
        {next && <a href={'#ultima/hypotheses/' + next.id + t('/it', '/en')}>{next.id} →</a>}
      </nav>
    </div>
  )
}
