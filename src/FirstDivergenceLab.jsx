import { useState } from 'react'
import report from '../research/screen/first-divergence-v1.json'
import { candidates, compareDivergence } from '../research/screen/firstDivergence.js'
import { example } from '../research/screen/nucleusWindow.js'
import './first-divergence.css'

function Fork({ n, counts, arm, t }) {
  const { close, keep } = counts
  const kept = n - close
  return <>
    <div className="fdFork">
      <div className="fdRoot"><b>{n}</b>{t('Prefissi condivisi', 'Shared prefixes')}</div>
      <svg viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 C54 60 41 30 100 30" stroke="var(--lime)" strokeWidth={4 + 30 * close / n} />
        <path d="M0 60 C54 60 41 90 100 90" stroke="var(--violet)" strokeWidth={4 + 30 * kept / n} />
      </svg>
      <div className="fdRoute"><b>{close}</b><span>{arm}<small>{t('Chiude per prima', 'Closes first')}</small></span></div>
      <div className="fdRoute"><b>{kept}</b><span>{t('Originale', 'Original')}
        <small>{counts.continue} {t('deviazioni evitate', 'ordinary splits')}
          {keep > 0 && ` · ${keep} ${t('identiche', 'identical')}`}</small></span></div>
    </div>
    <p>{t('Alla prima differenza mantieni la variante solo se conclude il ragionamento. Poi segui quel percorso fino alla fine.',
      'At the first difference, take the edit only if it ends reasoning. Follow the selected path to the end.')}</p>
  </>
}

function Timing({ controls, t, fmt, reset }) {
  if (!controls) return <button className="fwLink" onClick={reset}>
    {t('Vedi il controllo temporale su H16.3 e i due pannelli', 'See the H16.3 timing control across both panels')} ↗
  </button>
  const { timing, panel } = controls
  return <>
    <h2>{t('Quanto conta il momento della scelta?', 'How much does timing matter?')}</h2>
    <p>{t('Quota di selezioni alternative che ottengono almeno cinque corrette in più senza perdite, entro lo stesso budget di token emessi.',
      'Share of alternative selections gaining at least five correct answers without losses, within the same emitted token budget.')}</p>
    {[[panel, t('Stesso pannello', 'Match panel')], [timing, t('Anche stessa fascia temporale', 'Also match time band')]].map(([c, label]) => {
      const rate = 100 * c.matched / c.affordable
      return <div key={label} className="fdRate">
        <div className="fwLine"><span>{label}</span><b>{fmt(rate, 2)}%</b></div>
        <div><i style={{width: rate + '%'}} /></div>
        <small>{fmt(c.matched, 0)} / {fmt(c.affordable, 0)}</small>
      </div>
    })}
    <p>{t('Tutte le', 'All')} <strong>{fmt(timing.total, 0)}</strong> {t(
      'selezioni abbinate per tempo evitano le perdite, anche prima del vincolo sui token. Questi dati lasciano aperta la causa del vantaggio.',
      'time-matched assignments avoid losses even before the token constraint. The cause of the advantage remains open.')}</p>
    <details>
      <summary>{t('Come leggere le percentuali', 'How to read these percentages')}</summary>
      <p>{t('Manteniamo il numero di scelte della variante per pannello, poi anche per intervallo del primo token diverso. Soglie in token',
        'We hold the number of edited paths fixed per panel, then also within each first-split interval. Token boundaries')} {controls.boundaries.join(' · ')}.</p>
      <p>{t('Confronto retrospettivo su domande già viste. Le percentuali descrivono queste selezioni e non prevedono la probabilità di successo su nuove domande.',
        'Retrospective comparison on seen questions. These percentages describe the selections and cannot predict success on new questions.')}</p>
    </details>
  </>
}

function NucleusDemo({ t, fmt }) {
  const [mass, setMass] = useState(2)
  const before = example(0.01)
  const after = example(mass)
  const pct = (p) => fmt(100 * p, 2) + '%'
  return <details className="fdDemo">
    <summary>{t('Come cambia il token se CLOSE ha probabilità zero?', 'How can the token change at zero CLOSE probability?')}</summary>
    <p>{t('Esempio sintetico · top-k 20, top-p 0,95. La linea segna la stessa estrazione al 61%. Muovi solo il peso di CLOSE prima del filtro.',
      'Synthetic example · top-k 20, top-p 0.95. The line marks the same draw at 61%. Move only the weight of CLOSE before filtering.')}</p>
    <label>
      <span>{t('Peso di CLOSE', 'CLOSE weight')} <b>{fmt(mass, 2)}</b></span>
      <input type="range" min="0.01" max="4" step="0.01" value={mass}
        style={{'--progress': (mass - 0.01) * 100 / 3.99 + '%'}}
        onChange={(e) => setMass(e.target.valueAsNumber)} />
    </label>
    <div aria-live="polite">
      {[before, after].map((row, i) => <div key={i} className="fdDraw">
        <div>{i ? t('Modifica', 'Edit') : t('Base', 'Base')} · P(T1) {pct(row.bars[0].probability)} <b>→ {row.selected}</b></div>
        <div className="fdScale" aria-hidden="true">
          {row.bars.map(({ label, probability }) =>
            <i key={label} data-token={label} style={{width: 100 * probability + '%'}}>{probability > 0.17 && label}</i>)}
          <span style={{left: 100 * row.draw + '%'}} />
        </div>
      </div>)}
      <small>{t('Token ordinari', 'Ordinary tokens')} {before.ordinary} → {after.ordinary} · P(CLOSE) {pct(after.closeProbability)}</small>
      <p>{after.extra ? t('Entra T4. Il confine di T1 scende sotto il 61% e la stessa estrazione sceglie T2. CLOSE resta escluso.',
        'T4 enters. The T1 boundary falls below 61% and the same draw selects T2. CLOSE stays out.') :
        after.closeProbability ? t('Ora il filtro ammette anche CLOSE. Riduci il peso a 2 per vedere cosa accade appena prima.',
          'The filter now admits CLOSE. Lower the weight to 2 to see what happens just before that.') :
          t('Restano tre token. Porta il peso a 2 per far entrare T4.', 'Three tokens remain. Raise the weight to 2 to admit T4.')}</p>
    </div>
  </details>
}

