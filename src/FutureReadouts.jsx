import { useState } from 'react'

// Archived R108 run 1. Short uses a score-only proxy. Keep the denominators separate.
const panels = [
  {
    n: 6,
    reference: 4,
    tokens: 5311,
    results: [
      [6, 6, 0, 5183],
      [6, 6, 0, 4927],
      [5, 5, 1, 4241],
    ],
  },
  {
    n: 10,
    reference: 7,
    tokens: 2575,
    results: [
      [7, 5, 4, 1444],
      [5, 4, 4, 1247],
      [4, 3, 5, 1045],
    ],
  },
]

export default function FutureReadouts({ t, fmt }) {
  const [cut, setCut] = useState(1)
  return (
    <div className="raCost">
      <strong>{t('Soglia di uscita · prova 1', 'Exit threshold · run 1')}</strong>
      <div className="lgVariants">
        {[70, 80, 90].map((value, i) => (
          <button key={value} aria-pressed={i === cut} onClick={() => setCut(i)}>
            {value}%
          </button>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('Prova', 'Test')}</th>
            <th>{t('Errori / uscite', 'Wrong / exits')}</th>
            <th>{t('Corrette prima → dopo', 'Correct before → after')}</th>
            <th>{t('Token evitati', 'Tokens skipped')}</th>
          </tr>
        </thead>
        <tbody>
          {panels.map(({ n, reference, tokens, results }, i) => {
            const [exits, wrong, hits, saved] = results[cut]
            return (
              <tr key={n}>
                <th scope="row">
                  {i ? t('Breve¹', 'Short¹') : 'Q8'} · {n}
                </th>
                <td>
                  {wrong}/{exits}
                </td>
                <td>
                  {reference} → {hits}
                </td>
                <td>
                  {fmt(saved, 0)}/{fmt(tokens, 0)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p>
        {t(
          'Q8 confronta le scelte A–D su sei domande. ¹Breve usa solo i punteggi iniziali di dieci domande e H16.3 come riferimento. Manca la lettura di E54.',
          'Q8 compares forced A–D decisions on six questions. ¹Short uses only initial scores from ten questions with H16.3 as reference. E54 has no readout.',
        )}
      </p>
      <p>
        {t(
          'La soglia principale è 80%. Il conteggio esclude il costo delle letture. Un token evitato non garantisce tempo risparmiato.',
          'The primary threshold is 80%. Counts exclude probe costs. Skipping tokens does not guarantee a latency reduction.',
        )}
      </p>
    </div>
  )
}
