import { useState } from 'react'
import { CardText } from './CardText.jsx'
import { label, format, stamp, link } from './Labels.js'

function Band({ id, s, t, lang }) {
  const segments = [
    ['correct', t('Corrette', 'Correct')],
    ['wrong', t('Errate', 'Wrong')],
    ['invalid', t('Non valide', 'Invalid')],
    ['unfinished', t('Incomplete', 'Unfinished')],
  ]
  return (
    <div className="ql-band">
      <div>
        <strong>{id}</strong>
        <b>
          {s.correct} / {s.n}
        </b>
      </div>
      <div className="ql-bar" aria-hidden="true">
        {segments.map(([key]) =>
          s[key] > 0 ? <span key={key} className={'ql-' + key} style={{ flex: s[key] }} /> : null,
        )}
      </div>
      <div className="ql-key">
        {segments.map(([key, title]) => (
          <span key={key}>
            <span className={'ql-' + key} />
            {title} <b>{format(s[key], lang)}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

function Panel({ data, r, lane, lang, t, selected, select }) {
  const s = r.panels[lane],
    spec = data.panels[lane]
  const refs = Object.keys(s.paired ?? {})
  const ref = refs.includes(selected) ? selected : refs.includes('Original') ? 'Original' : refs[0]
  if (!s.digest)
    return (
      <p>
        {s.n}/{spec.n} ·{' '}
        {t('I punteggi compaiono solo a gruppo completo.', 'Scores require a complete panel.')}
      </p>
    )
  const compare = data.records.find((item) => item.id === ref)?.panels[lane]
  const diff = s.paired?.[ref]
  const fmt = (n, d = 0) => format(n, lang, d)
  const metrics = [
    ['reasoning', t('Token di ragionamento', 'Reasoning tokens')],
    ['emitted', t('Token totali in uscita', 'Total output tokens')],
    ['activeMs', t('Tempo attivo', 'Active time')],
  ]
  const net = diff && diff.corrections + diff.recovered - diff.lost
  const switches = [
    ['corrections', t('Errata → corretta', 'Wrong → correct')],
    ['recovered', t('Incompleta o non valida → corretta', 'Unfinished or invalid → correct')],
    ['lost', t('Corrette perse', 'Correct answers lost')],
    ['newWrong', t('Nuove errate', 'New wrong answers')],
    ['newInvalid', t('Nuove non valide', 'New invalid answers')],
    ['newUnfinished', t('Nuove incomplete', 'New unfinished answers')],
  ]
  return (
    <>
      <div className="ql-compare">
        <span>
          {spec.n} {t('domande', 'questions')} · {fmt(spec.budget)} {t('token massimi', 'token cap')}
        </span>
        {refs.length > 0 && (
          <label>
            {t('Rispetto a', 'Compare with')}{' '}
            <select value={ref} onChange={(e) => select(e.target.value)}>
              {refs.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="ql-bands">
        <Band {...{ id: r.id, s, t, lang }} />
        {compare && <Band {...{ id: ref, s: compare, t, lang }} />}
      </div>
      {diff && (
        <>
          <h3 className="ql-net">
            <span>
              {t('Variazione delle corrette', 'Net change in correct answers')} · vs {ref}
            </span>
            <strong>
              {net > 0 ? '+' : ''}
              {net}
            </strong>
          </h3>
          <dl className="ql-switches">
            {switches.map(([key, title]) => (
              <div key={key}>
                <dt>{title}</dt>
                <dd>{diff[key]}</dd>
              </div>
            ))}
          </dl>
          <p className="ql-small">
            {t(
              'Il saldo somma errori corretti e recuperi e sottrae le perdite. Le nuove errate possono includere risposte corrette perse.',
              'Net change adds corrections and recoveries, then subtracts losses. A new wrong answer can also be a lost correct answer.',
            )}
          </p>
        </>
      )}
      <table>
        <caption>{t('Consumo totale', 'Total cost')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Misura', 'Metric')}</th>
            <th scope="col">{r.id}</th>
            {compare && (
              <>
                <th scope="col">
                  <a href={link(ref, lang)}>{ref}</a>
                </th>
                <th scope="col">Δ %</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {metrics.map(([key, title]) => {
            const show = (n) => (key === 'activeMs' ? fmt(n / 1000, 2) + ' s' : fmt(n))
            const delta = compare?.[key] ? (100 * (s[key] - compare[key])) / compare[key] : null
            return (
              <tr key={key}>
                <th scope="row">{title}</th>
                <td>{show(s[key])}</td>
                {compare && (
                  <>
                    <td>{show(compare[key])}</td>
                    <td>{delta === null ? '—' : (delta > 0 ? '+' : '') + fmt(delta, 1) + '%'}</td>
                  </>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="ql-small">
        {t(
          'Il ragionamento è incluso nei token in uscita. Il tempo attivo esclude le pause. I profili di esecuzione possono differire.',
          'Output includes reasoning. Active time excludes pauses. Execution profiles may differ.',
        )}
      </p>
      <details>
        <summary>{t('Provenienza e impronta SHA-256', 'Source and SHA-256 digest')}</summary>
        <code>{s.source}</code>
        <code>{s.digest}</code>
      </details>
    </>
  )
}

export function Evidence({ r, data, t, lang }) {
  const [lane, setLane] = useState(r.panels?.long?.digest ? 'long' : 'short')
  const [selected, select] = useState('Original')
  if (r.kind === 'study')
    return (
      <div className="ql-box">
        <h2>
          {t('Decisione di ricerca', 'Research decision')} · {label(r.review.action, lang)}
        </h2>
        <p>
          <CardText text={r.review.reason[lang]} data={data} lang={lang} id={r.id} />
        </p>
        <p className="ql-note">
          {t(
            'Questa decisione orienta la ricerca. Un risultato simulato richiede una verifica sul modello prima di stimare il tempo risparmiato.',
            'This review guides further research. Simulated savings need a native experiment before estimating latency.',
          )}
        </p>
        {r.runs ? (
          <details>
            <summary>
              {r.runs} {t('blocchi di codice archiviati', 'archived code blocks')} · SHA-256
            </summary>
            <code>{r.source}</code>
            <code>{r.digest}</code>
          </details>
        ) : (
          <p>{t('Nessun file di replay associato.', 'No replay file attached.')}</p>
        )}
      </div>
    )
  if (r.kind === 'proposal') {
    if (r.screen.category === 'future') {
      const s = r.screen
      return (
        <div className="ql-box">
          <h2>
            {s.revision} ·{' '}
            {s.verdict === 'drop' ? t('Versione scartata', 'Revision dropped') : t('In attesa', 'On hold')}
          </h2>
          <div className="ql-parents">
            {t('Origine', 'Parents')}
            {s.parents.map((parent) => {
              const target = data.records.find(
                (item) => item.id === parent || item.screen?.revision === parent,
              )
              return target ? (
                <a key={parent} href={link(target.id, lang)}>
                  {parent}
                </a>
              ) : (
                <span key={parent}>{parent}</span>
              )
            })}
          </div>
          <h3>{t('Previsione', 'Prediction')}</h3>
          <p>{s.prediction[lang]}</p>
          <h3>
            {t('Controllo', 'Control')} ·{' '}
            <a className="ql-reference" href={link(s.reference, lang)}>
              {s.reference}
            </a>
          </h3>
          <p>{s.control[lang]}</p>
          <p>
            <b>{t('Criterio', 'Decision rule')}</b> · {r.test[lang]}
          </p>
          <h3>{s.family === 'first-passage-susceptibility-v1'
            ? t('Microbenchmark di sviluppo', 'Development microbenchmark')
            : s.family === 'phase-memory-v1' ? t('Verifica preliminare', 'Preliminary screen') : t('Replay di sviluppo', 'Development replay')}</h3>
          <p>{s.finding[lang]}</p>
          <h3>{t('Quando riprovare', 'When to revisit')}</h3>
          <p>
            <CardText text={s.reopen[lang]} data={data} lang={lang} id={r.id} />
          </p>
          <p className="ql-note">
            {s.family === 'first-passage-susceptibility-v1'
              ? t('19 chiusure forzate su 6 domande già viste. Nessuna validazione indipendente.',
                  '19 forced stops on 6 previously seen questions. No independent validation.')
              : s.family === 'phase-memory-v1'
              ? t('Archivio già osservato. Nessun test nativo della proposta.', 'Previously inspected archive. No native test of this proposal.')
              : s.family === 'answer-stability-v1'
              ? t(
                  'Domande già viste. Nessuna nuova inferenza.',
                  'Previously seen questions. No new inference.',
                )
              : s.family === 'historical-rival-v1'
                ? t(
                    'Sei gruppi di sviluppo e due gruppi GPQA già osservati. Nessun nuovo test nativo.',
                    'Six development groups and two GPQA panels already inspected. No new native trial.',
                  )
                : t(
                    'Sei tracce già osservate. Nessuna prova nativa.',
                    'Six previously seen traces. No native trial.',
                  )}
          </p>
          <a href={'#lab/future/' + r.id + '/' + lang}>{t('Esplora in Lab', 'Explore in Lab')} ↗</a>
        </div>
      )
    }
    const { upperPct, verificationCost, targetPct } = r.screen
    return (
      <div className="ql-box">
        <h2>{t('Come metterla alla prova', 'How to challenge it')}</h2>
        <p>{r.test[lang]}</p>
        <p>
          {t('Requisito', 'Prerequisite')} · {r.prerequisite[lang]}
        </p>
        <div className="ql-numbers">
          {[
            [
              t('Limite stimato', 'Savings ceiling'),
              upperPct == null ? '—' : format(upperPct, lang, 3) + '%',
            ],
            [t('Obiettivo', 'Target'), targetPct + '%'],
            [t('Costo di verifica', 'Verification cost'), format(verificationCost, lang, 5)],
          ].map(([key, v]) => (
            <div key={key}>
              {key}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <p className="ql-note">
          {t(
            'Stima ottimistica su sei tracce di sviluppo. Il costo è in unità di un passo normale. Il trattino indica che manca un limite numerico. Nessuna latenza misurata per la proposta.',
            'Optimistic screen on six development traces. Cost is relative to one normal step. A dash means no numerical bound is available. The proposal has no measured latency.',
          )}
        </p>
      </div>
    )
  }
  return (
    <div className="ql-box">
      <div className="ql-panelhead">
        <div>
          <h2>GPQA Extended</h2>
          <span className="ql-stamp">
            {t('Edizione', 'Snapshot')} · {stamp(data, lang)}
          </span>
        </div>
        {Object.keys(r.panels).length > 0 && (
          <div role="group" aria-label="GPQA" className="ql-tabs">
            {Object.keys(r.panels).map((k) => (
              <button key={k} aria-pressed={lane === k} onClick={() => setLane(k)}>
                {label(k, lang)}{' '}
                <span>
                  {r.panels[k].n}/{data.panels[k].n}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      {r.panels[lane] ? (
        <Panel {...{ r, data, t, lang, lane, selected, select }} />
      ) : (
        <p>
          {t(
            'Questa edizione non include misure GPQA per questa voce.',
            'This snapshot has no GPQA measurements for this entry.',
          )}
        </p>
      )}
      {r.panels.short && !r.panels.long && (
        <p>{t('Fuori dal gruppo Esteso selezionato.', 'Outside the selected Long panel.')}</p>
      )}
      {r.status === 'measured' && (
        <p className="ql-note">
          {t(
            'Confronto esplorativo su Qwen4 Compact. Breve ed Esteso usano domande diverse. Esteso privilegia casi con disaccordo precedente. Per confermare il risultato servono nuove domande.',
            'Exploratory comparison on Qwen4 Compact. Short and Long use different questions. Long favors earlier disagreements. Confirmation requires fresh questions.',
          )}
        </p>
      )}
    </div>
  )
}
