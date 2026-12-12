import useReport from './useReport'
import { Activity, ChevronDown, Download, Check, X } from 'lucide-react'
import detail from '../benchmark/margin-detail.json'
import './high.css'

function Detail({ t, english }) {
  const num = (v, d = 4) => v.toFixed(d).replace('.', english ? '.' : ',')
  return (
    <section className="panel subtle">
      <h2>{t('Quanto manca per cambiare risposta?', 'How far from a different answer?')}</h2>
      <div className="meta">GPQA Main − Diamond · 250 · 294° · Off · {t('Primo token', 'First token')}</div>
      <p>
        {t(
          'Dei 155 errori, 60 si avvicinano allo zero e 95 si allontanano. Solo uno partiva a meno di 0,1 dallo zero.',
          'Of 155 errors, 60 move toward zero and 95 move away. Only one started within 0.1 of zero.',
        )}
      </p>
      <div className="sizePair">
        <div>
          <small>{t('Distanza mediana dallo zero', 'Median distance from zero')}</small>
          <strong>{num(detail.gap)}</strong>
        </div>
        <div>
          <small>{t('Spostamento assoluto mediano', 'Median absolute shift')}</small>
          <strong>{num(detail.shift)}</strong>
        </div>
      </div>
      <p>
        {t(
          'Margini migliorati per lettera corretta, su tutte le 250 domande',
          'Improved margins by keyed letter, across all 250 questions',
        )}
      </p>
      {detail.labels.map(({ letter, n, improved }) => (
        <div className="letterShift" key={letter}>
          <b>{letter}</b>
          <span>
            <span style={{ width: (100 * improved) / n + '%' }} />
          </span>
          <output>
            {improved}/{n}
          </output>
        </div>
      ))}
      <p>
        {t(
          'Questa asimmetria suggerisce di ripetere le domande scambiando le posizioni delle opzioni.',
          'The asymmetry suggests a follow-up with the same questions and rotated option positions.',
        )}
      </p>
      {detail.examples.map((r) => (
        <p key={r.id}>
          Main #{r.id} ·{' '}
          <code>
            {num(r.before)} → {num(r.after)}
          </code>{' '}
          ·{' '}
          {r.before < 0
            ? t('errore più vicino allo zero', 'closest error')
            : t('risposta corretta più fragile', 'closest correct answer')}
        </p>
      ))}
    </section>
  )
}

