import { ChevronDown } from 'lucide-react'
import audit from '../benchmark/baseline-check.json'

export default function Baseline({ english }) {
  const t = (it, en) => (english ? en : it)
  return (
    <details className="protocol baselineInfo">
      <summary>
        {t('Come leggere', 'How to interpret')} {audit.correct}/198 ·{' '}
        {t('primo token, ragionamento disattivato', 'first token, reasoning off')} <ChevronDown />
      </summary>
      <p>
        {t(
          'Misuriamo quale lettera ha il punteggio più alto prima di generare una risposta. Qwen pubblica 86,9 su GPQA Diamond e usa il ragionamento elevato di default. Con Qwen4 Compact e questa lettura immediata non replichiamo il protocollo ufficiale.',
          'We select the highest-scoring letter before generating an answer. Qwen reports 86.9 on GPQA Diamond and defaults to high reasoning effort. This immediate choice on Qwen4 Compact does not reproduce the published evaluation.',
        )}
      </p>
      {[audit, audit.main].map((split, index) => (
        <table key={index}>
          <thead>
            <tr>
              <th>{index ? t('Main senza Diamond', 'Main excluding Diamond') : 'GPQA Diamond'}</th>
              {Array.from('ABCD', (k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[split.labels, split.choices].map((counts, i) => (
              <tr key={i}>
                <td>{i ? t('Scelte originali', 'Original picks') : t('Chiave', 'Answer key')}</td>
                {counts.map((n, j) => (
                  <td key={j}>{n}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <p>
        {t(
          'La frequenza di B suggerisce di ripetere la prova ruotando le opzioni. Sulle 48 domande locali inglesi lo stesso originale ottiene',
          'The frequency of B warrants a test with rotated choices. On the separate 48 local English questions, the same original scores',
        )}{' '}
        {audit.firstToken}/48 {t('al primo token e', 'at the first token and')} {audit.generated}/48{' '}
        {t(
          'leggendo fino a otto token. Questo confronto non quantifica lo scarto su GPQA.',
          'when reading up to eight tokens. This comparison does not quantify the GPQA gap.',
        )}
      </p>
      <a
        className="link"
        href="https://huggingface.co/Qwen/Qwen4-35B-A3B#benchmark-results"
        target="_blank"
        rel="noreferrer"
      >
        {t('Scheda ufficiale Qwen4-35B-A3B', 'Official Qwen4-35B-A3B model card')}
      </a>
    </details>
  )
}
