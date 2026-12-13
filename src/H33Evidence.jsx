import H33Panel from './H33Panel.jsx'
import { useState } from 'react'
import screen from '../benchmark/h33-screen.json'
import './h33.css'

export default function H33Evidence({ name, t, fmt, short, long }) {
  const [omit, setOmit] = useState(false)
  const [step, setStep] = useState(3)
  const counts = omit ? screen.without85 : screen.coverage
  const n = omit ? screen.n - 5 : screen.n
  const [token, correct, rival] = screen.main85[step]
  const labels = [
    t('Prima finale', 'Final top 1'),
    t('Due finali', 'Final top 2'),
    t('Finale + memoria', 'Final + memory'),
  ]
  return (
    <>
      <div className="lgSource">{t('GPQA · Breve', 'GPQA · Short')}</div>
      <H33Panel panel={short} t={t} fmt={fmt} open />
      <div className="lgSource">{t('GPQA · Esteso', 'GPQA · Long')}</div>
      <H33Panel panel={long} t={t} fmt={fmt} />
      {name === 'H33' && (
        <div className="lgViz h33">
          <div className="lgRow">
            <strong>{t('Risposta corretta fra le candidate', 'Correct answer among candidates')}</strong>
            <label>
              <input type="checkbox" checked={omit} onChange={(e) => setOmit(e.target.checked)} />{' '}
              {t('Escludi', 'Omit')} Main 85
            </label>
          </div>
          <div aria-live="polite">
            {counts.map((c, i) => (
              <div className="h33Bar" key={i}>
                <span>{labels[i]}</span>
                <i>
                  <b style={{ width: (c / n) * 100 + '%' }} />
                </i>
                <strong>
                  {c}/{n}
                </strong>
              </div>
            ))}
          </div>
          <p>
            {t(
              'Tutti e quattro i recuperi vengono da Main 85. La copertura indica quante volte la risposta giusta resta disponibile fra le opzioni selezionate.',
              'All four recoveries come from Main 85. Coverage measures how often the correct answer remains available among the selected options.',
            )}
          </p>
          <hr />
          <div className="lgRow">
            <strong>Main 85 · {t('Originale', 'Original')}</strong>
            <b>
              {token} token{t('', 's')}
            </b>
          </div>
          <div className="h33Bar">
            <span>{t('Corretta', 'Correct')}</span>
            <i>
              <b style={{ width: correct + '%' }} />
            </i>
            <strong>{fmt(correct, correct < 1 ? 3 : 2)}%</strong>
          </div>
          <div className="h33Bar">
            <span>{t('Miglior rivale', 'Best rival')}</span>
            <i>
              <b style={{ width: rival + '%' }} />
            </i>
            <strong>{fmt(rival, 2)}%</strong>
          </div>
          <div className="lgVariants">
            {screen.main85.map(([x], i) => (
              <button key={x} aria-pressed={i === step} onClick={() => setStep(i)}>
                {x}
              </button>
            ))}
          </div>
          <p>
            {t(
              'Probabilità fra A–D dopo una chiusura forzata. I 147 controlli intermedi sono costati',
              'A–D probabilities after a forced stop. The 147 intermediate checks took',
            )}{' '}
            {fmt(screen.probeSeconds, 1)} s (+{fmt((screen.probeSeconds / screen.generationSeconds) * 100, 1)}
            %).
          </p>
        </div>
      )}
      {name === 'H33.1' && <code>{'d₊ = z₂ − z₁ (A,B)    d₋ = z₁ − z₂ (B,A)    B ⇔ min(d₊, d₋) > 0'}</code>}
      {name === 'H33.2' && <code>W± = W ± εuvᵀ · h′ = (h⁺ + h⁻)/2 + λ(h⁺ − h⁻)/2</code>}
      <div className="lgSource">
        {t(
          'H33.2 e H33.5 in ricerca · Le altre tre strategie e due controlli sono in GPQA.',
          'H33.2 and H33.5 remain in research. GPQA includes three policies and two controls.',
        )}
      </div>
      <p>
        {t(
          'Obiettivo su Breve: almeno 8/11, mantenendo tutte le 7 corrette di H16.3. Stesso budget per verifica delle due finali, memoria e ragionamento aggiuntivo. Conferma su nuove domande.',
          'Target on Short: at least 8/11 while keeping all 7 correct H16.3 answers. Match budgets for final-pair verification, memory and extra reasoning. Confirm on fresh questions.',
        )}
      </p>
    </>
  )
}
