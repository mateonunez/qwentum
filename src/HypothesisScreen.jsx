import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import ProposalExplorer from './ProposalExplorer.jsx'
import { historical, policy } from '../research/screen/evaluate.js'
import batch from '../research/screen/results.json'
import examples from '../research/screen/examples.json'
import './hypothesis-screen.css'

function reasons(t) {
  return {
    passed: t('Supera entrambi i confronti e la replica', 'Passed both comparisons and the repeat'),
    incomplete: t('Coppie mancanti', 'Missing pairs'),
    small: t('Meno di sei domande', 'Fewer than six questions'),
    lost: t('Persa una o più risposte corrette', 'Previously correct answers lost'),
    mixed: t(
      'Da riprovare · recuperi con più errori o risposte incomplete',
      'Repeat · recoveries with more errors or incomplete answers',
    ),
    early: t('Uscita anticipata errata', 'Wrong early exit'),
    sequence: t('Sequenza modificata', 'Sequence changed'),
    errors: t('Aumentano errori o risposte non valide/incomplete', 'More wrong, invalid or unfinished answers'),
    time: t('Obiettivo di tempo mancato', 'Time target missed'),
    tokens: t('Risparmio di token insufficiente', 'Insufficient token savings'),
    retained: t('Nessun risparmio sulle corrette conservate', 'No time saved on retained correct answers'),
    control: t('Il controllo semplice fa altrettanto o meglio', 'The simpler control matches or beats it'),
    single: t('Il vantaggio dipende da una domanda', 'One question drives the gain'),
    fixes: t('Meno di due errori corretti', 'Fewer than two wrong answers fixed'),
    fresh: t('Servono domande nuove', 'Needs unseen questions'),
    prefix: t('Solo prefissi verificati', 'Only prefixes verified'),
    runtime: t('Manca il supporto del motore', 'Runtime support missing'),
    payback: t('Costo iniziale non recuperato', 'Setup cost not recovered'),
    seal: t('Piano non congelato', 'Plan not locked'),
    rerun: t('Manca una replica distinta', 'Needs a distinct repeat'),
    unstable: t('La replica non conferma il risultato', 'Repeat did not confirm the result'),
    uncertain: t('Evidenza insufficiente dopo la correzione', 'Insufficient evidence after adjustment'),
    native: t('Servono tempi misurati', 'Needs native timing'),
    pacing: t('Ritmi diversi, tempi non confrontabili', 'Different pacing, times incomparable'),
    historical: t('Supera le soglie descrittive', 'Meets descriptive thresholds'),
  }
}
const labels = (t) => ({
  review: t('Da discutere', 'For review'),
  repeat: t('Da replicare', 'Repeat'),
  hold: t('In attesa', 'Pending'),
  drop: t('Scartate', 'Discarded'),
})
const number = (t, x, d = 1) => x.toLocaleString(t('it-IT', 'en-US'), { maximumFractionDigits: d })
const pct = (t, x) => (x == null ? '—' : (x > 0 ? '+' : '') + number(t, x) + '%')

function BreakEven({ t, draft }) {
  const [beta, setBeta] = useState(0.70782)
  const saving = (100 * (draft.saved - beta * draft.offers)) / draft.serial
  return (
    <details>
      <summary>
        {draft.saved} / {draft.serial} {t('passi evitati · simula il costo', 'steps avoided · simulate cost')}
      </summary>
      <p>
        {draft.offers} {t('proposte da verificare. Pareggio al', 'offers to verify. Break-even at')}{' '}
        {pct(t, 100 * draft.breakEven)}{' '}
        {t(
          'del costo di un passo. Per risparmiare il 10% serve al massimo il',
          'of a step. To save 10%, each offer must cost at most',
        )}{' '}
        {pct(t, 100 * draft.target)}.
      </p>
      <label>
        {t('Costo per proposta', 'Cost per offer')} · {pct(t, beta * 100)}
        <input
          type="range"
          min="0"
          max="1"
          step="0.00001"
          value={beta}
          onChange={(e) => setBeta(Number(e.target.value))}
        />
      </label>
      <output>
        {t('Risparmio simulato', 'Simulated savings')} {pct(t, saving)}
      </output>
      <button className="outline" onClick={() => setBeta(0.70782)}>
        {t('Ripristina', 'Reset')}
      </button>
    </details>
  )
}

