import { H5History } from './Research'
import { PilotHistory } from './UnifiedBoard'
import H52 from './H52'
import Dimensions from './Dimensions.jsx'
import Spectral from './Spectral.jsx'
import Selective from './Selective.jsx'
import Confirmation from './Confirmation.jsx'
import Efficiency from './Efficiency.jsx'
import Trajectories from './Trajectories'
import High from './High'
import { useEffect, useState } from 'react'
import { Activity, ArrowLeft, ArrowRight, ChevronDown, Download, ChartColumn } from 'lucide-react'
import './benchmark.css'

import Margins from './Margins'
import GPQA from './GPQA'
import { Timing, Reference } from './Timing'

const categories = {
  Tutte: 'All',
  Matematica: 'Math',
  Logica: 'Logic',
  Italiano: 'Italian',
  Python: 'Python',
}
function format(english) {
  const number = (v, digits = 2) => v.toFixed(digits).replace('.', english ? '.' : ',')
  const signed = (v, digits = 3) => (v > 0 ? '+' : '') + number(v, digits)
  return { number, signed }
}
const prob = (arm) => Math.exp(-arm.nll) * 100
const change = (row) => prob(row.after) - prob(row.before)
const accuracy = (rows, key) => rows.filter((r) => r[key].correct).length
const loss = (rows, key) => rows.reduce((acc, r) => acc + r[key].nll, 0) / rows.length
const token = (arm) => arm.answer ?? '—'

