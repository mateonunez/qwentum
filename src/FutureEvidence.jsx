import probe from '../research/screen/anticipation-result.json'
import blocks from '../research/screen/blocks-result.json'
import stops from '../research/screen/stop-result.json'
import transport from '../research/screen/transport-result.json'
import './future-evidence.css'

export default function FutureEvidence({ t, fmt }) {
  const { total: r } = transport
  const { total: p } = probe
  const { state, suffix, tieBreak } = blocks.policies
  const example = stops.perTrace[1]
  const entries = [
    [t('Stato interno', 'Hidden state'), r.state],
    [t('Ultimi token uguali', 'Longest matching suffix'), r.suffix],
    [t('Punto medio', 'Midpoint'), r.midpoint],
    ['P086', r.robust],
  ]
  return (
    <details className="hsEvidence">
      <summary>
        {t('Quanta informazione sul futuro abbiamo?', 'How much of the future can we see?')}
        {' · '}
        {r.state}/{r.decisions} {t('con due scelte', 'with two choices')}
      </summary>
      <div className="hsEvidenceGrid">
        <div>
          <h3>{t('Riconoscere la continuazione', 'Recognizing a continuation')}</h3>
          <p>
            {t(
              'Scegli due continuazioni fra tre o quattro già viste dopo lo stesso token. Quante volte includono quella giusta?',
              'Pick two of three or four continuations seen after the same token. How often do they include the right one?',
            )}
          </p>
          {entries.map(([label, hits]) => (
            <div className="hsEvidenceRow" key={label}>
              <span>{label}</span>
              <span className="hsEvidenceTrack" aria-hidden="true">
                <i style={{ width: (100 * hits) / r.decisions + '%' }} />
              </span>
              <b>
                {hits}/{r.decisions}
              </b>
            </div>
          ))}
          <p>
            {t(
              `In un test separato, un predittore allenato sulle altre domande sceglie un solo token. Ne indovina ${p.state.top1} su ${fmt(p.n, 0)} con lo stato interno e ${p.identity.top1} con il solo token corrente.`,
              `In a separate test, a predictor fitted on the other questions picks just one token. It gets ${p.state.top1} of ${fmt(p.n, 0)} right using the hidden state and ${p.identity.top1} using only the current token.`,
            )}
          </p>
        </div>
        <div>
          <h3>{t('Quando fermarsi', 'When to stop')}</h3>
          <p>
            {t(
              'Seconda traccia di sviluppo. Variamo solo il peso relativo dei due punteggi di fine ragionamento. Il numero indica il primo passo di chiusura.',
              'Second development trace. Only the mix of the two end-of-reasoning scores changes. Each number is the first stopping step.',
            )}
          </p>
          <div className="hsEvidenceStops">
            {['H16.3', '50 / 50', 'H37'].map((name, i) => (
              <span key={name}>
                {name}
                <b>{example.steps[i] ?? t('Aperta a 512', 'Open at 512')}</b>
              </span>
            ))}
          </div>
          <p>
            {t(
              `Il ${fmt(100 * example.survivors, 1)}% delle miscele resta aperto fino a 512. La media dei pesi di uscita può rinviare la chiusura oltre entrambi gli estremi.`,
              `${fmt(100 * example.survivors, 1)}% of mixtures stay open through step 512. Averaging the decoded output rows can delay stopping past both endpoints.`,
            )}
          </p>
        </div>
      </div>
      <p>
        <b>{t('Costo simulato', 'Modeled cost')}</b>
        {' · '}
        {t(
          `Blocchi fino a quattro token, un passo extra per verifica. Risparmio stimato con lo stato ${fmt(state.total.scenarioPercent)}%, con il testo ${fmt(suffix.total.scenarioPercent)}%, con lo stato usato per i pareggi ${fmt(tieBreak.total.scenarioPercent)}%. Tempi reali e qualità finale da verificare.`,
          `Up to four tokens per block, one extra step per check. Estimated savings are ${fmt(state.total.scenarioPercent)}% for state, ${fmt(suffix.total.scenarioPercent)}% for text and ${fmt(tieBreak.total.scenarioPercent)}% for state breaking text ties. Actual timing and final quality remain untested.`,
        )}
      </p>
    </details>
  )
}
