import { useState } from 'react'
import { Download, Upload, X } from 'lucide-react'
import { saveJSON } from './CampaignReview'
import { validationDraft, minimumSigns, panels, lanes, minFixes, compare } from './gpqa.js'
import { discoveryDraft, inspectFile, signals, interventions } from './gpqaTrial.js'

export function trialLabels(t) {
  return {
    fresh: t('Verifica indipendente', 'Independent check'),
    incomplete: t('Incompleto', 'Incomplete'),
    fixes: t('Poche correzioni', 'Few fixes'),
    errors: t('Più errori', 'More errors'),
    lost: t('Perdite', 'Losses'),
    mixed: t('Esiti misti', 'Mixed'),
    time: t('Tempo', 'Time'),
    tokens: t('Token', 'Tokens'),
    runtime: t('Motore', 'Runtime'),
    control: t('Controllo', 'Control'),
    single: t('Un solo caso', 'Single case'),
    sequence: t('Sequenza diversa', 'Changed sequence'),
    payback: t('Costo iniziale', 'Setup cost'),
    retained: t('Tempo sulle corrette', 'Time on retained answers'),
    prefix: t('Prefisso', 'Prefix'),
    early: t('Uscita prematura', 'Early errors'),
  }
}

function Trial({ result, t }) {
  const labels = trialLabels(t)
  return (
    <div className="gsTrial">
      <strong>{result.id}</strong>
      <p>
        {result.access.intervention} · {result.access.signals.join(' + ')} ·{' '}
        {t('Chiamate in progettazione', 'Design calls')} {result.access.usedForwards}/
        {result.access.maxForwards} · {t('Preparazione', 'Setup')} {result.setupMs} ms
      </p>
      {lanes.map((k, i) => {
        const v = result[k],
          name = i ? t('Esteso', 'Long') : t('Breve', 'Short')
        if (!v)
          return (
            <p key={k}>
              {name} · {t('In attesa', 'Pending')}
            </p>
          )
        return (
          <details key={k}>
            <summary>
              {name} · {v.main.correct}/{v.main.n} · {labels[v.reason] ?? v.reason}
            </summary>
            <p>
              {t('Richieste per recuperare il tempo di preparazione', 'Requests to recover setup time')} ·{' '}
              {v.payback ?? t('Nessun risparmio di tempo', 'No time saved')}
            </p>
            {[v.main, v.versus].map((m, j) => (
              <p key={j}>
                vs {j ? result.control : result.reference} · {t('Correzioni', 'Fixes')} {m.fixes} ·{' '}
                {t('Recuperi', 'Recoveries')} {m.gains - m.fixes} · {t('Perse', 'Losses')} {m.lost} · Δ{' '}
                {t('errate', 'wrong')} {m.wrong} · Δ {t('formato', 'invalid')} {m.invalid} · Δ{' '}
                {t('incomplete', 'unfinished')} {m.unfinished} · {t('Risparmio tempo', 'Time saved')}{' '}
                {m.time?.toFixed(1) ?? '—'}% · {t('Risparmio token', 'Tokens saved')}{' '}
                {m.tokens?.toFixed(1) ?? '—'}%
              </p>
            ))}
          </details>
        )
      })}
    </div>
  )
}

