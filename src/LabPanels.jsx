import { useState } from 'react'
import {
  Activity,
  ArrowRight,
  Braces,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { source } from './physics'

const textFor = (english) => (it, en) => (english ? en : it)
const format = (v, d = 6) => v.toFixed(d).replace('-', '−')
const pct = (v) => (v * 100).toFixed(3) + '%'

function Field({ english, label, value, max, onChange, skip, color, rows = false }) {
  const [draft, setDraft] = useState(null)
  function step(dir) {
    let n = value + dir
    if (n === skip) n += dir
    if (n >= 0 && n <= max) onChange(n)
  }
  function commit() {
    if (
      draft !== null &&
      draft.trim() !== '' &&
      Number.isInteger(+draft) &&
      +draft >= 0 &&
      +draft <= (rows ? max * 2 + 1 : max) &&
      +draft !== skip
    )
      onChange(rows ? Math.floor(+draft / 2) : +draft)
    setDraft(null)
  }
  return (
    <div className="field">
      <span>
        {color && <i style={{ background: color }} />}
        {label}
      </span>
      <div className="stepper">
        <button
          title={english ? 'Previous ' + label : label + ' precedente'}
          disabled={value === 0 || (value === 1 && skip === 0)}
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <input
          title={
            rows
              ? english
                ? 'Enter the first row of the pair'
                : 'Inserisci la prima riga della coppia'
              : undefined
          }
          aria-label={label}
          inputMode="numeric"
          value={draft ?? (rows ? value * 2 + ' – ' + (value * 2 + 1) : value)}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur()
          }}
        />
        <button
          title={english ? 'Next ' + label : label + ' successiva'}
          disabled={value === max || (value === max - 1 && skip === max)}
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
function Slider({ label, value, onChange, min = 0, max, step = 1, unit = '°', color }) {
  return (
    <div className="slider" style={{ '--tone': color }}>
      <span className="row">
        {label}
        <output>
          {value}
          {unit}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(+e.target.value)}
        style={{ '--progress': (100 * (value - min)) / (max - min) + '%' }}
      />
      <span className="row ends">
        <span>
          {min}
          {unit}
        </span>
        <span>
          {max}
          {unit}
        </span>
      </span>
    </div>
  )
}
export function Params({ p, m, change, reset, help, english = true }) {
  const t = textFor(english)
  const wave = p.mode === 'waves'
  return (
    <aside className="panel params">
      <div className="row">
        <h2>
          <SlidersHorizontal />
          {t('Parametri', 'Parameters')}
        </h2>
        <button title={t('Ripristina parametri', 'Reset parameters')} onClick={reset}>
          <RotateCcw />
        </button>
      </div>
      {p.mode !== 'grover' && (
        <div className="columns">
          <Field
            english={english}
            label={t('Colonna A', 'Column A')}
            color="var(--plot-cyan)"
            max={511}
            value={p.a}
            skip={p.mode === 'mirror' ? undefined : p.b}
            onChange={(n) => change({ a: n })}
          />
          {p.mode !== 'mirror' && (
            <Field
              english={english}
              label={t('Colonna B', 'Column B')}
              color="var(--violet)"
              max={511}
              value={p.b}
              skip={p.a}
              onChange={(n) => change({ b: n })}
            />
          )}
        </div>
      )}
      {wave && (
        <Field
          english={english}
          rows
          label={t('Righe osservate', 'Selected rows')}
          max={1023}
          value={p.pair}
          onChange={(n) => change({ pair: n })}
        />
      )}
      {m.before && (
        <div className="row projection">
          <span>
            {t('Proiezione su u', 'Projection onto u')} · {p.a}
          </span>
          <output>
            {format(m.dot, 4)} → {format(m.projected, 4)}
          </output>
        </div>
      )}
      <div className="ranges">
        {wave && (
          <Slider
            label={t('Angolo di mix θ', 'Mixing angle θ')}
            max={90}
            value={p.theta}
            onChange={(n) => change({ theta: n })}
          />
        )}
        {(wave || p.mode === 'test') && (
          <Slider
            label={t('Fase relativa φ', 'Relative phase φ')}
            max={360}
            color="var(--violet)"
            value={p.phi}
            onChange={(n) => change({ phi: n })}
          />
        )}
        {p.mode === 'grover' && (
          <>
            <Slider
              label={t('Soglia di proiezione', 'Projection threshold')}
              min={0.01}
              max={0.15}
              step={0.005}
              value={p.threshold}
              unit=""
              onChange={(n) => change({ threshold: n })}
            />
            <Slider
              label={t('Iterazioni', 'Iterations')}
              max={20}
              value={p.k}
              unit=""
              onChange={(n) => change({ k: n })}
            />
            <p>
              {t('Indici marcati', 'Marked indices')} · {m.hits.length} / 512
            </p>
          </>
        )}
        {p.mode === 'mirror' && (
          <p>
            {t(
              'La direzione u deriva dal contrasto fra 13 parole. Il riflesso inverte la componente lungo u e conserva quella perpendicolare.',
              'The unit vector u comes from a contrast between 13 words. Reflection flips the component along u and preserves the perpendicular component.',
            )}
          </p>
        )}
        {p.mode === 'test' && (
          <p>
            {t(
              'Confronta due colonne normalizzate. Le onde di riferimento + e − mostrano i limiti per vettori identici e opposti.',
              'Compare two normalized columns. The + and − reference waves show the limits for identical and opposite vectors.',
            )}
          </p>
        )}
      </div>
      <button className="formula" onClick={help}>
        <span>
          {
            {
              waves: (
                <>
                  A′ = cos θ · A + e<sup>iφ</sup> sin θ · B
                </>
              ),
              mirror: 'w′ = w − 2u(uᵀw)',
              grover: 'Pₖ = sin²((2k + 1) α)',
              test: 'P₀ = (1 + cos φ · ⟨A,B⟩) / 2',
            }[p.mode]
          }
        </span>
        <CircleHelp />
      </button>
    </aside>
  )
}
export function Results({ p, m, explain, english = true }) {
  const t = textFor(english)
  const [tab, setTab] = useState(false)
  const [query, setQuery] = useState('')
  const pair = p.pair * 2
  const waves = p.mode === 'waves'
  const first = query !== '' && tab ? Math.min(2047, Number(query)) : pair
  return (
    <section className="panel results">
      <div className="row">
        <h2>
          <Activity />
          {m.before ? t('Pesi generati', 'Generated weights') : t('Misurazione', 'Measurement')}
        </h2>
        <button className="link" onClick={explain}>
          {t('Come funziona', 'How it works')} <ArrowRight />
        </button>
      </div>
      {m.before ? (
        <>
          <div className="metrics">
            {(waves ? ['A′', 'B′'] : ['w′']).map((letter, i) => (
              <div key={letter}>
                <small>
                  {t('Colonna', 'Column')} {i ? p.b : p.a} · {letter} [{pair}]
                </small>
                <div className="nums">
                  <span>{format(m.before[i][pair])}</span>
                  <ArrowRight />
                  <strong>{format(m.rounded[i][pair])}</strong>
                </div>
              </div>
            ))}
            <div>
              <small>{t('Pesi modificati', 'Modified weights')} · BF16</small>
              <strong>
                {m.changed.toLocaleString(t('it-IT', 'en-US'))}{' '}
                <span>/ {(2048 * m.before.length).toLocaleString(t('it-IT', 'en-US'))}</span>
              </strong>
            </div>
            <div>
              <small>{t('Errore di inversione', 'Inversion error')}</small>
              <strong>{pct(m.relativeError)}</strong>
            </div>
          </div>
          <button className="reveal" aria-expanded={tab} onClick={() => setTab(!tab)}>
            <Braces />{' '}
            {tab ? t('Nascondi valori', 'Hide values') : t('Esplora valori raw', 'Explore raw values')}{' '}
            <ChevronDown />
          </button>
          {tab && (
            <div className="raw">
              <div className="row">
                <label>
                  {t('Riga iniziale', 'Starting row')}{' '}
                  <input
                    type="number"
                    min={0}
                    max={2047}
                    value={query}
                    placeholder={String(pair)}
                    onChange={(e) =>
                      setQuery(
                        e.target.value === ''
                          ? ''
                          : String(Math.min(2047, Math.max(0, Math.floor(+e.target.value)))),
                      )
                    }
                  />
                </label>
                <span>
                  {t('Norma²', 'Norm²')} {format(m.original)} → {format(m.total)}
                </span>
              </div>
              <div className="tableBox">
                <table>
                  <thead>
                    <tr>
                      {t(
                        ['Riga', 'Colonna', 'Originale', 'Calcolo', 'BF16'],
                        ['Row', 'Column', 'Original', 'Computed', 'BF16'],
                      ).map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: Math.min(8, 2048 - first) }, (_, i) =>
                      m.before.map((v, j) => (
                        <tr key={i + '-' + j}>
                          <td>{i + first}</td>
                          <td>{j ? p.b : p.a}</td>
                          <td>{format(v[i + first], 8)}</td>
                          <td>{format(m.after[j][i + first], 8)}</td>
                          <td>{format(m.rounded[j][i + first], 8)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
              <div className="row">
                <button disabled={first === 0} onClick={() => setQuery(String(Math.max(0, first - 8)))}>
                  ← {t('Precedenti', 'Previous')}
                </button>
                <button disabled={first + 8 >= 2048} onClick={() => setQuery(String(first + 8))}>
                  {t('Successive', 'Next')} →
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="metrics">
          <div>
            <small>
              {p.mode === 'test'
                ? t('Probabilità di 0', 'Probability of 0')
                : t('Probabilità di successo', 'Success probability')}
            </small>
            <strong>{pct(m.probability)}</strong>
          </div>
          <div>
            <small>
              {p.mode === 'test'
                ? t('Prodotto scalare normalizzato', 'Normalized dot product')
                : t('Indici marcati', 'Marked indices')}
            </small>
            <strong>{m.hits ? m.hits.join(', ') || t('Nessuno', 'None') : format(m.overlap)}</strong>
          </div>
        </div>
      )}
    </section>
  )
}

export function Guide({ p, m, english = true }) {
  const t = textFor(english)
  const { mode, pair, a, b } = p
  const i = pair * 2
  return (
    <div className="guide">
      {mode === 'waves' && (
        <>
          <p>
            {t(
              'Due righe consecutive di ogni colonna diventano un’ampiezza complessa. La riga pari è la parte reale, la dispari quella immaginaria. L’accoppiamento è un’ipotesi di lavoro.',
              'Two consecutive rows in each column form one complex amplitude. The even row is the real part and the odd row is the imaginary part. This pairing is a working hypothesis.',
            )}
          </p>
          <pre>
            A′ = cos θ A + exp(iφ) sin θ B<br />
            B′ = cos θ B − exp(−iφ) sin θ A
          </pre>
          <h3>
            {t('Righe', 'Rows')} {i} {t('e', 'and')} {i + 1} · {t('uscita', 'output')} A′
          </h3>
          <pre>
            A = ({format(m.before[0][i])}, {format(m.before[0][i + 1])})<br />B = ({format(m.before[1][i])},{' '}
            {format(m.before[1][i + 1])})<br />
            A′ = ({format(m.after[0][i])}, {format(m.after[0][i + 1])})<br />
            BF16 → ({format(m.rounded[0][i])}, {format(m.rounded[0][i + 1])})
          </pre>
          <p>
            {t(
              'Ogni uscita restituisce due numeri reali. Con θ = 0 i pesi restano identici. A 45° i due ingressi hanno pari intensità. Cambiare φ di 180° inverte il contributo di B ad A′.',
              'Each output gives two real numbers. At θ = 0 the weights stay unchanged. At 45° both inputs have equal intensity. Shifting φ by 180° reverses the contribution of B to A′.',
            )}
          </p>
          <h3>{t('Quale fase scegliere?', 'Which phase should I choose?')}</h3>
          <p>
            {t(
              'La proiezione su u mostra il prodotto scalare della colonna A originale e poi modificata in BF16 con una direzione lessicale. Se vogliamo aumentare solo questo numero, chiamiamo JB la colonna con ogni coppia (x, y) ruotata in (−y, x).',
              'The projection onto u is the dot product of column A with a lexical direction, shown before and after the BF16 edit. To maximize this value, let JB denote column B with every pair (x, y) rotated to (−y, x).',
            )}
          </p>
          <pre>
            uᵀA′ = cos θ uᵀA + sin θ (b cos φ + d sin φ)
            <br />b = uᵀB, d = uᵀJB
            <br />
            {t('φ ottima', 'Optimal φ')} = atan2(d, b) mod 360°
          </pre>
          <p>
            {t(
              'Per θ tra 0° e 90° questa fase massimizza la proiezione prima dell’arrotondamento. Con le colonne 233 e 466 si ottiene 346,97°. L’effetto reale dipende da quanto le due colonne sono attivate insieme nel modello.',
              'For θ between 0° and 90°, this phase maximizes the projection before rounding. Columns 233 and 466 give 346.97°. The actual effect depends on how strongly the two columns activate together.',
            )}
          </p>
          <h3>{t('Prevedere l’effetto locale', 'Predicting the local effect')}</h3>
          <p>
            {t(
              'Se h è l’ingresso della matrice, solo due valori di h contano per prevedere quanto cambia l’uscita lungo u. Con i pesi BF16 correnti, a parità di ingresso e in aritmetica esatta, otteniamo',
              'If h is the matrix input, only two entries in h determine the change in output along u. With the current BF16 weights, the same input and exact arithmetic, the predicted change is',
            )}
          </p>
          <pre>
            uᵀΔy ≈ {format(m.deltaU[0])} h[{a}]<br /> {m.deltaU[1] < 0 ? '−' : '+'}{' '}
            {format(Math.abs(m.deltaU[1]))} h[{b}]
          </pre>
          <p>
            {t(
              `Con ingressi ipotetici +1 e −1 la variazione è ${format(m.deltaU[0] - m.deltaU[1])}. Per trovare una direzione utile occorre confrontare questo segnale con il comportamento del modello su esempi reali.`,
              `With hypothetical inputs +1 and −1, the change is ${format(m.deltaU[0] - m.deltaU[1])}. To find a useful direction, compare this signal with model behavior on real examples.`,
            )}
          </p>
          <h3>{t('Leggere le onde', 'Reading the waves')}</h3>
          <p>
            {t(
              'Il piano mostra i due contributi ad A′ e la loro somma. L’asse x scorre da 0° a 720°, z varia il mix da 0° a 90° e y mostra la parte reale dopo una rotazione di osservazione, divisa per la norma congiunta della coppia. Le linee luminose indicano θ. Il cursore in basso sposta i tre punti senza cambiare i pesi.',
              'The plane shows the two contributions to A′ and their sum. The x-axis runs from 0° to 720°. Depth z varies the mixing angle from 0° to 90°. The y-axis shows the real part after a viewing rotation, divided by the joint norm of the pair. Bright lines mark θ. The bottom slider moves the three points while keeping the weights fixed.',
            )}
          </p>
          <p>
            {t(
              'La trasformazione preserva la norma totale. Per invertirla basta cambiare θ in −θ. L’errore riportato è la distanza relativa dagli originali dopo aver arrotondato le uscite a BF16 e applicato l’inversa in doppia precisione.',
              'The transformation preserves the total norm. Replace θ with −θ to invert it. The error is the relative distance from the original weights after rounding the outputs to BF16 and applying the inverse in double precision.',
            )}
          </p>
        </>
      )}
      {mode === 'mirror' && (
        <>
          <p>
            {t(
              'Proiettiamo la colonna sul piano formato dalla direzione u e dalla componente di w ortogonale a u. Il vettore u è unitario. L’asse verticale segue u, quello orizzontale la componente invariata.',
              'We project the column onto the plane spanned by the unit vector u and the component of w orthogonal to u. The vertical axis follows u. The horizontal axis follows the unchanged component.',
            )}
          </p>
          <pre>w′ = w − 2u(uᵀw)</pre>
          <p>
            {t(
              'Due riflessioni ripristinano w in precisione esatta. L’errore misura l’effetto dell’arrotondamento BF16 prima della seconda riflessione.',
              'Two reflections restore w in exact arithmetic. The error measures the effect of BF16 rounding before the second reflection.',
            )}
          </p>
        </>
      )}
      {mode === 'grover' && (
        <>
          <p>
            {t(
              'Marchiamo le colonne con |uᵀw| almeno pari alla soglia. Con M colonne marcate, α = arcsin √(M/512). Ogni passo inverte il segno delle ampiezze marcate e riflette tutte le ampiezze rispetto alla media.',
              'We mark columns with |uᵀw| at or above the threshold. For M marked columns, α = arcsin √(M/512). Each step flips the signs of the marked amplitudes and reflects all amplitudes about their mean.',
            )}
          </p>
          <pre>Pₖ = sin²((2k + 1) α)</pre>
          <p>
            {t(
              'Le coordinate x e y sono coseno e seno dell’angolo, con scale grafiche diverse. La profondità indica il passo. La maschera richiede la scansione classica di tutte le colonne. Il grafico usa la soluzione analitica ideale.',
              'The x and y coordinates show the cosine and sine of the angle on different scales. Depth indicates the iteration. The mask requires a classical scan of every column. The plot uses the ideal analytical solution.',
            )}
          </p>
        </>
      )}
      {mode === 'test' && (
        <>
          <p>
            {t(
              'Prepariamo idealmente i due vettori normalizzati su due rami, sfasando B di φ. La ricombinazione produce la probabilità di leggere 0 sul qubit ausiliario.',
              'In the idealized setup, the two normalized vectors occupy two branches. We shift the phase of B by φ. Recombining the branches gives the probability of measuring 0 on the auxiliary qubit.',
            )}
          </p>
          <pre>P₀ = (1 + cos φ ⟨A,B⟩) / 2</pre>
          <p>
            {t(
              'La traccia centrale mostra P₀. Le altre due sono i casi limite di vettori uguali e opposti. Il centro verticale corrisponde al 50%.',
              'The middle trace shows P₀. The other traces show the limits for identical and opposite vectors. The vertical midpoint corresponds to 50%.',
            )}
          </p>
        </>
      )}
      <h3>{t('Origine e limiti', 'Source and limitations')}</h3>
      <p>
        {t(
          'Layer 39, esperto condiviso, matrice 2.048 × 512. Indici da zero. Per u normalizziamo la differenza tra le medie delle righe di lm_head per Wait, However, But, Maybe, Perhaps e per Therefore, Thus, So, Now, The, First, Next, Let.',
          'Layer 39, shared expert, 2,048 × 512 matrix. Indices start at zero. To define u, we average the lm_head rows separately for two word groups and normalize the difference between the means. The first group contains Wait, However, But, Maybe and Perhaps. The second contains Therefore, Thus, So, Now, The, First, Next and Let.',
        )}
      </p>
      <p>
        {t(
          'Calcolo classico sui pesi originali. L’effetto sulla qualità delle risposte e il vantaggio quantistico sono da verificare.',
          'The calculations use classical hardware and the original weights. Any effect on answer quality and any quantum advantage still need verification.',
        )}
      </p>
      <a href={source} target="_blank" rel="noreferrer">
        {t('Qwen4-35B-A3B · checkpoint BF16 ↗', 'Qwen4-35B-A3B · BF16 checkpoint ↗')}
      </a>
    </div>
  )
}