function Result({ t, row: r, demo }) {
  const m = r.main
  const name = demo
    ? r.family === 'geometry'
      ? t('Stato più vicino', 'Nearest state')
      : t('Interferenza a fase π', 'Phase π interference')
    : r.id
  const goal = {
    speed: t('Ragionamento breve', 'Shorter reasoning'),
    exact: t('Sequenza identica', 'Exact sequence'),
    quality: t('Correttezza', 'Accuracy'),
  }[r.goal]
  return (
    <section className="panel hsCard">
      <div className="hsLine">
        <h3>{name}</h3>
        <span data-state={r.verdict}>
          {r.verdict === 'drop' ? t('Scartata', 'Discarded') : labels(t)[r.verdict]}
        </span>
      </div>
      <p>
        {goal} · {r.observed}/{r.expected} ·{' '}
        {r.cost === 'model' ? t('Stima', 'Estimate') : t('Misura', 'Measured')} ·{' '}
        {r.split === 'fresh' ? t('Nuove', 'Fresh') : t('Sviluppo', 'Development')}
      </p>
      <strong>
        {reasons(t)[r.reason]}
        {r.failedAgainst === 'control' ? ' · ' + r.control : ''}
      </strong>
      {m && (
        <>
          <div className="hsMetrics">
            <div>
              {t('Tempo risparmiato', 'Time saved')}
              <b>{pct(t, m.time)}</b>
            </div>
            <div>
              {t('Token di ragionamento risparmiati', 'Reasoning tokens saved')}
              <b>{pct(t, m.reasoning)}</b>
            </div>
            <div>
              {r.goal === 'exact' ? t('Sequenze diverse', 'Changed sequences') : t('Corrette', 'Correct')}
              <b>{r.goal === 'exact' ? m.changed + ' / ' + m.n : m.baselineCorrect + ' → ' + m.correct}</b>
            </div>
          </div>
          <p>
            {r.reference} · {m.baseReasoning} → {m.trialReasoning}{' '}
            {t('token di ragionamento', 'reasoning tokens')}
          </p>
          <p>
            {t('Rispetto a', 'Against')} {r.control} · {pct(t, r.versus.time)}{' '}
            {t('di tempo risparmiato', 'time saved')} · {t('perse', 'lost')} {r.versus.lost}
          </p>
          {m.draft && r.split === 'development' && <BreakEven t={t} draft={m.draft} />}
          {demo && !m.draft && (
            <p>
              {t('Errori nelle uscite anticipate', 'Early exit errors')} · {m.earlyErrors} / {m.early}.{' '}
              {t('Ogni controllo intermedio costa tempo.', 'Every intermediate check costs time.')}
            </p>
          )}
          {!demo && (
            <details>
              <summary>{t('Controlli e costi', 'Checks and costs')}</summary>
              <p>
                {t('Recuperate', 'Gained')} {m.gains} · {t('Perse', 'Lost')} {m.lost} ·{' '}
                {t('Risparmio token totali', 'Total token savings')} {pct(t, m.tokens)}
              </p>
              <p>
                {t('Tempo netto per', 'Net time saved per')} {policy.requests} · {number(t, r.netSeconds)} s ·{' '}
                {t('Pareggio in richieste', 'Requests to break even')} {r.payback ?? '—'}
              </p>
              <p>
                {t('p corretta', 'Adjusted p')} {r.adjusted.toPrecision(3)} · {t('Replica', 'Repeat')}{' '}
                {r.replication ? reasons(t)[r.replication.reason] : '—'}
              </p>
            </details>
          )}
        </>
      )}
    </section>
  )
}

