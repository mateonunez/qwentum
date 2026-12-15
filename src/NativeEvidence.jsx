import { useState } from 'react'
import plan from '../research/screen/convergence-plan-v1.json' with { type: 'json' }
import replay from '../research/screen/semantic-convergence-v1.json' with { type: 'json' }
import { readNativeStudy } from '../research/screen/nativeStudy.js'
import './convergence-lab.css'

function list(rows) {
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

function Calibration({ t, data }) {
  const { r2, sensitivity } = data
  const n = r2.cloneAfterDraw.paired
  const arms = ['reset', plan.r2.clone, ...plan.r2.independentSeeds]
  const names = [t('Riavvio', 'Reset'), t('Allineato', 'Aligned'), ...plan.r2.independentSeeds]
  return (
    <div className="cvColumns">
      <div>
        <h3>{t('Quanto cambia una risposta forzata?', 'How sensitive is a forced answer?')}</h3>
        <p>
          {t(
            'Stessi prefissi, cache e distribuzione iniziale verificate. Dopo la chiusura confrontiamo il primo sorteggio del seme originale, quello allineato alla sequenza e tre semi indipendenti.',
            'Same prefixes, verified cache and initial distribution. After closure, compare the first draw of the original seed, the stream-aligned draw and three independent seeds.',
          )}
        </p>
        {list([
          [t('Primo token diverso', 'First token changed'), r2.cloneAfterDraw.changedFirst + '/' + n],
          [t('Esito diverso', 'Grade changed'), r2.cloneAfterDraw.changedStatus + '/' + n],
          [t('Esito stabile in 5 condizioni', 'Same grade across 5 conditions'), r2.stableStatus + '/' + n],
        ])}
        <table>
          <caption>{t('Rami di massimo 8 token', 'Branches capped at 8 tokens')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('Estrazione', 'Draw')}</th>
              <th scope="col">{t('Corrette', 'Correct')}</th>
              <th scope="col">{t('Errate', 'Wrong')}</th>
              <th scope="col">{t('Non valide', 'Invalid')}</th>
              <th scope="col">{t('Incomplete', 'Unfinished')}</th>
            </tr>
          </thead>
          <tbody>
            {arms.map((arm, i) => (
              <tr key={arm}>
                <th scope="row">{names[i]}</th>
                {['correct', 'wrong', 'invalid', 'unfinished'].map((k) => (
                  <td key={k}>{r2.outcomes[arm][k]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <h3>{t('I punti scelti in precedenza reggono?', 'Do the original targets hold up?')}</h3>
        <p>
          {t(
            'Ogni programma aveva cinque punti scelti perché corretti al riavvio. Il sesto caso non prevedeva una chiusura. Qui manteniamo gli stessi punti e cambiamo solo il campionamento.',
            'Each schedule had five targets selected for correct answers on reset. The sixth case had no stop. Here only the sampling changes at those same targets.',
          )}
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('Obiettivi', 'Targets')}</th>
              <th scope="col">{names[0]}</th>
              <th scope="col">{names[1]}</th>
              <th scope="col">{t('Sempre corrette', 'Always correct')}</th>
            </tr>
          </thead>
          <tbody>
            {['H16', 'H37', 'H31'].map((k) => {
              const r = sensitivity.schedules[k]
              return (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  <td>
                    {r.outcomes.reset.correct}/{r.selected}
                  </td>
                  <td>
                    {r.outcomes[plan.r2.clone].correct}/{r.selected}
                  </td>
                  <td>
                    {r.agreement.at(-1)}/{r.selected}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="cvNote">
          {t(
            'H16.2, H16.3 e H29 condividono gli obiettivi di H16. I 35 prefissi provengono da sei domande di sviluppo. Le risposte GPQA mantengono i voti originali.',
            'H16.2, H16.3 and H29 share H16 targets. The 35 prefixes come from six development questions. GPQA answers retain their original grades.',
          )}
        </p>
      </div>
    </div>
  )
}

function Pilot({ t, fmt, data }) {
  const p = data.P118
  const [name, select] = useState('freeze')
  const rule = p.policies[name]
  const labels = {
    freeze: 'Semantic Freeze',
    quiet: t('Senza moto ortogonale', 'No orthogonal term'),
    random: t('Piano casuale', 'Random plane'),
    time: t('Solo tempo', 'Time only'),
    confidence: t('Sicurezza', 'Confidence'),
    margin: t('Margine', 'Margin'),
  }
  const n = plan.pilot.seeds.length * p.groups
  const ratio = (value, total) => (total ? value + '/' + total : '—')
  return (
    <>
      <p>
        {t(
          'Sei domande già esplorate, tre semi per domanda. Si valuta la prima uscita proposta. Se la regola si astiene, conta la risposta di Originale.',
          'Six previously explored prompts, three seeds each. Evaluate the first proposed exit. If the rule abstains, retain the original answer.',
        )}{' '}
        {p.reached}/{p.reached + p.missing} {t('rami raggiunti.', 'branches reached.')}
      </p>
      <p className="cvNote">
        <strong>{t('Fuori dal piano.', 'Held out of the campaign.')}</strong>{' '}
        {t(
          `Corrette diventate errate con Semantic Freeze · ${data.earlyTransitions.correct.wrong}. Togliendo il termine ortogonale restano identiche ${p.sameWithoutMotion}/${n} decisioni.`,
          `Correct answers turned wrong by Semantic Freeze · ${data.earlyTransitions.correct.wrong}. Removing the orthogonal term preserves ${p.sameWithoutMotion}/${n} decisions.`,
        )}
      </p>
      <div className="fwPills" role="group" aria-label={t('Confronto', 'Comparison')}>
        {Object.entries(labels).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={name === k} onClick={() => select(k)}>
            {label}
          </button>
        ))}
      </div>
      {!rule ? (
        <p role="status">{t('Copertura non confrontabile.', 'Coverage could not be matched.')}</p>
      ) : (
        <div className="cvColumns" aria-live="polite">
          <div>
            <h3>
              {t('Tutti gli esiti', 'All outcomes')} · {n}
            </h3>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t('Misura', 'Measure')}</th>
                  <th scope="col">{t('Originale', 'Original')}</th>
                  <th scope="col">{labels[name]}</th>
                </tr>
              </thead>
              <tbody>
                {[
                  [t('Corrette', 'Correct'), p.original.correct, rule.pairs.correct],
                  [t('Errate', 'Wrong'), p.original.wrong, rule.pairs.wrong],
                  [t('Non valide', 'Invalid'), p.original.invalid, rule.pairs.invalid],
                  [t('Incomplete', 'Unfinished'), p.original.unfinished, rule.pairs.unfinished],
                  [t('Ragionamento', 'Reasoning'), p.reasoning, p.reasoning - rule.savedReasoning],
                  [t('Token emessi', 'Tokens emitted'), p.emitted, p.emitted - rule.savedEmitted],
                ].map(([label, a, b]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{fmt(a, 0)}</td>
                    <td>{fmt(b, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list([
              [
                t('Guadagni / perdite', 'Gains / losses'),
                rule.pairs.strictGained + ' / ' + rule.pairs.strictLost,
              ],
              ...(name === 'freeze'
                ? [
                    [t('Da errata a corretta', 'Wrong to correct'), data.earlyTransitions.wrong.correct],
                    [
                      t('Da incompleta a corretta', 'Unfinished to correct'),
                      data.earlyTransitions.unfinished.correct,
                    ],
                  ]
                : []),
              [
                t('Token risparmiati', 'Emitted savings'),
                fmt((100 * rule.savedEmitted) / p.emitted, 1) + '%',
              ],
              [
                t('Senza la domanda di maggior risparmio', 'Excluding the largest saving'),
                fmt(rule.withoutBest, 0) + ' tok',
              ],
            ])}
          </div>
          <div>
            <h3>
              {t('Solo uscite anticipate', 'Early exits only')} · {rule.triggered?.all ?? 0}/{n}
            </h3>
            {rule.triggered ? (
              list([
                [
                  t('Stessa opzione se Originale era corretto', 'Agreement when Original was correct'),
                  ratio(rule.triggered.correctAgreement, rule.triggered.originalCorrect),
                ],
                [t('Scelta corretta', 'Correct option'), rule.triggered.semanticCorrect],
                [t('Scelta errata', 'Wrong option'), rule.triggered.semanticWrong],
                [t('Scelta non determinabile', 'Unknown option'), rule.triggered.unknown],
                [t('Stessa scelta errata', 'Same wrong option'), rule.triggered.stableWrong],
                [
                  t('Errori risolti proseguendo', 'Errors fixed by continuing'),
                  rule.triggered.rescuedByContinuing,
                ],
              ])
            ) : (
              <p>{t('Nessuna uscita anticipata.', 'No early exits.')}</p>
            )}
            <p>
              {t(
                'Contano solo le scelte esplicite e univoche. Tempo, sicurezza e margine sono controlli retrospettivi a pari copertura.',
                'Only explicit, unambiguous options count. Time, confidence and margin are retrospective controls at matched coverage.',
              )}
            </p>
            <p className="cvNote">
              {t(
                'Conta anche quanto costa decidere. Il tempo impiegato per raccogliere tutti i rami non misura la velocità della regola in esecuzione.',
                'Decisions have a cost. Collecting all branches does not measure the runtime of the deployed rule.',
              )}
            </p>
          </div>
        </div>
      )}
    </>
  )
}

function Exact({ t, fmt, data }) {
  const x = data.P117
  const { text, signs } = x.controls
  const sameFork =
    text.fork?.tieBeforeDifference === false &&
    signs.fork?.tieBeforeDifference === false &&
    text.fork.checks === signs.fork.checks &&
    text.firstDifference === signs.firstDifference
  return (
    <div className="cvColumns">
      <div>
        <h3>{t('Stessa sequenza fino alla fine?', 'Same sequence through termination?')}</h3>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('Metodo', 'Method')}</th>
              <th scope="col">Token</th>
              <th scope="col">{t('Primo scarto¹', 'First difference¹')}</th>
              <th scope="col">{t('Secondi', 'Seconds')}</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['serial', t('Seriale', 'Serial')],
              ['text', t('Testo', 'Text')],
              ['signs', t('Segni', 'Signs')],
              ['repeat', t('Replica seriale', 'Serial repeat')],
            ].map(([k, label]) => {
              const row = x.controls[k]
              return (
                <tr key={k}>
                  <th scope="row">{label}</th>
                  <td>{fmt(row.count, 0)}</td>
                  <td>{k === 'serial' ? '—' : (row.firstDifference ?? t('Identica', 'Identical'))}</td>
                  <td>{fmt(row.seconds, 1)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p>
          {t(
            '¹ Posizione del primo token diverso, partendo da zero.',
            '¹ Zero-based index of the first differing token.',
          )}
        </p>
        {sameFork && (
          <p>
            {t(
              `Nei primi ${text.fork.checks} controlli c’era una sola continuazione candidata. Lo scarto precede la prima scelta possibile tramite i segni.`,
              `The first ${text.fork.checks} checks each had a single continuation candidate. Divergence precedes the first possible sign tie-break.`,
            )}
          </p>
        )}
      </div>
      <div>
        <h3>{t('Costo della verifica', 'Verification cost')}</h3>
        {list(
          ['text', 'signs'].map((k, i) => {
            const hist = x.controls[k].histogram
            return [
              i
                ? t('Segni · zero accettati', 'Signs · none accepted')
                : t('Testo · zero accettati', 'Text · none accepted'),
              hist[0] + ' / ' + hist.reduce((a, b) => a + b, 0),
            ]
          }),
        )}
        <p>
          {t(
            'Una domanda di sviluppo, un seme. Tempi dal caricamento del prompt alla fine, incluse copie, verifiche e ripristini. L’avvio del modello è escluso.',
            'One development prompt and one seed. Time from prompt processing through termination includes copies, verification and rollback. Model startup is excluded.',
          )}
        </p>
        <p className="cvNote">
          {x.parity
            ? t(
                'Sequenza preservata in questo caso. Servono nuovi gruppi e una replica indipendente.',
                'Sequence preserved on this case. New groups and an independent repeat are required.',
              )
            : t(
                'La sequenza diverge. Il metodo non supera il requisito di decodifica esatta. I tempi riguardano percorsi diversi.',
                'Sequences diverge. The method fails the exact decoding requirement. Timings cover different paths.',
              )}
        </p>
      </div>
    </div>
  )
}

export default function NativeEvidence({ id, t, fmt, report }) {
  const [calibration, setCalibration] = useState(false)
  const data = readNativeStudy(report, plan, replay.plan)
  if (!data)
    return (
      <p role="alert">
        {t('Evidenza nativa incompleta o incoerente.', 'Incomplete or inconsistent native evidence.')}
      </p>
    )
  const Panel = id === 'P117' ? Exact : calibration ? Calibration : Pilot
  return (
    <section className="fwPanel cvLab cvNative">
      <div className="fwLine">
        <h2>
          {t('Test nativo', 'Native test')} · {id}
        </h2>
        {id === 'P118' && (
          <div role="group" className="fwPills" aria-label={t('Misure native', 'Native measurements')}>
            <button type="button" aria-pressed={!calibration} onClick={() => setCalibration(false)}>
              {t('Risposte complete', 'Full answers')}
            </button>
            <button type="button" aria-pressed={calibration} onClick={() => setCalibration(true)}>
              {t('Calibrazione r2', 'Calibration r2')}
            </button>
          </div>
        )}
      </div>
      <p className="cvMeta">
        UD-IQ3_XXS · llama.cpp · {t('Sviluppo · Fuori classifica', 'Development · Unranked')}
      </p>
      <Panel t={t} fmt={fmt} data={data} />
    </section>
  )
}
