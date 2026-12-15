import { useState } from 'react'
import { ArrowRight, ArrowUpRight, FlaskConical, Gauge } from 'lucide-react'
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import rules from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import { armNames } from './variants.js'
import { useRun } from './useRun.js'
import { previousScreen, futureScreen, screeningLimits, selectionReceipt } from './screenReview.js'

const history = previousScreen()
const { gates } = rules
function History({ lang: { t, fmt } }) {
  const [lane, pick] = useState(0)
  if (!history) return <p role="alert">{t('Ricevuta da verificare', 'Check selection receipt')}</p>
  const names = {
    H1: t('Contrasto', 'Contrast'),
    H2: t('Amplificazione', 'Amplification'),
    H3: t('Combinazione', 'Blend'),
    ...armNames(t),
  }
  const columns = {
    lost: t('Perse', 'Lost'),
    newWrong: t('Nuove errate', 'New wrong'),
    newInvalid: t('Nuove invalide', 'New invalid'),
    newUnfinished: t('Nuove incomplete', 'New unfinished'),
    longLoops: t('Cicli', 'Loops'),
    reasoningSavings: t('Ragionamento', 'Reasoning'),
    tokenSavings: t('Token', 'Tokens'),
    activeSavings: t('Tempo', 'Time'),
  }
  const link = '#home/ud-all' + t('/it', '/en')
  const count = history.filter((r) => r.passed).length
  const top = Object.entries(columns)
    .map(([field, name]) => ({
      name,
      n: history.filter((r) => r.panels[lane].failed.includes(field)).length,
    }))
    .sort((a, b) => b.n - a.n)[0]
  return (
    <section className="hmPanel dbSection">
      <div className="hmLine">
        <h2>
          <Gauge />
          {t('Selezione precedente', 'Previous selection')} · {count}/{history.length}{' '}
          {t('oltre soglia', 'passed')}
        </h2>
        <a href={link}>
          {t('Confronto completo', 'Full comparison')} <ArrowUpRight />
        </a>
      </div>
      <p>
        {count === 0 && (
          <b>
            {t(
              'Nessuna variante qualificata per il confronto finale. ',
              'No variant qualified for the final comparison. ',
            )}
          </b>
        )}
        {t(
          'Ogni variante deve superare entrambi i gruppi contro Originale. In arancio i criteri mancati. Le percentuali indicano il risparmio.',
          'Each variant must pass both panels against Original. Amber marks missed thresholds. Percentages show savings.',
        )}
      </p>
      <div className="dbLanes">
        {[t('Breve', 'Short'), t('Esteso', 'Long')].map((label, i) => (
          <button key={i} type="button" aria-pressed={i === lane} onClick={() => pick(i)}>
            {label} · {gates.graded[i]}
          </button>
        ))}
        {top.n > 0 && (
          <span role="status">
            {top.name} · {top.n}/{history.length} {t('fuori soglia', 'missed threshold')}
          </span>
        )}
      </div>
      <div className="hmScroll" role="region" tabIndex={0} aria-label={t('Esiti abbinati', 'Paired results')}>
        <table>
          <thead>
            <tr>
              <th>{t('Variante', 'Variant')}</th>
              {Object.entries(columns).map(([id, name]) => (
                <th key={id}>
                  {name}
                  <small>
                    {id.endsWith('Savings')
                      ? '≥ ' + fmt(gates[id] * 100) + '%'
                      : (gates[id] ?? t('Descrittivo', 'Descriptive'))}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map((row) => {
              const p = row.panels[lane]
              return (
                <tr key={row.id}>
                  <th scope="row">
                    {row.id}
                    <small>{names[row.id]}</small>
                  </th>
                  {Object.keys(columns).map((id) => (
                    <td data-failed={p.failed.includes(id)} key={id}>
                      {p.failed.includes(id) && (
                        <span aria-label={t('Soglia mancata', 'Threshold missed')}>! </span>
                      )}
                      {id.endsWith('Savings') ? fmt(p[id] * 100, 1) + '%' : p[id]}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <details>
        <summary>{t('Come leggere le soglie', 'Reading the thresholds')}</summary>
        <p>
          {t(
            'Perse conta le risposte corrette di Originale perse. Le nuove errate, invalide e incomplete sono transizioni sulla stessa domanda. Le incomplete sono descrittive in questa selezione. Il tempo è quello attivo. Un valore negativo indica un costo maggiore.',
            'Lost counts Original correct answers lost. New wrong, invalid and unfinished are changes on the same question. Unfinished is descriptive in this selection. Time is active time. A negative saving means higher cost.',
          )}
        </p>
        <code>SHA-256 · {selectionReceipt}</code>
      </details>
    </section>
  )
}

export default function ScreenReview({ lang }) {
  const { t, fmt } = lang
  const report = useRun(future)
  const data = futureScreen(report.error ? null : report.feed)
  const observation = data[0].observed ?? (report.loaded && report.feed === null && !report.error ? 0 : '—')
  const state = {
    pending: t('In attesa', 'Pending'),
    format: t('Solo formato', 'Format only'),
    review: t('Da replicare', 'Needs replication'),
    hold: t('In attesa di revisione', 'Hold for review'),
  }
  const reasons = {
    lost: t('Corrette perse', 'Lost correct answers'),
    format: t('Pochi recuperi', 'Too few recoveries'),
    fixes: t('Poche correzioni', 'Too few fixes'),
    mask: t('Nessun vantaggio sul blocco', 'No gain over masking'),
    errors: t('Regressioni', 'Regressions'),
    loop: t('Ciclo', 'Loop'),
    time: t('Tempo', 'Time'),
  }
  const limits = screeningLimits
  return (
    <>
      <section className="hmPanel dbSection">
        <div className="hmLine">
          <h2>
            <FlaskConical />
            P112 · {t('Dopo la prima chiusura', 'After the first close')}
          </h2>
          <a href={'#home/ud-future' + t('/it', '/en')}>
            {t('Piano e live', 'Plan and live')} <ArrowRight />
          </a>
        </div>
        <p>
          {t(
            'Ripristinare la riga originale evita risposte invalide? Confrontiamo ogni variante con il suo genitore, con il blocco di ulteriori chiusure e con Originale.',
            'Does restoring the original row prevent invalid answers? Compare each variant with its parent, with further closes masked and with Original.',
          )}
        </p>
        <div className="dbArms">
          {data.map((p) => (
            <div key={p.id}>
              <div>
                <strong>{p.id}</strong> · {p.parent} / {p.mask}
                <span className="dbBadge">{state[p.outcome]}</span>
              </div>
              <dl>
                {[
                  [t('Formati recuperati', 'Format recoveries'), p.format],
                  [t('Con blocco', 'With mask'), p.masked],
                  [t('Errori corretti', 'Wrong to correct'), p.fixed],
                  [t('Perse', 'Lost'), p.losses],
                ].map(([key, v]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{v ?? '—'}</dd>
                  </div>
                ))}
              </dl>
              {!!p.issues?.length && <small>{p.issues.map((r) => reasons[r]).join(' · ')}</small>}
            </div>
          ))}
        </div>
        <p>
          <b>
            {observation}/{data[0].expected}
          </b>{' '}
          · {future.variants.length} {t('configurazioni', 'configurations')} ×{' '}
          {data[0].expected / future.variants.length}{' '}
          {t(
            'domande già utilizzate. Il giudizio richiede entrambi i gruppi completi. La conferma richiede domande nuove.',
            'previously used questions. A decision requires two complete panels. Confirmation requires fresh questions.',
          )}
        </p>
        {report.error && <p role="alert">{t('Dati locali non disponibili.', 'Local data unavailable.')}</p>}
        <details>
          <summary>{t('Cosa conta come miglioramento', 'What counts as an improvement')}</summary>
          <p>
            <b>{t('Formato', 'Format')}</b> · ≥{limits.minFormatRecoveries}{' '}
            {t(
              'invalide del genitore diventano leggibili, più del semplice blocco sulle stesse domande. Zero corrette perse rispetto al genitore. Anche una risposta errata può avere un formato valido.',
              'invalid parent answers become readable, more than masking on those same questions. Zero parent correct answers lost. Even a wrong answer can be validly formatted.',
            )}
          </p>
          <p>
            <b>{t('Qualità', 'Quality')}</b> · ≥{limits.minWrongToCorrect}{' '}
            {t(
              'errate corrette rispetto al genitore. Aumento del tempo attivo per gruppo al massimo',
              'wrong answers corrected versus the parent. Maximum active time increase per panel is',
            )}{' '}
            {fmt(limits.maxActiveOverhead * 100)}%.{' '}
            {t(
              'Per proporre una replica, Home richiede inoltre assenza di cicli, perdite e nuove errate, invalide o incomplete rispetto ai tre confronti. Nessun trasferimento automatico.',
              'To recommend replication Home also requires zero loops, losses or new wrong, invalid or unfinished answers across all three comparisons. No automatic transfer.',
            )}
          </p>
        </details>
      </section>
      <History lang={lang} />
      <a className="dbNext" href={'#home/decisions/confirmation' + t('/it', '/en')}>
        {t('Verifica la conferma indipendente', 'Review independent confirmation')} <ArrowRight />
      </a>
    </>
  )
}