function Archive({ t, panel, longPanel, stale }) {
  const [long, setLong] = useState(false)
  const [ref, setRef] = useState('H31')
  const [query, search] = useState('')
  const source = long ? longPanel : panel
  const rows = stale ? [] : historical(source, ref)
  const shown = rows.filter((r) => r.id.toLowerCase().includes(query.trim().toLowerCase()))
  const complete = rows.filter((r) => r.reason !== 'incomplete')
  const reasonsByKey = reasons(t)
  return (
    <section className="panel hsHistory">
      <div className="hsLine">
        <h2>{t('Controllo sullo storico GPQA', 'GPQA historical check')}</h2>
        <div className="hsTools">
          <select
            aria-label={t('Durata', 'Budget')}
            value={long ? 'long' : 'short'}
            onChange={(e) => setLong(e.target.value === 'long')}
          >
            <option value="short">{t('Breve', 'Short')}</option>
            <option value="long">{t('Esteso', 'Long')}</option>
          </select>
          <select
            aria-label={t('Riferimento', 'Reference')}
            value={ref}
            onChange={(e) => setRef(e.target.value)}
          >
            {['Original', 'H16.1', 'H31', 'H31.1'].map((id) => (
              <option key={id} value={id}>
                vs {id}
              </option>
            ))}
          </select>
          <input
            type="search"
            aria-label={t('Cerca variante', 'Search variant')}
            placeholder={t('Cerca variante', 'Search variant')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      <p>
        {t(
          'Solo obiettivo velocità. Questi confronti non entrano nel nuovo lotto. Valori positivi indicano risparmio.',
          'Speed goal only. These comparisons stay outside the new batch. Positive values mean savings.',
        )}
      </p>
      {stale || !rows.length ? (
        <p>{t('Riferimento non disponibile o dati da verificare.', 'Missing reference or unverified data.')}</p>
      ) : (
        <>
          <p>
            {complete.length}/{rows.length} {t('confronti completi', 'complete comparisons')} ·{' '}
            {complete.filter((r) => r.lost).length} {t('con perdite', 'with losses')} ·{' '}
            {complete.filter((r) => r.reason === 'historical').length} {t('sopra le soglie', 'meet thresholds')}
          </p>
          <div className="hsScroll" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {[
                    t('Variante', 'Variant'),
                    'N',
                    t('Tempo', 'Time'),
                    t('Token totali', 'All tokens'),
                    'Reasoning',
                    t('Recuperate / perse', 'Gained / lost'),
                    t('Δ errate / formato / limite', 'Δ wrong / invalid / limit'),
                    t('Esito', 'Outcome'),
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <th>{r.id}</th>
                    <td>{r.n}</td>
                    <td>{pct(t, r.reason === 'pacing' ? null : r.time)}</td>
                    <td>{pct(t, r.tokens)}</td>
                    <td>{pct(t, r.reasoning)}</td>
                    <td>{r.gains == null ? '—' : r.gains + ' / ' + r.lost}</td>
                    <td>
                      {r.gains == null
                        ? '—'
                        : [r.wrong, r.invalid, r.unfinished].map((x) => (x > 0 ? '+' + x : x)).join(' / ')}
                    </td>
                    <td>{reasonsByKey[r.reason]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p>{t('Nessuna variante trovata.', 'No variants found.')}</p>}
          </div>
        </>
      )}
    </section>
  )
}

export default function HypothesisScreen({ t, ...props }) {
  const [filter, setFilter] = useState('')
  const rows = batch.results
  const states = labels(t)
  return (
    <div className="lg hs">
      <div className="headline">
        <div>
          <h1>{t('Selezione delle ipotesi', 'Hypothesis screening')}</h1>
          <p>
            {t(
              'Quali idee vale la pena discutere in chat principale?',
              'Which ideas merit a main chat review?',
            )}
          </p>
        </div>
        <a className="outline" href={'#ultima/hypotheses' + t('/it', '/en')}>
          <ArrowLeft />
          {t('Ipotesi', 'Hypotheses')}
        </a>
      </div>
      <ProposalExplorer t={t} />
      <section className="panel hsBatch">
        <div className="hsLine">
          <h2>
            {t('Prove misurate', 'Measured trials')} · {rows.length} / {policy.maxTrials}
          </h2>
          <p>{t('Nessun invio automatico', 'No automatic handoff')}</p>
        </div>
        <div className="hsCounts">
          {Object.entries(states).map(([k, label]) => (
            <button
              key={k}
              disabled={!rows.length}
              aria-pressed={filter === k}
              onClick={() => setFilter(filter === k ? '' : k)}
            >
              <b data-state={k}>{rows.filter((r) => r.verdict === k).length}</b>
              {label}
            </button>
          ))}
        </div>
        {!rows.length && (
          <p>
            {t(
              'Nessuna prova del lotto ancora registrata. I due esempi sotto usano tracce già raccolte.',
              'No trials from this batch recorded yet. Both examples below use previously collected traces.',
            )}
          </p>
        )}
        <details>
          <summary>{t('Come decidiamo', 'How we decide')}</summary>
          <ul>
            <li>
              {t(
                'Stesse domande per candidato, riferimento e controllo senza il meccanismo. Una corretta persa basta per scartare la configurazione.',
                'Same questions for candidate, reference and control without the mechanism. One lost correct answer rejects the configuration.',
              )}
            </li>
            <li>
              {t('Velocità', 'Speed')} · ≥{policy.minTime}% {t('tempo risparmiato e', 'time saved and')} ≥
              {policy.minTokens}%{' '}
              {t(
                'token emessi risparmiati. Per sequenze identiche basta il tempo.',
                'fewer emitted tokens. Exact sequences only need the time gain.',
              )}
            </li>
            <li>
              {t('Correttezza', 'Accuracy')} · ≥{policy.minFixes}{' '}
              {t(
                'errori corretti con un costo di tempo extra massimo del',
                'wrong answers fixed with at most this much added time',
              )}{' '}
              {policy.qualityTimeAllowance}%.
            </li>
            <li>
              {t(
                'Per la discussione servono domande nuove, piano congelato, tempi reali, replica e un vantaggio robusto rispetto a entrambi i confronti. Correzione statistica su 100 prove.',
                'Review requires fresh questions, a locked plan, native timing, a repeat and a robust gain against both comparisons. Statistical adjustment covers 100 trials.',
              )}
            </li>
          </ul>
        </details>
      </section>
      {rows.length > 0 && (
        <div className="hsGrid">
          {rows
            .filter((r) => !filter || filter === r.verdict)
            .map((r) => (
              <Result key={r.id} t={t} row={r} />
            ))}
        </div>
      )}
      <div className="hsLine">
        <h2>{t('Due prove su Qwen4', 'Two Qwen4 probes')}</h2>
        <p>{t('6 tracce di sviluppo · tempi stimati', '6 development traces · modeled costs')}</p>
      </div>
      <div className="hsGrid">
        {examples.results.map((r) => (
          <Result key={r.id} t={t} row={r} demo />
        ))}
      </div>
      <Archive t={t} {...props} />
    </div>
  )
}