function LetterLoss({ rows, english }) {
  const { number, signed } = format(english)
  const parts = ['before', 'after'].map((key) => {
    const formatLoss =
      rows.reduce((total, row) => total - Math.log(row[key].probabilities.reduce((a, b) => a + b, 0)), 0) /
      rows.length
    return [formatLoss, loss(rows, key) - formatLoss]
  })
  const labels = english
    ? ['Any letter A–D', 'Correct choice within A–D']
    : ['Una lettera A–D', 'Scelta corretta tra A–D']
  return (
    <details className="protocol letterLoss">
      <summary>
        {english ? 'Format or answer choice?' : 'Formato o scelta della risposta?'} <ChevronDown />
      </summary>
      <p>
        {english
          ? 'We split first-token loss into two terms. The first measures how likely the model is to start with any of the four letters. The second measures which letter it favors, assuming it starts with one. Lower is better for each. This cannot tell us what comes after a formatting token such as **.'
          : 'Separiamo la perdita al primo token in due parti. La prima misura quanto è probabile che il modello inizi con una delle quattro lettere. La seconda misura quale lettera preferisce, supponendo che inizi con una lettera. Per entrambe è meglio un valore basso. Il calcolo non dice cosa verrà dopo un simbolo come **.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>{english ? 'Loss' : 'Perdita'} · nats</th>
            <th>{english ? 'Before' : 'Prima'}</th>
            <th>347°</th>
            <th>Δ</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, i) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{number(parts[0][i], 4)}</td>
              <td>{number(parts[1][i], 4)}</td>
              <td>{signed(parts[1][i] - parts[0][i], 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

function Distribution({ rows, english }) {
  const { number, signed } = format(english)
  const max = Math.max(0.000001, ...rows.map((r) => Math.abs(change(r))))
  const [hover, setHover] = useState(null)
  const active = rows.find((r) => r.id === hover) || rows.find((r) => Math.abs(change(r)) === max) || rows[0]
  const up = rows.filter((r) => change(r) > 0).length
  const down = rows.filter((r) => change(r) < 0).length
  return (
    <section className="panel distribution">
      <div className="row">
        <h2>
          <Activity />
          {english
            ? 'Probability of the correct first letter'
            : 'Probabilità della lettera corretta al primo token'}
        </h2>
        <div className="counts">
          <span className="gain">
            ↑ {up} {english ? (up === 1 ? 'increase' : 'increases') : up === 1 ? 'aumento' : 'aumenti'}
          </span>
          <span className="decline">
            ↓ {down} {english ? (down === 1 ? 'decrease' : 'decreases') : down === 1 ? 'calo' : 'cali'}
          </span>
        </div>
      </div>
      <p>
        {english
          ? 'Change in percentage points per question. Select a bar to compare answers.'
          : 'Variazione in punti percentuali per domanda. Seleziona una barra per leggere il confronto.'}
      </p>
      <div className="plot">
        <div className="ticks">
          <span>{signed(max)}</span>
          <span>0</span>
          <span>{signed(-max)}</span>
        </div>
        <div className="columnsChart">
          {rows.map((r) => (
            <button
              type="button"
              key={r.id}
              aria-label={(english ? 'Question ' : 'Domanda ') + r.id + ', ' + signed(change(r), 5) + ' pp'}
              aria-pressed={active === r}
              onFocus={() => setHover(r.id)}
              onClick={() => setHover(r.id)}
              onMouseEnter={() => setHover(r.id)}
            >
              <span
                className={change(r) >= 0 ? 'gain' : 'decline'}
                style={{
                  height: (Math.abs(change(r)) / max) * 50 + '%',
                  [change(r) >= 0 ? 'bottom' : 'top']: '50%',
                }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="row readout">
        <span>
          #{active.id} · {active.question}
        </span>
        <output>
          {number(prob(active.before), 5)}% → {number(prob(active.after), 5)}%{' '}
          <b className={change(active) >= 0 ? 'gain' : 'decline'}>{signed(change(active), 5)} pp</b>
        </output>
      </div>
    </section>
  )
}

function Prompt({ row, english, enPrompts }) {
  const { number, signed } = format(english)
  const { id, before, after, expected, prompt } = row
  return (
    <details className="case" id={'item-' + id}>
      <summary className="caseRow">
        <span>
          <small>#{id}</small> {row.question}
        </span>
        <span>{expected}</span>
        {[before, after].map((arm, i) => (
          <span key={i} className={arm.correct ? 'gain' : 'decline'}>
            {token(arm)}
          </span>
        ))}
        <span className={change(row) >= 0 ? 'gain' : 'decline'}>{signed(change(row), 5)}</span>
        <ChevronDown />
      </summary>
      <div className="caseBody">
        <p lang={enPrompts ? 'en' : 'it'}>
          {english !== enPrompts && (
            <strong lang={english ? 'en' : 'it'}>
              {english ? 'Original Italian prompt' : 'Prompt originale in inglese'}
              <br />
            </strong>
          )}
          {prompt}
        </p>
        <div>
          <div className="generated">
            {[before, after].map((arm, i) => (
              <div key={i}>
                <small>{i ? '347°' : english ? 'Original' : 'Originale'}</small>
                <code>{arm.output || '—'}</code>
                {row.samples && (
                  <small>{row.samples[i].map((s) => number(s.totalMs, 0)).join(' / ')} ms</small>
                )}
              </div>
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>{english ? 'Letter' : 'Lettera'}</th>
                <th>{english ? 'Before' : 'Prima'}</th>
                <th>347°</th>
              </tr>
            </thead>
            <tbody>
              {Array.from('ABCD', (l, i) => (
                <tr className={l === expected ? 'gain' : ''} key={l}>
                  <td>
                    {l === expected ? '✓ ' : ''}
                    {l}
                  </td>
                  <td>{number(before.probabilities[i] * 100, 6)}%</td>
                  <td>{number(after.probabilities[i] * 100, 6)}%</td>
                </tr>
              ))}
              <tr>
                <td>**</td>
                <td>{number(before.boldProbability * 100, 6)}%</td>
                <td>{number(after.boldProbability * 100, 6)}%</td>
              </tr>
            </tbody>
          </table>
          <small>
            {english
              ? 'First-token probabilities across the full vocabulary. ** opens bold text. Other tokens are omitted.'
              : 'Probabilità del primo token sull’intero vocabolario. ** apre il grassetto. Gli altri token sono omessi.'}
          </small>
        </div>
      </div>
    </details>
  )
}

function Results({ reports, open, english }) {
  const [enPrompts, setEnPrompts] = useState(true)
  const report = reports[enPrompts ? 'en' : 'it']
  const { number, signed } = format(english)
  const [category, setCategory] = useState('Tutte')
  const all = report.rows.map((r, i) => ({
    ...r,
    id: i + 1,
    category: reports.it.rows[i].category,
    question: reports[english ? 'en' : 'it'].rows[i].prompt.split('\n')[0],
    samples:
      report.timing &&
      [
        [0, 3],
        [1, 2],
      ].map((indices) => indices.map((j) => report.timing[j].samples[i])),
  }))
  const rows = all.filter((r) => category === 'Tutte' || category === r.category)
  const count = rows.length
  const a = accuracy(rows, 'before'),
    b = accuracy(rows, 'after')
  const wins = rows.filter((r) => !r.before.correct && r.after.correct).length
  const losses = rows.filter((r) => r.before.correct && !r.after.correct).length
  const changed = rows.filter((r) => r.before.answer !== r.after.answer).length
  const difference = loss(rows, 'after') - loss(rows, 'before')
  return (
    <div className="benchmark" lang={english ? 'en' : 'it'}>
      <div className="headline">
        <div>
          <h1>Benchmark</h1>
          <div className="meta">Qwen4 Compact · BF16 → Q8_0 · Layer 39 · θ 45° · φ 347°</div>
        </div>
        <div className="actions">
          <a className="outline" download href={enPrompts ? '/benchmark-en.json' : '/benchmark.json'}>
            <Download />
            {english ? 'JSON data' : 'Dati JSON'}
          </a>
          <button className="primary" onClick={open}>
            {english ? 'Open at 347°' : 'Apri a 347°'} <ArrowRight />
          </button>
        </div>
      </div>
      <div className="benchFilters">
        <div className="cohort">
          <span>{english ? 'Prompt language' : 'Lingua dei prompt'}</span>
          <button aria-pressed={enPrompts} onClick={() => setEnPrompts(true)}>
            EN
          </button>
          <button aria-pressed={!enPrompts} onClick={() => setEnPrompts(false)}>
            IT
          </button>
        </div>
        <div className="categories">
          {['Tutte', ...new Set(all.map((r) => r.category))].map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
              {english ? categories[c] : c}
            </button>
          ))}
        </div>
      </div>
      <section className="panel verdict">
        <h2>
          <ChartColumn />
          {english
            ? a === b
              ? 'Accuracy unchanged'
              : b > a
                ? 'More correct answers'
                : 'Fewer correct answers'
            : a === b
              ? 'Accuratezza invariata'
              : b > a
                ? 'Più risposte corrette'
                : 'Meno risposte corrette'}{' '}
          {english ? 'across' : 'su'} {count} {english ? 'questions' : 'domande'}
        </h2>
        <div className="metrics">
          <div>
            <small>{english ? 'Original · correct' : 'Originale · corrette'}</small>
            <strong>
              {a}/{count} <span>({number((a / count) * 100, 1)}%)</span>
            </strong>
          </div>
          <div>
            <small>{english ? '347° edit · correct' : 'Modifica 347° · corrette'}</small>
            <strong>
              {b}/{count} <span>({number((b / count) * 100, 1)}%)</span>
            </strong>
          </div>
          <div>
            <small>{english ? 'Changed answers' : 'Risposte cambiate'}</small>
            <strong>
              {changed}{' '}
              <span>
                {english ? 'of' : 'su'} {count}
              </span>
            </strong>
          </div>
          <div>
            <small>{english ? 'Δ mean loss · nats' : 'Δ perdita media · nats'}</small>
            <strong>{signed(difference, 7)}</strong>
          </div>
        </div>
        <p>
          {english
            ? `${wins} ${wins === 1 ? 'correction' : 'corrections'} · ${losses} ${losses === 1 ? 'regression' : 'regressions'}. Mean first-token loss`
            : `${wins} ${wins === 1 ? 'errore corretto' : 'errori corretti'} · ${losses} ${losses === 1 ? 'regressione' : 'regressioni'}. Perdita media al primo token`}{' '}
          {number(loss(rows, 'before'), 7)} → {number(loss(rows, 'after'), 7)}.{' '}
          {english ? 'Lower is better.' : 'Un valore più basso è migliore.'}
        </p>
        <LetterLoss rows={rows} english={english} />
      </section>
      {changed > 0 && (
        <section className="panel changes">
          <h2>{english ? 'Where the answer changed' : 'Dove cambia la risposta'}</h2>
          {rows
            .filter((r) => r.before.answer !== r.after.answer)
            .map((r) => (
              <div key={r.id} className="changeRow">
                <div>
                  <p>
                    #{r.id} · {r.question}
                  </p>
                  <small>
                    {english ? 'First token' : 'Primo token'} <code>{r.before.token}</code> →{' '}
                    <code>{r.after.token}</code> · {english ? 'Answer key' : 'Risposta attesa'}{' '}
                    <code>{r.expected}</code>
                  </small>
                </div>
                <div className="actions">
                  {[r.before, r.after].map((arm, i) => (
                    <div key={i}>
                      <small>{i ? '347°' : english ? 'Original' : 'Originale'}</small>
                      <strong className={arm.correct ? 'gain' : 'decline'}>{token(arm)}</strong>
                    </div>
                  ))}
                  <button
                    className="link"
                    onClick={() => {
                      const item = document.getElementById('item-' + r.id)
                      item.open = true
                      item.scrollIntoView({ block: 'center' })
                      item.querySelector('summary').focus({ preventScroll: true })
                    }}
                  >
                    {english ? 'Details' : 'Dettagli'} <ArrowRight />
                  </button>
                </div>
                {r.before.token === '**' && 'ABCD'.includes(r.after.token) && (
                  <p className="transition">
                    {english
                      ? 'At the first step, the model chose between starting bold text and writing the letter directly.'
                      : 'Al primo passo il modello ha scelto tra aprire il grassetto e scrivere subito la lettera.'}{' '}
                    <code>**</code> {number(100 * r.before.boldProbability)}% →{' '}
                    {number(100 * r.after.boldProbability)}% · <code>{r.after.token}</code>{' '}
                    {number(100 * r.before.probabilities['ABCD'.indexOf(r.after.token)])}% →{' '}
                    {number(100 * r.after.probabilities['ABCD'.indexOf(r.after.token)])}%.
                  </p>
                )}
              </div>
            ))}
        </section>
      )}
      {report.timing ? (
        <Timing report={report} rows={rows} english={english} number={number} />
      ) : (
        <p className="noTime">
          {english
            ? 'Response times were only recorded for the English run.'
            : 'I tempi sono stati registrati solo nella prova con prompt in inglese.'}
        </p>
      )}
      <Reference english={english} number={number} />
      <Distribution english={english} rows={rows} />
      <details className="panel protocol">
        <summary>
          {english ? 'Method and controls' : 'Metodo e controlli'} <ChevronDown />
        </summary>
        {english ? (
          <>
            <p>
              Exploratory test on 48 independent {enPrompts ? 'English' : 'Italian'} multiple-choice prompts,
              with 12 correct answers per letter. Twelve items test Italian, even with English instructions.
              Expand each row to see the actual input. We generate up to eight tokens greedily, with extended
              reasoning off. An initial one-token check exposed Markdown bold markers. We therefore score the
              first A–D letter at the start after whitespace and asterisks. Missing answers count as errors.
              The chart and loss use only the very first token. Loss is the mean negative log probability of
              the expected letter across the full vocabulary, including formatting tokens.
            </p>
            <p>
              Strata Metal runs the same ordered prompts in {enPrompts ? 'four' : 'three'} separate processes.
              The original matrix runs first and last, with the 347° edit {enPrompts ? 'twice' : 'once'} in
              between. Both arms use quantized Qwen4-35B-A3B Compact with a BF16 down projection served as
              Q8_0 by the engine. Only columns 233 and 466 differ, changing {report.changed} values. We
              calculate the probabilities from the full output logits in double precision.
            </p>
            <p>
              Maximum absolute logit difference for two identical original matrices was{' '}
              {report.controlMaxLogitChange}. We record only the first eight tokens, so explanations may be
              cut short. It cannot establish a general gain or measure long answers or the full BF16
              checkpoint.
            </p>
          </>
        ) : (
          <>
            <p>
              Test esplorativo su 48 domande a scelta multipla in {enPrompts ? 'inglese' : 'italiano'}, con 12
              risposte attese per lettera. Dodici quesiti riguardano la lingua italiana anche quando le
              istruzioni sono in inglese. Apri la riga per leggere il testo inviato. Ogni prompt è
              indipendente. Generiamo fino a otto token scegliendo sempre il più probabile, con ragionamento
              esteso disattivato. La prova a un token ha mostrato che alcune risposte iniziano con asterischi
              di formattazione. Valutiamo quindi la lettera A–D iniziale dopo eventuali spazi e asterischi.
              Una risposta mancante conta come errore. Grafico e perdita riguardano il solo primo token. La
              perdita è la media di −ln P(lettera attesa) sull’intero vocabolario, inclusi i token di
              formattazione.
            </p>
            <p>
              Strata Metal esegue le stesse domande nello stesso ordine in {enPrompts ? 'quattro' : 'tre'}{' '}
              processi separati. La matrice originale apre e chiude la prova, con{' '}
              {enPrompts ? 'due esecuzioni' : 'una esecuzione'} a 347° nel mezzo. In entrambi i rami usiamo
              Qwen4-35B-A3B Compact quantizzato con la stessa matrice down_proj BF16, eseguita in Q8_0 dal
              motore. Solo le colonne 233 e 466 cambiano, per {report.changed} valori. Calcoliamo le
              probabilità in doppia precisione dai logit dell’intero vocabolario.
            </p>
            <p>
              Controllo originale contro originale, differenza massima tra i logit pari a{' '}
              {report.controlMaxLogitChange}. Le spiegazioni possono essere troncate dopo otto token. Il
              risultato non stabilisce un guadagno generale, né misura risposte lunghe o il checkpoint
              interamente BF16.
            </p>
          </>
        )}
        <pre>{report.template.replace('{}', '[prompt]')}</pre>
      </details>
      <section className="panel paired">
        <h2>{english ? 'Paired answers' : 'Risposte a confronto'}</h2>
        <div className="caseRow caseHeader">
          <span>{english ? 'Question' : 'Domanda'}</span>
          <span>{english ? 'Key' : 'Attesa'}</span>
          <span>{english ? 'Before' : 'Prima'}</span>
          <span>347°</span>
          <span>Δ P · pp</span>
        </div>
        {rows.map((r) => (
          <Prompt english={english} enPrompts={enPrompts} key={r.id} row={r} />
        ))}
      </section>
    </div>
  )
}

const reports = {
  pilot: PilotHistory,
  'h5-history': H5History,
  h52: H52,
  dimensions: Dimensions,
  spectral: Spectral,
  selective: Selective,
  confirmation: Confirmation,
  trajectories: Trajectories,
  efficiency: Efficiency,
  high: High,
  margins: Margins,
  gpqa: GPQA,
  local: LocalReport,
}

export default function ArchivedReport({ open, english, suite }) {
  const Report = reports[suite]
  return (
    <>
      <div className="researchNav" role="navigation" aria-label={english ? 'Archive' : 'Archivio'}>
        <a href={english ? '#archivio/en' : '#archivio/it'}>
          <ArrowLeft /> {english ? 'Archive' : 'Archivio'}
        </a>
      </div>
      <Report key={suite} english={english} open={suite === 'local' ? () => open(347) : open} />
    </>
  )
}

function LocalReport({ open, english }) {
  const [report, setReport] = useState()
  useEffect(() => {
    let active = true
    Promise.all(
      ['/benchmark.json', '/benchmark-en.json'].map(async (url) => {
        const response = await fetch(url, { cache: 'no-store' })
        if (!response.ok) throw Error()
        const data = await response.json()
        if (data.rows?.length !== 48 || data.maxNewTokens !== 8) throw Error()
        return data
      }),
    )
      .then(([it, en]) => {
        if (
          en.promptLanguage !== 'en' ||
          en.timing?.length !== 4 ||
          en.rows.some((r, i) => it.rows[i].expected !== r.expected)
        )
          throw Error()
        if (active) setReport({ it, en })
      })
      .catch(() => {
        if (active) setReport(null)
      })
    return () => {
      active = false
    }
  }, [])
  if (!report)
    return (
      <p>
        {english
          ? report === null
            ? 'Results unavailable.'
            : 'Loading results…'
          : report === null
            ? 'Risultati non disponibili. Ricarica dopo il completamento della prova.'
            : 'Caricamento risultati…'}
      </p>
    )
  return <Results english={english} reports={report} open={open} />
}
