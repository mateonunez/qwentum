import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import experiment from '../benchmark/selective.json'
import useReport from './useReport'
import { compareQuestions } from './confirmationStats'
import './confirmation.css'

function Replay({ t }) {
  const [data, failed] = useReport('/selective-replay.json', 5000)
  const title = t('Prova in generazione · 1.024 token', 'Generation check · 1,024 tokens')
  if (!data?.arms.length)
    return (
      <section className="panel">
        <h2>{title}</h2>
        <p>
          {failed
            ? t('Aggiornamento in attesa', 'Waiting for update')
            : t(
                'In pausa · Sei domande di sviluppo, inclusa quella di calibrazione.',
                'Paused · Six development questions including the fit example.',
              )}
        </p>
      </section>
    )
  const { cases, stats, count } = compareQuestions(data)
  const states = {
    correct: t('Corretta', 'Correct'),
    wrong: t('Errata', 'Wrong'),
    unfinished: t('Limite', 'Limit'),
    invalid: t('Formato', 'Format'),
  }
  const outcome = (r) => (r ? states[r.status] + (r.choice === null ? '' : ' · ' + 'ABCD'[r.choice]) : '—')
  return (
    <section className="panel">
      <h2>
        {title} · {count}/6
      </h2>
      <p>
        {t(
          'Stesse sei domande di sviluppo. Δ indica la variazione dei token di ragionamento.',
          'Same six development questions. Δ measures the change in reasoning tokens.',
        )}
      </p>
      <div className="tableBox">
        <table>
          <thead>
            <tr>
              <th>GPQA</th>
              <th>{t('Originale', 'Original')}</th>
              <th>{t('Selettiva', 'Selective')}</th>
              <th>Δ</th>
            </tr>
          </thead>
          <tbody>
            {cases.map(({ rows, deltas }, i) => (
              <tr key={i}>
                <th>
                  {experiment.traces[i].split === 'main' ? 'Main' : 'Diamond'} {experiment.traces[i].id}
                </th>
                {rows.map((r, j) => (
                  <td key={j}>{outcome(r)}</td>
                ))}
                <td>{deltas[1] ? (deltas[1].tokens > 0 ? '+' : '') + deltas[1].tokens : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {count > 0 && (
        <p>
          {t('Corrette', 'Correct')} {stats[0].correct} → {stats[1].correct} ·{' '}
          {t('Token totali', 'Total tokens')} {stats[0].tokens} → {stats[1].tokens}
        </p>
      )}
    </section>
  )
}

export default function Selective({ english }) {
  const t = (it, en) => (english ? en : it)
  const fmt = (n, d = 2) => n.toFixed(d).replace('.', t(',', '.'))
  const signed = (n) => (n < 0 ? '−' : '+') + fmt(Math.abs(n))
  const { traces, fitIndex, close, opening, weights, changed } = experiment
  const [index, select] = useState(fitIndex)
  const trace = traces[index]
  const points = traces.flatMap((r) => r.points)
  const flips = points.filter((p) => p.flipped).length
  const positive = traces.filter((r) => r.points.find((p) => p.mode === 'middle').delta > 0)
  const labels = [
    t('Inizio', 'Start'),
    t('Prime fasi', 'Early'),
    t('Metà', 'Middle'),
    trace.status === 'correct' ? t('Chiusura', 'Close') : t('Ultimo punto', 'Last probe'),
  ]
  return (
    <div className="benchmark confirmation cfSelective">
      <div className="headline">
        <div>
          <h1>{t('Una modifica, due effetti opposti', 'One edit, two opposite effects')}</h1>
          <p>
            {t(
              'Ipotesi · Qwen4 Compact · Proiezione su sei traiettorie High già registrate',
              'Hypothesis · Qwen4 Compact · Projection on six recorded High trajectories',
            )}
          </p>
        </div>
        <a className="link" href={'#archivio/confirmation' + (english ? '/en' : '/it')}>
          {t('Torna alla conferma', 'Back to confirmation')}
        </a>
      </div>
      <section className="panel">
        <div className="row">
          <h2>{t('Quando cambia la spinta a concludere?', 'When does the push to stop change?')}</h2>
          <code>
            C′ = {fmt(close, 5)} C − {fmt(-opening, 5)} O
          </code>
        </div>
        <p>
          {t(
            'C chiude il ragionamento, O lo apre. Su Diamond 66 abbiamo chiesto −1 punto alla partenza e +2 alla chiusura. Prova gli stessi pesi sulle altre cinque domande.',
            'C closes reasoning and O opens it. On Diamond 66 we targeted −1 point at the start and +2 at the close. Try the same weights on the other five questions.',
          )}
        </p>
        <div className="categories">
          {traces.map((r, i) => (
            <button key={i} aria-pressed={index === i} onClick={() => select(i)}>
              {r.split === 'main' ? 'Main' : 'Diamond'} {r.id}
              {i === fitIndex ? t(' · calibrazione', ' · fit') : ''}
            </button>
          ))}
        </div>
        <div className="cfSignal" aria-live="polite">
          {trace.points.map((p, i) => (
            <div key={p.mode}>
              <strong>{labels[i]}</strong>
              <small>t = {p.token}</small>
              <div className="cfAxis">
                <span
                  style={{
                    height: Math.abs(p.delta) * 18 + '%',
                    [p.delta > 0 ? 'bottom' : 'top']: '50%',
                    background: p.delta > 0 ? 'var(--lime)' : 'var(--violet)',
                  }}
                />
              </div>
              <b style={{ color: p.delta > 0 ? 'var(--lime)' : 'var(--violet)' }}>{signed(p.delta)}</b>
              <small>
                {fmt(p.base)} → {fmt(p.base + p.delta)}
              </small>
            </div>
          ))}
        </div>
        <p>
          {t(
            'Ogni barra mostra la variazione prevista del logit di chiusura. Sopra lo zero il modello è più propenso a fermarsi, sotto lo zero a continuare.',
            'Each bar shows the predicted change in the stop logit. Above zero favors stopping, below zero favors continuing.',
          )}
        </p>
      </section>
      <section className="panel">
        <h2>
          {flips}/{points.length}{' '}
          {t(
            'decisioni di chiusura cambiate nei punti osservati',
            'stop decisions changed at sampled points',
          )}
        </h2>
        <p>
          {t(
            `A metà percorso il segnale aumenta solo in ${positive.length} casi su sei, proprio quelli finiti correttamente. Uno ha fissato i coefficienti. I punti intermedi restano da verificare in generazione.`,
            `At the middle probe the signal rises in just ${positive.length} of six cases, the two that finished correctly. One set the coefficients. The intervening steps still need a generation test.`,
          )}
        </p>
      </section>
      <Replay t={t} />
      <details className="panel protocol">
        <summary>
          {t('Dai pesi al segnale', 'From weights to signal')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Lo stato interno cambia a ogni token. A stato fisso la previsione è Δz = (C′ − C) · h. È algebra lineare classica ispirata all’interferenza. Le barre precedono la quantizzazione.',
            'The hidden state changes at each token. At a fixed state the prediction is Δz = (C′ − C) · h. This is classical linear algebra inspired by interference. The bars precede quantization.',
          )}
        </p>
        <p>
          {changed} / 2048{' '}
          {t(
            'valori diversi dopo la quantizzazione Q8. Cinque esempi reali dalla riga di uscita.',
            'values changed after Q8 quantization. Five real examples from the output row.',
          )}
        </p>
        <div className="tableBox">
          <table>
            <thead>
              <tr>
                <th>{t('Indice', 'Index')}</th>
                <th>C</th>
                <th>O</th>
                <th>C′ Q8</th>
              </tr>
            </thead>
            <tbody>
              {weights.map((w) => (
                <tr key={w.index}>
                  <th>{w.index}</th>
                  <td>{fmt(w.close, 6)}</td>
                  <td>{fmt(w.opening, 6)}</td>
                  <td>{fmt(w.after, 6)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