function Protocol({ rows, lang: { t }, next, reference, goal, choose }) {
  const [error, warn] = useState(''),
    [results, update] = useState(null),
    [busy, wait] = useState(false)
  async function read(event) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    warn('')
    update(null)
    wait(true)
    try {
      if (file.size > 64 * 1024 * 1024) throw Error('64 MiB')
      update(await inspectFile(await file.arrayBuffer(), rows, goal, reference))
    } catch (e) {
      warn(e instanceof SyntaxError ? 'JSON' : e instanceof TypeError ? 'schema' : e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="hmPanel gsProtocol">
      <h2>{t('Prepara lo screening', 'Prepare screening')}</h2>
      <label>
        {t('Obiettivo comune', 'Shared objective')}
        <select
          value={goal}
          disabled={busy}
          onChange={(event) => {
            choose(event.target.value)
            warn('')
            update(null)
          }}
        >
          <option value="quality">{t('Correggere errori', 'Correct errors')}</option>
          <option value="speed">{t('Ridurre tempo e token', 'Save time and tokens')}</option>
          <option value="exact">{t('Stessa sequenza, più veloce', 'Same sequence, faster')}</option>
        </select>
      </label>
      <p>
        {goal === 'quality'
          ? t(
              'Almeno due errori corretti, zero corrette perse. I recuperi contano a parte.',
              'At least two mistakes corrected, zero correct answers lost. Recoveries count separately.',
            )
          : goal === 'speed'
            ? t(
                'Obiettivi minimi del 10% sul tempo e 15% sui token, senza perdere corrette.',
                'At least 10% faster and 15% fewer tokens with no lost correct answers.',
              )
            : t(
                'Almeno il 10% più veloce, con sequenze e conclusioni identiche.',
                'At least 10% faster with identical sequences and stops.',
              )}
      </p>
      {goal === 'quality' &&
        rows.some((r) => compare(r.template?.reference ?? reference, 'long')?.wrong < minFixes) && (
          <p className="gsNotice">
            {t(
              'Almeno un riferimento ha meno di due errori su Esteso. Per queste versioni la soglia è irraggiungibile sui dati storici.',
              'At least one baseline has fewer than two mistakes on Long. These versions cannot clear the threshold on historical data.',
            )}
          </p>
        )}
      <div className="gsPhase">
        {lanes.map((key, i) => (
          <div key={key}>
            <b>{i ? t('02 · Esteso', '02 · Long') : t('01 · Breve', '01 · Short')}</b>
            <span>
              {panels[key].n} {t('domande', 'questions')} · {panels[key].budget} tok
            </span>
            <span>
              {rows.length * panels[key].n} {t('terne', 'triples')}
            </span>
          </div>
        ))}
      </div>
      <p>
        {t(
          'Ogni terna confronta candidato, riferimento e controllo. Completa il JSON con identità e misure locali. Puoi importare prima Breve, poi entrambi i gruppi.',
          'Each triple compares candidate, reference and control. Complete the JSON with local identities and measurements. Import Short first, then both panels.',
        )}
      </p>
      <div className="gsActions">
        <button
          className="hmBtn bxPrimary"
          onClick={() => saveJSON('gpqa-discovery-v1', discoveryDraft(rows, goal, reference))}
        >
          <Download />
          {t('Modello screening', 'Screening template')}
        </button>
        <label className="hmBtn hpImport">
          <Upload />
          {t('Importa misure', 'Import measurements')}
          <input type="file" accept=".json" onChange={read} disabled={busy} />
        </label>
      </div>
      <details>
        <summary>{t('Come completare il modello', 'How to fill in the template')}</summary>
        <p>
          {t(
            'Prima di misurare, fissa la previsione, il controllo e il limite di chiamate al modello per progettare la modifica. Registra anche quante ne usi.',
            'Before measurement, specify your prediction, control and model call limit for designing the edit. Record the actual call count too.',
          )}
        </p>
        <p>
          access.signals · {signals.join(', ')}
          <br />
          access.intervention · {interventions.join(', ')}
          <br />0 ≤ usedForwards ≤ maxForwards
        </p>
        <p>
          {t(
            'Dichiara il motore supportato e il tempo di preparazione in ms. Usa SHA-256 per ambiente, implementazione, protocollo e ricevute. Inserisci per ogni prova esito, token, ragionamento e tempo attivo in ms, incluse le verifiche.',
            'Declare runtime support and setup time in ms. Use SHA-256 for environment, implementation, protocol and receipts. Enter outcome, tokens, reasoning and active time in ms for each trial, including verification.',
          )}
        </p>
      </details>
      {error && (
        <p role="alert">
          {t('Controlla selezione, obiettivo e campo', 'Check selection, objective and field')} · {error}
        </p>
      )}
      {results && (
        <>
          <p role="status">
            {t(
              'Misure di sessione. La bozza riporta il digest dei confronti completi. Verifica le ricevute a parte.',
              'Session import. The draft includes the digest for complete pairs of panels. Verify receipts separately.',
            )}
          </p>
          {results.results.map((r) => (
            <Trial key={r.id} result={r} t={t} />
          ))}
        </>
      )}
      <h3>{t('03 · Conferma indipendente', '03 · Independent validation')}</h3>
      <p>
        {t('Minimo per questa selezione', 'Minimum for this selection')}{' '}
        <strong>{minimumSigns(rows.length)}</strong>{' '}
        {t(
          'domande nuove per gruppo. Il minimo teorico considera solo coppie favorevoli e il vincolo di copertura.',
          'fresh questions per panel. This floor assumes only favorable pairs and includes the coverage rule.',
        )}
      </p>
      <div className="gsActions">
        <button
          className="hmBtn"
          onClick={() =>
            saveJSON('gpqa-validation-draft-v2', results?.draft ?? validationDraft(rows, goal, reference))
          }
        >
          <Download />
          {t('Bozza di conferma', 'Validation draft')}
        </button>
        <button className="gsRefine" onClick={next}>
          {t('Conferma e replica', 'Validate and repeat')} →
        </button>
      </div>
      <p className="gsFoot">
        {t(
          'Le bozze richiedono dati del motore e una verifica separata. Nessun avvio o promozione automatica.',
          'Drafts require runtime details and separate review. No automatic launch or promotion.',
        )}
      </p>
    </div>
  )
}

export default function Selection({ lang, rows, ids, remove, back, next, baseline, setBase, goal, choose }) {
  const { t } = lang
  return (
    <div className="gsWorkspace">
      <section className="hmPanel gsChosen">
        <h2>
          {t('Selezione locale', 'Local selection')} · {ids.length}/300
        </h2>
        {rows.some((r) => !r.template) && (
          <label className="gsBase">
            {t('Riferimento per il catalogo', 'Catalog baseline')}
            <select value={baseline} onChange={(e) => setBase(e.target.value)}>
              <option value="Original">{t('Originale', 'Original')}</option>
              <option>H16.3</option>
            </select>
          </label>
        )}
        {!ids.length && (
          <p>
            {t(
              'Spunta le ipotesi o le proposte da confrontare.',
              'Check the hypotheses or proposals you want to compare.',
            )}
          </p>
        )}
        <div>
          {ids.map((id) => {
            const row = rows.find((r) => r.id === id)
            return (
              <div key={id}>
                <span>
                  <b>{id}</b> {row?.title[t('it', 'en')] ?? t('Non disponibile', 'Unavailable')}
                  <small>vs {row?.template?.reference ?? baseline}</small>
                </span>
                <button
                  className="hmBtn"
                  aria-label={t('Rimuovi ', 'Remove ') + id}
                  onClick={() => remove(id)}
                >
                  <X />
                </button>
              </div>
            )
          })}
        </div>
        <button className="hmBtn" onClick={back}>
          {t('Scegli ipotesi', 'Choose hypotheses')}
        </button>
      </section>
      {rows.some((r) => (r.template?.reference ?? baseline) === r.id) ? (
        <p role="alert">
          {t(
            'Il riferimento è tra le ipotesi selezionate. Cambia riferimento o rimuovilo dalla selezione.',
            'Baseline also selected. Switch baseline or remove it from the selection.',
          )}
        </p>
      ) : rows.length > 0 && rows.length === ids.length ? (
        <Protocol
          lang={lang}
          goal={goal}
          choose={choose}
          rows={rows}
          reference={baseline}
          key={JSON.stringify([baseline, ids])}
          next={next}
        />
      ) : null}
    </div>
  )
}
