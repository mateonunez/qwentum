import { ChevronDown } from 'lucide-react'
import nextPanel from '../benchmark/unified-plan.json'
import period from '../benchmark/period.json'
import useReport from './useReport'
import { compareQuestions } from './confirmationStats'
import { Cases, locale } from './Confirmation'
import './confirmation.css'

function Signal({ arm }) {
  const values = Array.from({ length: 220 }, (_, i) => {
    const x = Math.log(17) + ((Math.log(513) - Math.log(17)) * i) / 219
    return arm.freq.reduce(
      (s, f, j) => s + arm.coef[j] * Math.cos(f * x) + arm.coef[j + 3] * Math.sin(f * x),
      0,
    )
  })
  const scale = Math.max(0.01, ...values.map(Math.abs))
  return (
    <svg viewBox="0 0 220 44" className="cfWave" aria-hidden="true">
      <path d="M0 22H220" stroke="#525970" />
      <polyline
        fill="none"
        stroke="currentColor"
        points={values.map((y, i) => i + ',' + (22 - (y * 19) / scale)).join(' ')}
      />
    </svg>
  )
}

export default function Spectral({ english }) {
  const lang = locale(english)
  const { t, fmt } = lang
  lang.names = [lang.names[0], 'H4-A', 'H4-B', 'H4-C', 'H4-D']
  const [fit, fitFailed] = useReport('/spectral.json', 5000)
  const [run, runFailed] = useReport('/spectral-test.json', 5000)
  const measured = run?.arms.length ? compareQuestions(run) : null
  const ready = !!fit?.arms.length
  const labels = [
    'Riemann',
    t('Equidistanti', 'Equally spaced'),
    t('Casuali', 'Random'),
    t('Da Qwen4', 'From Qwen4'),
  ]
  const base = period[0]
  const error = fitFailed || runFailed || fit?.status === 'interrupted' || run?.status === 'interrupted'
  const n = measured?.count
  return (
    <div className="benchmark confirmation cfSelective">
      <div className="headline">
        <div>
          <h1>{t('H4 · Quale onda aiuta Qwen4 a fermarsi?', 'H4 · Which wave helps Qwen4 stop?')}</h1>
          <p>
            {t(
              'Quattro famiglie, tre frequenze ciascuna. L’onda serve a progettare i pesi. Durante la risposta i pesi restano fissi.',
              'Four families, three frequencies each. The wave shapes the weights. The weights stay fixed during generation.',
            )}
          </p>
        </div>
        <a className="link" href={'#ultima/live' + (english ? '/en' : '/it')}>
          {t('Torna a Ultima', 'Back to Ultima')}
        </a>
      </div>
      {error && <p role="alert">{t('Aggiornamento interrotto', 'Update interrupted')}</p>}
      <section className="panel">
        <div className="row">
          <h2>{t('01 · Prevedere quando chiudere', '01 · Predict when to stop')}</h2>
          <code>
            {fit?.status === 'paused'
              ? t('In pausa', 'Paused')
              : fit?.status === 'queued'
                ? t('In coda', 'Queued')
                : (fit?.done ?? 0) + ' / 216'}{' '}
            · {t('6 domande', '6 questions')}
          </code>
        </div>
        <p>
          {t(
            'Lasciamo fuori una domanda alla volta. Un errore più basso indica una previsione migliore del segnale desiderato.',
            'We leave one question out at a time. Lower error means a closer match to the desired signal.',
          )}
        </p>
        <div className="cfFamilies">
          {labels.map((label, i) => {
            const arm = fit?.arms[i]
            return (
              <div key={i}>
                <small>H4-{'ABCD'[i]}</small>
                <h2>{label}</h2>
                {arm && <Signal arm={arm} />}
                <span>{arm ? fmt(arm.rmse, 3) : '—'} RMSE</span>
                {arm && <small>{arm.freq.map((f) => fmt(f, 2)).join(' · ')}</small>}
              </div>
            )
          })}
        </div>
        {ready && (
          <p>
            {t('Errore senza modifica', 'No-edit error')} {fmt(fit.zeroRMSE, 3)} ·{' '}
            {t('Direzione senza onde', 'Direct edit without waves')} {fmt(fit.secondaryRMSE.direct, 3)} ·{' '}
            {t('Periodo di 315 token', '315-token period')} {fmt(fit.secondaryRMSE.period315, 3)}
          </p>
        )}
        {ready && (
          <p>
            {t(
              'Le onde mostrano la forma su scala logaritmica da 16 a 512 token. Ampiezze normalizzate per il grafico.',
              'Wave shapes use a log scale from 16 to 512 tokens. Amplitudes normalized for display.',
            )}
          </p>
        )}
      </section>
      <section className="panel">
        <div className="row">
          <h2>{t('02 · Confronto sulle quattro lane', '02 · Comparison across four panels')}</h2>
          <a className="link" href={'#ultima/live' + t('/it', '/en')}>
            {t('Vedi il piano', 'View plan')} ↗
          </a>
        </div>
        <p>
          {nextPanel.lanes.find((l) => l.name === 'long').ids.length}{' '}
          {t('casi a 4.096 token · Ultima', 'cases at 4,096 tokens · Ultima')}
        </p>
      </section>
      <section className="panel">
        <div className="row">
          <h2>{t('Pilota separato · In pausa', 'Separate pilot · Paused')}</h2>
          <code>{n ?? 0}/12 · GPQA Extended · High</code>
        </div>
        <p>
          {t(
            'Dodici domande del pilota, escluse dalla costruzione delle onde. Cerchiamo meno ragionamento a parità di corrette, controllando anche i nuovi errori.',
            'Twelve pilot questions excluded from wave fitting. Look for fewer reasoning tokens with all correct answers preserved. Check new errors too.',
          )}
        </p>
        {measured && (
          <div className="tableBox">
            <table>
              <thead>
                <tr>
                  {[
                    t('Versione', 'Version'),
                    t('Corrette', 'Correct'),
                    t('Perse', 'Lost'),
                    t('Nuove errate', 'New wrong'),
                    t('Token ragionamento', 'Reasoning tokens'),
                    'Δ %',
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {measured.stats.map((s, i) => (
                  <tr key={i}>
                    <th>{lang.names[i]}</th>
                    <td>{n ? s.correct : '—'}</td>
                    <td>{n && i ? s.losses : '—'}</td>
                    <td>
                      {n && i
                        ? measured.cases.filter(
                            (q) => q.ready && q.rows[0].status !== 'wrong' && q.rows[i].status === 'wrong',
                          ).length
                        : '—'}
                    </td>
                    <td>{n ? fmt(s.reasoning) : '—'}</td>
                    <td>{n && i ? fmt(-s.reasoningSavings, 1) + '%' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {measured && <Cases scope="Spectral" cases={measured.cases} prefix="E" lang={lang} />}
      <details className="panel protocol">
        <summary>
          {t('Perché controlliamo anche 315 token?', 'Why also check 315 tokens?')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Prevedendo il margine a 512 token su sei domande, il periodo selezionato varia da 308 a 319 token. L’errore scende di poco, il segno peggiora.',
            'Forecasting the margin at 512 tokens across six questions yields periods from 308 to 319 tokens. Error falls slightly while sign prediction gets worse.',
          )}
        </p>
        <p>
          {t('Ultimo valore', 'Last value')} {fmt(base.last.mae, 3)} · {base.last.sign}/6 →{' '}
          {t('Onda temporale', 'Time wave')} {fmt(base.time.mae, 3)} · {base.time.sign}/6
        </p>
        <p>
          {t(
            'In 234 permutazioni su 720 il guadagno è almeno pari a quello osservato. Il ritmo di 315 token rimane un’ipotesi.',
            'In 234 of 720 permutations the gain is at least as large as observed. The 315-token rhythm remains a hypothesis.',
          )}
        </p>
      </details>
      <details className="panel protocol">
        <summary>
          {t('Come misuriamo il segnale', 'How we measure the signal')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Su 36 punti per domanda stimiamo lo stato interno dai logit e lo controlliamo su altre 512 uscite. In una prova separata forziamo la chiusura e misuriamo il margine della lettera corretta.',
            'At 36 points per question we estimate the state from logits and check it on 512 other outputs. In a separate probe we force a close and measure the correct letter margin.',
          )}
        </p>
        <p>
          {t(
            'Il segnale desiderato è −1 all’inizio o con margine fino a 0,5, +2 sopra 2, zero negli altri casi. È una stima della maturità della risposta. Le frequenze di D sono selezionate sui dati di sviluppo.',
            'We target −1 early or for margins up to 0.5, +2 above 2, and zero otherwise. This is a proxy for answer readiness. D selects frequencies on development data.',
          )}
        </p>
      </details>
    </div>
  )
}
