import { useState } from 'react'
import { futureTrials } from '../research/screen/futureProposals.js'
import plan from '../research/screen/convergence-plan-v1.json' with { type: 'json' }
import report from '../research/screen/semantic-convergence-v1.json' with { type: 'json' }
import audit from '../research/screen/ud-draw-audit-v1.json' with { type: 'json' }
import { readConvergence } from '../research/screen/convergence.js'
import './convergence-lab.css'

const study = readConvergence(plan, report)

function Picker({ label, items, active, select }) {
  return (
    <div className="fwPills" role="group" aria-label={label}>
      {items.map(([id, text]) => (
        <button type="button" aria-pressed={id === active} onClick={() => select(id)} key={id}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Cells({ rows }) {
  return (
    <dl className="cvCells">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function Shadow({ t }) {
  const [mode, setMode] = useState('freeze')
  const labels = {
    freeze: 'Semantic Freeze',
    quiet: t('Senza moto ortogonale', 'No orthogonal term'),
    random: t('Piano casuale', 'Random plane'),
  }
  return (
    <div className="cvColumns">
      <div>
        <h3>{t('Dove proporrebbe di fermarsi?', 'Where would it stop?')}</h3>
        <p>
          {t(
            'Due finestre precedenti di 16 token. La regola richiede che la scelta resti stabile mentre lo stato cambia in altre direzioni.',
            'Two preceding windows of 16 tokens. The rule looks for a steady choice while the state moves in other directions.',
          )}
        </p>
        <Picker items={Object.entries(labels)} label={t('Regola', 'Rule')} active={mode} select={setMode} />
        <div className="cvWindows">
          {study.shadow.map((r) => (
            <div key={r.t}>
              <small>{r.t} tok</small>
              <b>
                {r[mode]}/{r.observed}
              </b>
              <div aria-hidden="true">
                {Array.from({ length: r.observed }, (_, n) => (
                  <i key={n} data-hit={n < r[mode]} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p aria-live="polite">
          <strong>
            {t('Prime uscite', 'First exits')} · {study.policies[mode].exits}/{plan.pilot.groups}
          </strong>{' '}
          ·{' '}
          {t(
            'I conteggi sopra includono tutte le attivazioni. Si userebbe solo la prima per domanda.',
            'The counts above include every trigger. Only the first per prompt would apply.',
          )}
        </p>
        <p>
          {t(
            'Il piano delle opzioni ha rango 3. I punteggi letti prima della chiusura sono un indicatore da verificare.',
            'The option plane has rank 3. Its scores before closure are a proxy that still needs testing.',
          )}
        </p>
      </div>
      <div>
        <h3>{t('Quante decisioni cambiano?', 'How many decisions differ?')}</h3>
        <p>
          {t(
            'Confronto con Semantic Freeze, contando anche le astensioni e i cambi di tempo.',
            'Compared with Semantic Freeze, including abstentions and changes in exit time.',
          )}
        </p>
        <Cells
          rows={Object.entries({
            ...labels,
            time: t('Solo tempo', 'Time only'),
            confidence: t('Sicurezza', 'Confidence'),
            margin: t('Margine', 'Margin'),
          })
            .slice(1)
            .map(([k, name]) => [name, study.policies[k].differences + '/' + plan.pilot.groups])}
        />
        <p>
          {t(
            'Tempo, sicurezza e margine selezionano a posteriori lo stesso numero di casi a ogni passo. Una scelta diversa non implica una risposta migliore.',
            'Time, confidence and margin match the count at each step retrospectively. Different decisions need not mean better answers.',
          )}
        </p>
        {study.same && (
          <p className="cvNote">
            {t(
              'Togliere il termine ortogonale lascia invariate tutte le uscite. Per ora teniamo la regola più semplice come riferimento.',
              'Removing the orthogonal term leaves every exit unchanged. Keep the simpler rule as the reference for now.',
            )}
          </p>
        )}
      </div>
    </div>
  )
}

function Calibration({ t }) {
  const c = study.calibration
  return (
    <div className="cvColumns">
      <div>
        <h3>{t('Calibrazione originale · r1', 'Original calibration · r1')}</h3>
        <p>
          {t(
            'Le etichette sono quelle storiche di r1. Escludiamo dal calcolo ogni stato e obiettivo successivo alla prima sostituzione.',
            'Labels are from r1. This analysis masks every state and target after the first token substitution.',
          )}
        </p>
        <Cells
          rows={[
            [t('Prefissi utilizzabili', 'Supported prefixes'), c.supported + '/' + (c.supported + c.missing)],
            [t('Stati esclusi', 'Excluded states'), c.excludedStates],
            [
              t('Corrette in tutti e sei i punti', 'Correct at all six points'),
              c.stable + '/' + plan.pilot.groups,
            ],
            [
              t('Primo token sensibile alla sequenza casuale', 'First token sensitive to draw order'),
              '≥' + audit.fixed.bound + '/' + audit.fixed.direct,
            ],
            [
              t('Parità di cache e campionatore', 'Cache and sampler parity'),
              t('Da verificare', 'Unverified'),
            ],
          ]}
        />
        <p>
          {t(
            'La stima riguarda il primo token a punteggi fissi. Apri Calibrazione r2 nella prova nativa per vedere gli esiti misurati.',
            'The estimate concerns the first token at fixed logits. Open Calibration r2 in the native test to see measured outcomes.',
          )}
        </p>
        {c.stable === 0 && (
          <p className="cvNote">
            {t(
              'H37 richiede sei risposte corrette sulla stessa domanda per anticipare la chiusura. A D3 manca il sesto punto valido. Con questi dati non possiamo ricostruire quel criterio.',
              'H37 needs six correct answers on one prompt to move its stop earlier. D3 lacks a supported sixth point. The current data cannot reproduce that selection.',
            )}
          </p>
        )}
      </div>
      <div>
        <h3>{t('Protocollo di verifica originario', 'Original verification protocol')}</h3>
        <ol>
          <li>
            {t(
              'Verificare il ripristino sui prefissi originali. Confrontare riavvio, clone dopo l’estrazione e tre semi indipendenti. Massimo otto token per ramo diagnostico.',
              'Verify restoration on the original prefixes. Compare reset, post-draw clone and three independent seeds. Cap each diagnostic branch at eight tokens.',
            )}
          </li>
          <li>
            {t(
              `Misurare ${study.natural} risposte naturali e fino a ${study.ceiling} rami completi su sei domande. Ogni percorso condivide il limite di ${plan.pilot.cap} token con il suo prefisso.`,
              `Measure ${study.natural} natural answers and up to ${study.ceiling} full branches on six prompts. Every path shares its ${plan.pilot.cap}-token cap with its prefix.`,
            )}
          </li>
          <li>
            {t(
              'Su nuovi gruppi distinguere accordo, correttezza, validità del formato e costo totale. Ripetere su un altro gruppo indipendente.',
              'On new groups separate agreement, correctness, format and full cost. Repeat on another independent group.',
            )}
          </li>
        </ol>
        <p className="cvNote">
          {t(
            'La calibrazione riguarda H16, H29, H37 e H31. I voti delle generazioni GPQA restano quelli osservati.',
            'Calibration affects H16, H29, H37 and H31. Generated GPQA grades stay as recorded.',
          )}
        </p>
      </div>
    </div>
  )
}

function H2({ t, fmt }) {
  const [index, setIndex] = useState(0)
  const { paired: p, planned } = study.panels[index]
  const label = t('Originale', 'Original')
  const ratio = (value, total) => (total ? value + '/' + total : '—')
  const rows = [
    ['correct', t('Corrette', 'Correct')],
    ['wrong', t('Errate', 'Wrong')],
    ['invalid', t('Non valide', 'Invalid')],
    ['unfinished', t('Incomplete', 'Unfinished')],
    ['reasoning', t('Ragionamento', 'Reasoning')],
    ['emitted', t('Token totali', 'Emitted tokens')],
    ['activeSeconds', t('Tempo attivo (s)', 'Active time (s)')],
  ]
  return (
    <>
      <div className="fwLine">
        <h3>
          {t('Originale e H2 · generazioni GPQA già osservate', 'Original and H2 · exposed GPQA generations')}
        </h3>
        <Picker
          items={[
            [0, t('Breve', 'Short')],
            [1, t('Esteso', 'Long')],
          ]}
          active={index}
          label="GPQA"
          select={setIndex}
        />
      </div>
      {!p ? (
        <p>{t('Nessuna coppia disponibile.', 'No paired observations.')}</p>
      ) : (
        <div className="cvColumns">
          <div>
            <p>
              {t(
                `${p.n}/${planned} coppie registrate. H2 modifica i pesi e può cambiare il percorso. I tempi risentono del carico della macchina.`,
                `${p.n}/${planned} recorded pairs. H2 edits weights and can change the trajectory. Machine load affects timing.`,
              )}
            </p>
            <table>
              <thead>
                <tr>
                  <th>{t('Misura', 'Measure')}</th>
                  <th>{label}</th>
                  <th>H2</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([k, name]) => (
                  <tr key={k}>
                    <th scope="row">{name}</th>
                    {[p.original, p.h2].map((o, i) => (
                      <td key={i}>{fmt(o[k], k === 'activeSeconds' ? 1 : 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              {t(
                'Questi risultati riguardano H2 su GPQA. P118 usa domande di sviluppo separate.',
                'These are GPQA results for H2. P118 uses separate development prompts.',
              )}
            </p>
          </div>
          <div>
            <Cells
              rows={[
                [
                  t('Stessa opzione corretta', 'Same correct option'),
                  ratio(p.sameCorrect, p.original.correct),
                ],
                [t('Stessa opzione errata', 'Same wrong option'), ratio(p.sameWrong, p.original.wrong)],
                [t('Da errata a corretta', 'Wrong to correct'), p.wrongToCorrect],
                [t('Da incompleta a corretta', 'Unfinished to correct'), p.unfinishedToCorrect],
                [t('Da non valida a corretta', 'Invalid to correct'), p.invalidToCorrect],
                [t('Nuove corrette / perse', 'Gains / losses'), p.gain + ' / ' + p.loss],
                [
                  t(
                    'Uscite anticipate con prefisso identico non vuoto',
                    'Earlier closes with identical nonempty prefix',
                  ),
                  ratio(p.commonNonempty, p.earlier),
                ],
              ]}
            />
            <p>
              {t(
                'Token risparmiati in esempi già esaminati. I valori negativi indicano un costo aggiuntivo.',
                'Tokens saved in previously inspected examples. Negative values mean extra cost.',
              )}
            </p>
            <table>
              <thead>
                <tr>
                  <th>GPQA</th>
                  <th>{t('Ragionamento', 'Reasoning')}</th>
                  <th>{t('Totali', 'Total')}</th>
                </tr>
              </thead>
              <tbody>
                {p.examples.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{x.id}</th>
                    <td>{x.savedReasoning}</td>
                    <td>{x.savedEmitted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {p.examples.some((x) => x.id === 'E49') && (
              <p className="cvNote">
                {t(
                  'E49 passa da corretta a non valida. Un ragionamento più corto può produrre una risposta più lunga.',
                  'E49 goes from correct to invalid. Less reasoning can still produce more output.',
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function Decisions({ t, lang }) {
  const rows = plan.ledger.ordered.map((code) => {
    if (code === 'UD-DRAW-AUDIT.r1')
      return [
        code,
        t('Conservata', 'Preserved'),
        t(
          'r2 verifica i prefissi e misura la sensibilità al campionamento. Ricalibrare prima di stimare nuovi pesi.',
          'r2 verifies prefixes and measures sampling sensitivity. Recalibrate before fitting new weights.',
        ),
      ]
    if (code === 'R108')
      return [
        code,
        t('Scartata', 'Retired'),
        t(
          'La soglia perde risposte corrette. Riaprire con uscite verificate su prefissi identici.',
          'The cutoff loses correct answers. Reopen with verified exits on identical prefixes.',
        ),
        '#hypotheses/R108/' + lang,
      ]
    if (code === 'H2')
      return [
        code,
        t('Riferimento', 'Reference'),
        t(
          'Conservare errori e risposte invalide nel confronto. Serve una replica indipendente.',
          'Keep wrong and invalid outcomes in the comparison. Independent replication required.',
        ),
        '#home/ud-all/' + lang,
      ]
    if (code === 'P117.v1' || code === 'P118.v1')
      return [
        code,
        t('Separata', 'Isolated'),
        code === 'P117.v1'
          ? t('Isolare la divergenza della verifica in blocco prima di cambiare il selettore.', 'Isolate batched verification drift before changing the selector.')
          : t('Provare una nuova regola su domande inedite, senza perdite e con misure di tempo.', 'Test a new rule on fresh prompts with zero losses and timed execution.'),
        '#lab/future/' + code.split('.')[0] + '/' + lang,
      ]
    const p = futureTrials.find((x) => x.revision === code)
    if (!p) return [code, '—', t('Revisione non disponibile', 'Revision unavailable')]
    return [
      code,
      p.verdict === 'drop'
        ? t('Scartata', 'Retired')
        : ['P111', 'P114', 'P115', 'P117'].includes(p.id)
          ? t('Separata', 'Isolated')
          : t('In attesa', 'On hold'),
      t(...p.reopen),
      '#lab/future/' + p.id + '/' + lang,
    ]
  })
  return (
    <>
      <p>
        {t(
          'Decisioni e criteri per riaprire lo studio. Tutti i dati sono esplorativi. P117 richiede una sequenza identica, P118 valuta la qualità dopo la chiusura anticipata.',
          'Decisions and reopening criteria. All evidence is exploratory. P117 requires an identical sequence. P118 tests quality after an early stop.',
        )}
      </p>
      <div className="cvDecisions">
        {rows.map(([code, status, reason, href]) => (
          <div key={code}>
            {href ? <a href={href}>{code} ↗</a> : <span>{code}</span>}
            <b>{status}</b>
            <span>{reason}</span>
          </div>
        ))}
      </div>
    </>
  )
}

export default function ConvergenceLab(props) {
  const { t } = props
  const [tab, select] = useState(0)
  if (!study)
    return <p role="alert">{t('Dati incompleti o incoerenti.', 'Incomplete or inconsistent evidence.')}</p>
  const Panel = [Shadow, Calibration, H2, Decisions][tab]
  return (
    <section className="fwPanel cvLab">
      <div className="fwLine">
        <h2>{t('Convergenza semantica', 'Semantic Convergence')}</h2>
        <Picker
          active={tab}
          select={select}
          label="P118"
          items={[
            [0, t('Prima uscita', 'First exit')],
            [1, t('Calibrazione', 'Calibration')],
            [2, 'H2 · GPQA'],
            [3, t('Decisioni', 'Decisions')],
          ]}
        />
      </div>
      <p className="cvMeta">
        {t(
          'Replay iniziale · Sei prefissi · Prima dello studio nativo',
          'Initial replay · Six prefixes · Before native testing',
        )}
      </p>
      <Panel {...props} />
    </section>
  )
}