export default function FirstDivergenceLab({ t, fmt }) {
  const [arm, setArm] = useState(candidates[0])
  const [panel, setPanel] = useState('all')
  const view = compareDivergence(report, arm, panel)
  if (!view) return <p role="alert">{t('Archivio incompleto. Replay non disponibile.', 'Incomplete archive. Replay unavailable.')}</p>
  const { n, original, edited, replay, counts, controls } = view
  const rows = [
    ['correct', t('Corrette', 'Correct')], ['wrong', t('Errate', 'Wrong')],
    ['invalid', t('Formato invalido', 'Invalid')], ['unfinished', t('Incompiute', 'Unfinished')],
    ['emitted', t('Token emessi', 'Emitted tokens')], ['reasoning', t('Ragionamento', 'Reasoning tokens')],
  ]
  const base = t('Originale', 'Original')
  return <>
    <section className="fwPanel fdPanel">
      <div className="fwLine">
        <label>{t('Variante', 'Edit')}
          <select value={arm} onChange={(e) => setArm(e.target.value)}>
            {candidates.map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
        <div className="fwPills" role="group" aria-label="GPQA">
          {[['all', t('Tutte', 'All')], ['gpqa-short', t('Breve', 'Short')], ['gpqa-long', t('Estesa', 'Long')]].map(([id, label]) =>
            <button key={id} aria-pressed={id === panel} onClick={() => setPanel(id)}>{label}</button>)}
        </div>
      </div>
      <Fork n={n} counts={counts} arm={arm} t={t} />
      <div className="fdSummary" aria-live="polite">
        <div><b>{replay.correct}/{n}</b>{t('Corrette nel replay', 'Correct in replay')}</div>
        <div><b>{replay.lost}</b>{t('Perse rispetto a Originale', 'Lost vs Original')}</div>
        <div><b>{fmt(100 * (replay.emitted / original.emitted - 1), 1)}%</b>{t('Δ token emessi', 'Emitted token Δ')}</div>
      </div>
      <table className="fdTable">
        <caption>{t('Le prime due colonne di risultati sono misurate. L’ultima riusa risposte registrate.',
          'The first two results are measured. The last reuses recorded answers.')}</caption>
        <thead><tr><th>GPQA</th><th>{base}</th><th>{arm}</th><th>Replay</th></tr></thead>
        <tbody>{rows.map(([field, label]) => <tr key={field}>
          <th scope="row">{label}</th>
          {[original, edited, replay].map((r, i) => <td key={i}>{fmt(r[field], 0)}</td>)}
        </tr>)}</tbody>
      </table>
      <p>{t('Rispetto a Originale', 'Against Original')} · {t('errate corrette', 'wrong corrected')} <b>{replay.corrections}</b>
        {' · '}{t('recuperate da formato o limite', 'recovered from invalid or unfinished')} <b>{replay.recovered}</b>
        {' · '}{t('nuove errate', 'new wrong answers')} <b>{replay.newWrong}</b>
        {replay.unfinishedToWrong > 0 && <> ({t('da incompiute', 'previously unfinished')} {replay.unfinishedToWrong})</>}</p>
    </section>
    <aside className="fwPanel fdPanel">
      <div className="fdBadge">{arm === candidates[0] ? t('P119.v1 · In attesa', 'P119.v1 · On hold') :
        t('Confronto esplorativo', 'Exploratory comparison')}</div>
      <Timing controls={controls} fmt={fmt} t={t} reset={() => {setArm(candidates[0]); setPanel('all')}} />
      <NucleusDemo t={t} fmt={fmt} />
      <p className="fdNote">{t('Regola formulata dopo aver visto i risultati. Il tempo di esecuzione e il costo delle due letture restano da misurare.',
        'Rule proposed after seeing the results. Wall time and the cost of the two readouts remain unmeasured.')}</p>
    </aside>
  </>
}