function Bounded({ t, items, labels, english }) {
  const [report, failed] = useReport('/bounded.json')
  if (!report) return failed ? <p>{t('Controllo non disponibile', 'Control unavailable')}</p> : null
  const { arms, status } = report
  const steps = arms.reduce((a, r) => a + r.samples.length, 0)
  const pairs = arms[1]?.samples.length ?? 0
  const high = (k) => arms[k]?.samples ?? []
  const tally = (values) => (values.length ? values.filter(Boolean).length + '/' + values.length : '—')
  const fmt = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(3).replace('.', english ? '.' : ','))
  const off = (k) => items.map((r) => r.immediate[k])
  return (
    <section className="panel bounded">
      <div className="row">
        <h2>
          <Activity />
          {t('Scelta forzata · A–D', 'Forced choice · A–D')}
        </h2>
        <small>
          {failed || status === 'interrupted'
            ? t('In pausa', 'Paused')
            : status === 'queued'
              ? t('In coda', 'Queued')
              : status === 'complete'
                ? t('Completato', 'Complete')
                : 'Live'}{' '}
          · {steps}/12
        </small>
      </div>
      <p>
        {t(
          'Confronto separato sulle stesse sei domande. Off mostra il margine al primo token del test precedente. High ragiona per un massimo di 1.024 token. Se non ha finito, chiudiamo il ragionamento e leggiamo i quattro punteggi. Il margine positivo indica la scelta corretta.',
          'Separate test on the same six questions. Off shows the first-token margin from the earlier test. High reasons for up to 1,024 tokens. If still unfinished, we close reasoning and read the four scores. A positive margin indicates a correct choice.',
        )}
      </p>
      {steps > 0 && (
        <>
          <progress value={steps} max={12} />
          <p>
            High · {t('coppie', 'pairs')} {pairs}/6 · {labels[0]}{' '}
            {tally(
              high(0)
                .slice(0, pairs)
                .map((r) => r.correct),
            )}{' '}
            → 294° {tally(high(1).map((r) => r.correct))}
          </p>
          <table>
            <thead>
              <tr>
                <th>GPQA</th>
                {labels.map((l) => (
                  <th key={l} colSpan="2">
                    {l}
                  </th>
                ))}
              </tr>
              <tr>
                <th>{t('Domanda', 'Question')}</th>
                {['Off', 'High', 'Off', 'High'].map((l, i) => (
                  <th key={i}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((item, j) => (
                <tr key={j}>
                  <td>
                    {item.split === 'main' ? 'Main' : 'Diamond'} #{item.id}
                  </td>
                  {[0, 1].flatMap((k) => {
                    const v = high(k)[j]
                    return [
                      <td key={'off' + k} className={off(k)[j] ? 'gain' : 'decline'}>
                        {fmt(detail.panel[j].margins[k])}
                      </td>,
                      <td key={'high' + k} className={v ? (v.correct ? 'gain' : 'decline') : ''}>
                        {fmt(v?.margin)}
                        {v && <small>{v.natural ? t('Fine', 'Ended') : t('Taglio', 'Cut')}</small>}
                      </td>,
                    ]
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>{t('Corrette', 'Correct')}</th>
                {[0, 1].flatMap((k) => [
                  <th key={'off' + k}>{tally(off(k))}</th>,
                  <th key={'high' + k}>{tally(high(k).map((s) => s.correct))}</th>,
                ])}
              </tr>
            </tfoot>
          </table>
          <p>
            {t(
              '“Taglio” indica che abbiamo inserito il segnale di fine ragionamento al limite. È una lettura sperimentale, separata dalla risposta spontanea.',
              '“Cut” means we inserted the reasoning stop token at the limit. This is a separate experimental readout from a spontaneous answer.',
            )}
          </p>
          <a className="link" download href="/bounded.json">
            {t('Scarica il controllo', 'Download control data')}
            <Download />
          </a>
        </>
      )}
    </section>
  )
}

export default function High({ english }) {
  const t = (it, en) => (english ? en : it)
  const [data, failed] = useReport('/high.json')
  if (!data)
    return (
      <p>{failed ? t('Risultati non disponibili', 'Results unavailable') : t('Caricamento…', 'Loading…')}</p>
    )
  const { items, arms, status, updated } = data
  const n = arms.reduce((a, r) => a + r.samples.length, 0)
  const done = status === 'complete'
  const labels = [t('Originale', 'Original'), '294°']
  const rows = items.map((item, j) =>
    [0, 1].flatMap((k) => [arms[k]?.samples[2 * j], arms[k]?.samples[2 * j + 1]]),
  )
  const score = (col, paired) =>
    rows.filter(
      (r) =>
        typeof r[col]?.correct === 'boolean' &&
        (!paired || typeof r[col === 1 ? 3 : 1]?.correct === 'boolean'),
    )
  const tally = (list) => (list.length ? list.filter(Boolean).length + '/' + list.length : '—')
  const paired = score(1, true)
  const summary = (col) => tally(score(col, false).map((r) => r[col].correct))
  const wins = paired.filter((r) => !r[1].correct && r[3].correct).length
  const lost = paired.filter((r) => r[1].correct && !r[3].correct).length
  const reasoned = [0, 2].map((k) =>
    rows.filter((r) => typeof r[k]?.correct === 'boolean' && typeof r[k + 1]?.correct === 'boolean'),
  )
  const seconds = (ms) => (ms / 1000).toFixed(1).replace('.', english ? '.' : ',') + ' s'
  const itemCell = (v, k) => (
    <td key={k}>
      {!v ? (
        '—'
      ) : (
        <>
          {v.correct == null ? (
            <small>{v.state === 'unfinished' ? t('Limite', 'Limit') : t('N/D', 'N/A')}</small>
          ) : v.correct ? (
            <Check className="gain" aria-label={t('Giusta', 'Correct')} />
          ) : (
            <X className="decline" aria-label={t('Errata', 'Wrong')} />
          )}
          <small>{v.emitted} tok</small>
          <small>{seconds(v.elapsedMs)}</small>
        </>
      )}
    </td>
  )
  return (
    <div className="benchmark gpqa high" lang={t('it', 'en')}>
      <div className="headline">
        <div>
          <h1>Reasoning · High</h1>
          <div className="meta">
            Qwen4 Compact · GPQA · EN · {t('6 domande mirate', '6 targeted questions')}
          </div>
        </div>
        <a className="outline" href="/high.json" download>
          <Download />
          {t('Dati JSON', 'JSON data')}
        </a>
      </div>
      <section className="panel">
        <div className="row">
          <h2>
            <Activity />
            {t('Risposte generate', 'Generated answers')}
          </h2>
          <small role="status">
            {failed || status === 'interrupted'
              ? t('In pausa', 'Paused')
              : done
                ? t('Completato', 'Complete')
                : 'Live'}{' '}
            · {n}/24 · {new Date(updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
          </small>
        </div>
        <progress value={n} max={24} />
        {!done && arms.at(-1)?.tokens > 0 && (
          <p>
            {labels[arms.length - 1]} · {arms.at(-1).tokens}/{data.budget}{' '}
            {t('token generati', 'tokens generated')}
          </p>
        )}
        {done && (
          <div className="sizePair">
            {arms.map((arm, k) => {
              const samples = arm.samples.filter((s) => s.effort === 'high')
              const correct = samples.filter((s) => s.correct).length
              const wrong = samples.filter((s) => s.correct === false).length
              const missing = samples.length - correct - wrong
              return (
                <div key={k}>
                  <small>
                    {labels[k]} · High · {seconds(samples.reduce((sum, s) => sum + s.elapsedMs, 0))}
                  </small>
                  <strong>
                    {correct} {t(correct === 1 ? 'corretta' : 'corrette', 'correct')}
                  </strong>
                  <small>
                    {wrong} {t(wrong === 1 ? 'errata' : 'errate', 'wrong')} · {missing}{' '}
                    {t('senza esito', 'unscored')}
                  </small>
                </div>
              )
            })}
          </div>
        )}
        <p>
          <strong>
            High · {t('coppie valutabili', 'scorable pairs')} {paired.length}/6
          </strong>{' '}
          · {labels[0]} {tally(paired.map((r) => r[1].correct))} → 294°{' '}
          {tally(paired.map((r) => r[3].correct))} · +{wins} / −{lost}
        </p>
        <table>
          <thead>
            <tr>
              <th>GPQA</th>
              {labels.map((l) => (
                <th key={l} colSpan="2">
                  {l}
                </th>
              ))}
            </tr>
            <tr>
              <th>{t('Domanda', 'Question')}</th>
              {['Off', 'High', 'Off', 'High'].map((l, i) => (
                <th key={i}>{l}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, j) => (
              <tr key={j}>
                <td>
                  {item.split === 'main' ? 'Main' : 'Diamond'} #{item.id}
                </td>
                {rows[j].map(itemCell)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>{t('Corrette', 'Correct')}</th>
              {[0, 1, 2, 3].map((i) => (
                <th key={i}>{summary(i)}</th>
              ))}
            </tr>
          </tfoot>
        </table>
        <p>
          {t(
            'Limite indica ragionamento incompleto. N/D indica che non abbiamo letto una lettera iniziale. I totali escludono entrambi i casi. In alto confrontiamo solo le domande valutabili in entrambe le versioni.',
            'Limit means unfinished reasoning. N/A means no leading letter was parsed. Totals exclude both. The paired comparison above only includes questions scorable in both versions.',
          )}
        </p>
        {done && (
          <div className="sizePair">
            {reasoned.map((pairs, k) => (
              <div key={k}>
                <small>{labels[k]} · Off → High</small>
                <strong>
                  {tally(pairs.map((r) => r[2 * k].correct))} →{' '}
                  {tally(pairs.map((r) => r[2 * k + 1].correct))}
                </strong>
                <small>{t('Stesse domande valutabili', 'Same scorable questions')}</small>
              </div>
            ))}
          </div>
        )}
        <details className="protocol baselineInfo">
          <summary>
            {t('Metodo e limiti', 'Method and limitations')}
            <ChevronDown />
          </summary>
          <p>
            {t(
              'Due casi Diamond e quattro Main scelti dopo il test al primo token. Tre erano giusti e tre sbagliati per l’originale. Il campione serve a capire cosa cambia e non stima il punteggio GPQA generale.',
              'Two Diamond items and four Main items selected after first-token testing. The original got three right and three wrong. This diagnostic sample cannot estimate overall GPQA performance.',
            )}
          </p>
          <p>
            {t(
              'Stesse opzioni, stessa istruzione in inglese. Decodifica greedy. Off consente 32 token, High 4.096 inclusa la risposta. Valutiamo la lettera iniziale anche se il testo successivo viene troncato. Il tempo include lettura e generazione.',
              'Identical choices and English instruction. Greedy decoding. Off allows 32 tokens, High 4,096 including the answer. We grade the leading answer letter even if later text is truncated. Time includes prompt processing and generation.',
            )}
          </p>
        </details>
      </section>
      <Bounded t={t} items={items} labels={labels} english={english} />
      <Detail english={english} t={t} />
    </div>
  )
}
