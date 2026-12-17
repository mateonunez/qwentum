import { useState } from 'react'
import { ArrowRight, FileCheck2, FolderOpen, LockKeyhole, ShieldCheck } from 'lucide-react'
import { confirmationCost, confirmationPolicy as rule } from '../../research/screen/confirmation.js'
import { GPQA_EXPOSURE as history } from '../../research/screen/exposure.mjs'
import { policy } from '../../research/screen/evaluate.js'
import { transferNames } from '../transfer.js'
import { localRead } from '../unifiedView.js'
import { problem, reviewFile, reviewLabels, reviewReasons } from './confirmationReview.js'
import { clockRoster, family, phaseSize, study } from '../../research/screen/clockFamily.js'
import ClockRoster from './ClockRoster.jsx'
import './confirmationReview.css'

function ClockStudy({ lang, clock, error, refresh }) {
  const { t, fmt } = lang
  const [draft, change] = useState(null)
  if (error) return <section className="hmPanel cvReview">
    <p role="alert">{t('Impossibile verificare il piano di conferma sul Mac.', 'Cannot verify the confirmation plan on the Mac.')}</p>
    <button className="hmBtn" onClick={refresh}>{t('Riprova', 'Retry')}</button>
  </section>
  const initial = clock?.picked ?? (clock ? study.arms.slice(-1) : family.defaults)
  const ids = draft?.ids ?? initial
  const plan = ids.length ? clockRoster(ids) : {
    picked: [], controls: ['Original', 'Deadline'], variants: ['Original', 'Deadline'], trials: 0,
  }
  const budgets = Object.values(study.caps).map(n => fmt(n)).join(' / ')
  const labels = {
    prepared: t('Preparata · verifica indipendente richiesta', 'Prepared · independent audit required'),
    running: t('In esecuzione', 'Running'),
    preparing: t('Caricamento', 'Preparing'),
    complete: t('Completata', 'Complete'),
    stale: t('Aggiornamento mancante', 'Update overdue'),
    paused: t('In pausa', 'Paused'),
    power: t('Attesa alimentazione', 'Waiting for power'),
    storage: t('Spazio insufficiente', 'Low storage'),
    pressure: t('Memoria sotto pressione', 'Memory pressure'),
    loop: t('Ripetizione da verificare', 'Loop review required'),
    watchdog: t('Tempo massimo superato', 'Time limit reached'),
    review: t('Verifica richiesta', 'Review required'),
  }
  return (
    <section className="hmPanel cvReview cvClock" aria-labelledby="cv-clock">
      <div className="hmLine">
        <h2 id="cv-clock">
          <ShieldCheck />
          MMLU-Redux 2.0 · {fmt(2 * phaseSize)} {t('domande', 'questions')}
        </h2>
        <span role="status" className={clock?.state === 'complete' ? '' : 'cvPending'}>
          {draft ? t('Bozza', 'Draft')
            : clock
              ? (labels[clock.state] ?? t('Da verificare', 'Review required'))
              : t('Anteprima del protocollo', 'Protocol preview')}
        </span>
      </div>
      <p>{!clock || (clock.revision && clock.state === 'prepared') ? t(
        'Scegli quali risultati di GPQA verificare su domande nuove. Il salvataggio prepara il confronto senza avviarlo.',
        'Choose which GPQA findings to check on fresh questions. Saving prepares the comparison without starting it.',
      ) : t(
        'Selezione chiusa. Gli esiti delle due fasi vengono pubblicati insieme nella dashboard locale.',
        'Selection locked. Both phases are reported together on the local dashboard.',
      )}</p>
      <div className="cvDesign">
        <div>
          <span>Qwen4 · UD-IQ3_XXS · Metal {study.gpuLayers}</span>
          <strong>
            {clock && !draft ? fmt(clock.completed) + ' / ' : ''}
            {fmt(plan.trials)} {t('prove', 'trials')}
          </strong>
          <span>{plan.hours ? '≈ ' + Math.round(plan.hours) + ' h · ' + t('senza pause', 'excluding pauses') : '—'}</span>
        </div>
        <div>
          <span>{t('Validazione + replica', 'Validation + repeat')}</span>
          <strong>{phaseSize} + {phaseSize} {t('domande', 'questions')}</strong>
          <span>{study.eachPhasePerSubject} × {Object.keys(study.sources).length} {t('materie per fase', 'subjects per phase')}</span>
        </div>
        <div>
          <span>{t('Due budget per domanda', 'Two budgets per question')}</span>
          <strong>{budgets} {t('token', 'tokens')}</strong>
          <span>{t('Stesso prompt e seme per versione', 'Same prompt and seed across versions')}</span>
        </div>
      </div>
      <ClockRoster {...{lang, plan, clock, initial, draft, change, refresh}} />
      <details>
        <summary>{t('Controlli e criteri di conferma', 'Controls and confirmation criteria')}</summary>
        <p>{t(
          'Originale termina liberamente. Deadline riserva gli ultimi 32 token per chiusura e risposta. Fixed Clock usa una soglia per budget, stimata sui consumi GPQA della candidata. Ogni soglia interviene solo se il ragionamento è ancora aperto.',
          'Original finishes naturally. Deadline reserves 32 tokens for closing and answering. Fixed Clock uses one threshold per budget based on the candidate’s GPQA usage. Clocks intervene only while reasoning is open.',
        )}</p>
        <p>{t(
          'Per la velocità servono almeno il 10% di tempo e il 15% di token in meno, oltre a un vantaggio sulla soglia fissa a consumi comparabili. Per la qualità servono almeno due correzioni di errori espliciti e al massimo il 10% di tempo aggiuntivo.',
          'Speed requires at least 10% less time and 15% fewer tokens plus an advantage over a fixed clock at comparable cost. Quality requires at least two explicit fixes with at most 10% additional time.',
        )}</p>
        <p>{t(
          'Servono entrambi i budget e le due fasi senza perdere risposte corrette o introdurre nuovi errori, esiti non validi o incompleti. I risultati si aprono insieme con correzione di Holm. Prima di partire serve una verifica indipendente su usi precedenti e parafrasi.',
          'Both budgets and phases must pass without losing correct answers or introducing new wrong, invalid or unfinished answers. Results open together with Holm correction. An independent review of prior use and paraphrases is required before launch.',
        )}</p>
        <p>{t(
          'La stima usa i tempi di 31 domande GPQA, con Deadline stimata come Originale e ogni soglia fissa come la sua candidata. La durata reale può cambiare.',
          'Duration uses 31 previous GPQA questions. Deadline is estimated like Original and each fixed clock like its candidate. Actual duration can vary.',
        )}</p>
      </details>
      {!draft && clock?.report && <Results lang={lang} report={clock.report} />}
      <p>{t(
        'Puoi calibrare il budget di Originale separatamente. Per confrontare una variante sui compiti aperti servono anche una verifica di compatibilità e il via dell’operatore.',
        'You can calibrate the budget on Original separately. Comparing a variant on open-ended tasks also requires a compatibility check and operator approval.',
      )}</p>
      <a className="dbNext" href={'#home/official/plan' + t('/it', '/en')}>
        {t('Rivedi il piano dei benchmark ufficiali', 'Review the official benchmark plan')} <ArrowRight />
      </a>
    </section>
  )
}

function ClockBreakdown({ item, t, fmt }) {
  return (
    <details>
      <summary>
        {t(
          'Esiti e costi rispetto a Originale',
          'Outcomes and costs vs Original',
        )}
      </summary>
      {item.tests.map(
        ({ phase, lane, clock }) =>
          clock && (
            <div key={phase + lane} className="hmScroll" tabIndex={0}>
              <table>
                <caption>
                  {phase === 'repeat' ? t('Replica', 'Repeat') : t('Validazione', 'Validation')} ·{' '}
                  {fmt(rule.caps[lane])} tok
                  {clock.tokenGap != null && ' · Δ Fixed Clock / ' + item.id + ' ' + fmt(clock.tokenGap, 1) + '%'}
                </caption>
                <thead>
                  <tr>
                    {[
                      t('Versione', 'Version'),
                      t('Corrette', 'Correct'),
                      t('Errate', 'Wrong'),
                      t('Non valide', 'Invalid'),
                      t('Incomplete', 'Unfinished'),
                      t('Correzioni', 'Fixes'),
                      t('Da non valide', 'From invalid'),
                      t('Da incomplete', 'From unfinished'),
                      t('Perse', 'Lost'),
                      t('Ragionamento', 'Reasoning'),
                      t('Emessi', 'Emitted'),
                      t('Attivo (s)', 'Active (s)'),
                      t('Totale (s)', 'Total (s)'),
                    ].map((x) => (
                      <th scope="col" key={x}>
                        {x}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(clock.totals).map(([role, r]) => (
                    <tr key={role}>
                      <th scope="row">
                        {
                          {
                            reference: t('Originale', 'Original'),
                            deadline: 'Deadline',
                            control: item.control.replace(/^FixedClock-?/, 'Fixed Clock ').trim(),
                            candidate: item.id,
                          }[role]
                        }
                      </th>
                      {[
                        r.correct,
                        r.wrong,
                        r.invalid,
                        r.unfinished,
                        r.fixes,
                        r.fromInvalid,
                        r.fromUnfinished,
                        r.lost,
                        r.reasoning,
                        r.emitted,
                        r.activeMs / 1000,
                        r.ms / 1000,
                      ].map((x, j) => (
                        <td key={j}>{fmt(x, j >= 10 ? 1 : 0)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
      )}
    </details>
  )
}

function Workload({ lang: { t, fmt } }) {
  const [family, setFamily] = useState('2')
  const [measured, setMeasured] = useState('1')
  const valid =
    [family, measured].every((x) => Number.isSafeInteger(+x) && +x > 0) &&
    +measured <= +family &&
    +family <= rule.maxClaims
  const cost = valid && confirmationCost(+family, +measured)
  return (
    <details>
      <summary>{t('Stima il costo di una conferma', 'Estimate confirmation workload')}</summary>
      <div className="cvActions">
        <label>
          {t('Varianti nella famiglia', 'Variants in family')}
          <input
            type="number"
            min="1"
            max={rule.maxClaims}
            value={family}
            onChange={(e) => setFamily(e.target.value)}
          />
        </label>
        <label>
          {t('Varianti da misurare', 'Variants to measure')}
          <input
            type="number"
            min="1"
            max={family}
            value={measured}
            onChange={(e) => setMeasured(e.target.value)}
          />
        </label>
        <output>
          {cost
            ? fmt(cost.generations) + t(' generazioni', ' generations')
            : t(
                'Scegli da 1 a 300 varianti nella stessa famiglia.',
                'Choose 1 to 300 variants in the same family.',
              )}
        </output>
      </div>
      {cost && (
        <p>
          {t(
            'Scenario con due gruppi da 20 e due budget, senza riuso delle esecuzioni. Ogni confronto include riferimento e controllo. Con zero sconfitte, la prima soglia di Holm richiede almeno',
            'Two sets of 20 at two budgets with no shared runs. Each comparison includes a reference and control. With zero losses the first Holm threshold requires at least',
          )}{' '}
          <b>{cost.minWins}</b>{' '}
          {t(
            'vittorie in ogni confronto. Il calcolo include le ipotesi senza misure e non stima la potenza del test.',
            'wins per comparison. The calculation includes unmeasured hypotheses and does not estimate statistical power.',
          )}
        </p>
      )}
    </details>
  )
}

function Design({ lang: { t, fmt }, pool }) {
  const available =
    pool?.validation === rule.minGroups &&
    pool.repeat === rule.minGroups &&
    typeof pool.name === 'string' &&
    /^[a-f0-9]{64}$/.test(pool.selection)
  const budget =
    fmt(rule.caps.short) + ' ' + t('e', 'and') + ' ' + fmt(rule.caps.long) + t(' token', ' tokens')
  return (
    <section className="hmPanel cvReview" aria-labelledby="cv-design">
      <div className="hmLine">
        <h2 id="cv-design">
          <ShieldCheck />
          {t('Conferma indipendente', 'Independent confirmation')}
        </h2>
        <span className="cvPending">
          {available
            ? t('Selezione locale · da verificare', 'Local selection · audit pending')
            : t('Selezione locale non verificata', 'Local selection unverified')}
        </span>
      </div>
      <p>
        {t(
          'Le ' +
            history.screened +
            ' domande GPQA di screening sono già incluse nelle ' +
            history.usable +
            ' utilizzabili del set Extended. Restano ' +
            history.fresh +
            ' domande nuove in quel gruppo.',
          'The ' +
            history.screened +
            ' GPQA screening questions are part of the ' +
            history.usable +
            ' usable Extended items. That pool has ' +
            history.fresh +
            ' unseen questions left.',
        )}
      </p>
      <div className="cvDesign">
        <div>
          <span>{t('Fonte proposta', 'Proposed source')}</span>
          <strong>{available ? pool.name : 'MMLU-Redux 2.0'}</strong>
          <span>{t('Per fase, 10 di matematica e 10 di fisica', 'Per phase, 10 math and 10 physics')}</span>
        </div>
        <div>
          <span>01 · {t('Validazione', 'Validation')}</span>
          <strong>
            {rule.minGroups} {t('gruppi nuovi', 'new groups')}
          </strong>
          <span>{budget}</span>
        </div>
        <div>
          <span>02 · {t('Replica', 'Repeat')}</span>
          <strong>
            {rule.minGroups} {t('gruppi diversi', 'different groups')}
          </strong>
          <span>{budget}</span>
        </div>
      </div>
      <p>
        {t(
          'Prima delle misure controlla le parafrasi e gli usi precedenti, poi fissa ipotesi e controlli. Ogni fase usa le stesse domande ai due budget. I punteggi restano separati.',
          'Check for paraphrases and prior use before locking hypotheses and controls. Each phase uses the same questions at both budgets. Scores stay separate.',
        )}
      </p>
      <Workload lang={{ t, fmt }} />
      <details>
        <summary>
          {t('Criteri di decisione', 'Decision rules')} · v{rule.version}
        </summary>
        <p>
          {t(
            'Servono quattro confronti nativi completi contro riferimento e controllo. Una risposta corretta persa, una nuova risposta errata, non valida o incompleta, oppure un ciclo escludono la variante.',
            'All four native comparisons must cover the reference and the control. A lost correct answer, any new wrong, invalid or unfinished answer, or a loop rules out a variant.',
          )}
        </p>
        <ul>
          <li>
            {t('Velocità', 'Speed')} · ≥{policy.minTime}% {t('di tempo e', 'time saved and')} ≥
            {policy.minTokens}%{' '}
            {t(
              'di token totali e di ragionamento risparmiati sul riferimento.',
              'savings on both emitted and reasoning tokens against the reference.',
            )}
          </li>
          <li>
            {t('Qualità', 'Quality')} · ≥{policy.minFixes}{' '}
            {t('risposte errate corrette, con al massimo', 'wrong answers corrected, with at most')} +
            {policy.qualityTimeAllowance}% {t('di tempo sul riferimento.', 'time over the reference.')}
          </li>
          <li>
            {t('Equivalenza', 'Equivalence')} ·{' '}
            {t(
              'stessi token e arresto, risparmio di tempo sul riferimento',
              'same tokens and stop, time savings against the reference',
            )}{' '}
            ≥{policy.minTime}%.
          </li>
        </ul>
        <p>
          {t(
            'Si prende il valore p più alto fra i confronti e si applica Holm a tutta la famiglia registrata. Per passare alla revisione serve anche compatibilità con risposte aperte.',
            'The largest p-value across comparisons enters Holm correction for the entire registered family. Review also requires open-ended support.',
          )}{' '}
          α = {fmt(policy.alpha, 2)}.
        </p>
        {available && (
          <code>
            {t('Selezione', 'Selection')} · SHA-256 {pool.selection}
          </code>
        )}
      </details>
    </section>
  )
}

function Results({ lang: { t, fmt }, report }) {
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState('')
  const [basis, setBasis] = useState('main')
  const labels = reviewLabels(t)
  const reasons = reviewReasons(t)
  const goals = {
    quality: t('Qualità', 'Quality'),
    speed: t('Velocità', 'Speed'),
    exact: t('Equivalenza', 'Equivalence'),
  }
  const visible = report.results.filter((r) => !filter || r.outcome === filter)
  const item = visible.find((r) => r.id === selected) ?? visible[0]
  const percent = (value) => (value == null ? '—' : fmt(value, 1) + '%')
  const p = (value) => (value == null ? '—' : value.toPrecision(3).replace('.', t(',', '.')))
  return (
    <div className="cvResults">
      <div className="cvActions">
        <label>
          {t('Esito', 'Outcome')}
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">
              {t('Tutti', 'All')} · {report.familySize}
            </option>
            {Object.entries(labels).map(([outcome, label]) => {
              const count = report.results.filter((r) => r.outcome === outcome).length
              return (
                <option key={outcome} value={outcome} disabled={!count}>
                  {label} · {count}
                </option>
              )
            })}
          </select>
        </label>
        <label>
          {t('Variante', 'Variant')}
          <select value={item.id} onChange={(event) => setSelected(event.target.value)}>
            {visible.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} · {labels[r.outcome]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('Confronta con', 'Compare with')}
          <select value={basis} onChange={(event) => setBasis(event.target.value)}>
            <option value="main">
              {item.reference} · {t('Riferimento', 'Reference')}
            </option>
            <option value="versus">
              {item.control} · {t('Controllo', 'Control')}
            </option>
          </select>
        </label>
      </div>
      <div className="hmLine" aria-live="polite">
        <strong data-outcome={item.outcome}>
          {labels[item.outcome]} · {reasons[item.reason] ?? item.reason}
        </strong>
        <span>
          {goals[item.goal]} · Holm p {p(item.adjusted)}
        </span>
      </div>
      <p>
        {item.source} → {item.revision} ·{' '}
        {t('Gli esiti considerano entrambi i confronti.', 'Decisions account for both comparisons.')}
      </p>
      <div
        className="hmScroll"
        role="region"
        aria-label={t('Confronti abbinati', 'Paired comparisons')}
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th>{t('Fase', 'Phase')}</th>
              <th>{t('Coppie', 'Pairs')}</th>
              <th>{t('Corrette', 'Correct')}</th>
              <th>{t('Correzioni', 'Fixes')}</th>
              <th>{t('Perse', 'Lost')}</th>
              <th>{t('Nuove errate', 'New wrong')}</th>
              <th>{t('Nuove non valide', 'New invalid')}</th>
              <th>{t('Nuove incomplete', 'New unfinished')}</th>
              <th>{t('Tempo', 'Time')}</th>
              <th>{t('Token', 'Tokens')}</th>
              <th>{t('Ragionamento', 'Reasoning')}</th>
              <th>{t('Esiti', 'Findings')}</th>
            </tr>
          </thead>
          <tbody>
            {item.tests.map((test) => {
              const comparison = test[basis]
              return (
                <tr key={test.phase + test.lane}>
                  <th scope="row">
                    {test.phase === 'repeat' ? t('Replica', 'Repeat') : t('Validazione', 'Validation')} ·{' '}
                    {fmt(rule.caps[test.lane])}
                  </th>
                  <td>
                    {test.observed}/{test.expected}
                  </td>
                  <td>{comparison ? comparison.correct + '/' + comparison.n : '—'}</td>
                  <td>{comparison?.fixes ?? '—'}</td>
                  <td>{comparison?.lost ?? '—'}</td>
                  <td>{comparison?.newWrong ?? '—'}</td>
                  <td>{comparison?.newInvalid ?? '—'}</td>
                  <td>{comparison?.newUnfinished ?? '—'}</td>
                  <td>{percent(comparison?.time)}</td>
                  <td>{percent(comparison?.tokens)}</td>
                  <td>{percent(comparison?.reasoning)}</td>
                  <td>
                    {test.issues.map((issue) => reasons[issue] ?? issue).join(' · ') ||
                      t('Nessuna esclusione', 'No exclusion')}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Una correzione recupera una risposta esplicitamente errata. Le percentuali positive indicano risparmi rispetto alla versione selezionata.',
          'A fix recovers an explicitly wrong answer. Positive percentages indicate savings against the selected version.',
        )}
      </p>
      {item.tests.some((x) => x.clock) && <ClockBreakdown item={item} t={t} fmt={fmt} />}
      {item.review.length > 0 && (
        <strong>
          {t('Da valutare manualmente', 'For manual review')} ·{' '}
          {item.review.map((id) => transferNames[id]).join(' · ')}
        </strong>
      )}
    </div>
  )
}

export default function ReviewConfirmation({ lang, pool, clock, clockError, refresh }) {
  const { t } = lang
  const [locked, setLocked] = useState(null)
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  async function readLocal() {
    if (busy) return
    clear()
    setBusy(true)
    try {
      const { report: result } = await localRead('bench/confirmation-review')
      if (result) setReport(result)
      else setError(new Error('missing'))
    } catch {
      setError(new Error('local'))
    } finally {
      setBusy(false)
    }
  }
  function clear() {
    setReport(null)
    setError(null)
    setLocked(null)
  }
  async function load(event, evidence) {
    const file = event.target.files[0]
    if (!file || busy || (evidence && !locked)) return
    event.target.value = ''
    setBusy(true)
    setReport(null)
    setError(null)
    if (!evidence) setLocked(null)
    try {
      if (evidence) setReport(await reviewFile(file, locked))
      else setLocked(await reviewFile(file))
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <ClockStudy lang={lang} clock={clock} error={clockError} refresh={refresh} />
      <details className="cvReserve">
        <summary>
          {t(
            'Riserva separata · 40 domande e criteri generali',
            'Separate reserve · 40 questions and general criteria',
          )}
        </summary>
        <Design lang={lang} pool={pool} />
      </details>
      <section className="hmPanel cvReview" aria-labelledby="cv-local">
        <div className="hmLine">
          <h2 id="cv-local">
            <FileCheck2 />
            {t('Verifica locale', 'Local review')}
          </h2>
          <span>
            <LockKeyhole />
            {t('Solo locale', 'Local only')}
          </span>
        </div>
        <p>
          {t(
            'Scegli un piano v3 registrato e le misure abbinate. I file selezionati restano nel browser. Il calcolo è indipendente dal campione proposto e lascia ferme le prove.',
            'Select a preregistered v3 plan and paired measurements. Selected files stay in the browser. Review is independent of the proposed sample and starts no trials.',
          )}
        </p>
        <div className="cvActions" aria-busy={busy}>
          {import.meta.env.DEV && (
            <button className="hmBtn" disabled={busy} onClick={readLocal}>
              <FileCheck2 />
              {t('Leggi dal Mac', 'Read from Mac')}
            </button>
          )}
          {[false, true].map((evidence) => (
            <label key={String(evidence)} className="hmBtn cvOpen">
              <FolderOpen />
              {evidence ? t('2. Apri misure', '2. Open measurements') : t('1. Apri piano', '1. Open plan')}
              <input
                type="file"
                accept=".json,application/json"
                disabled={busy || (evidence && !locked)}
                onChange={(event) => load(event, evidence)}
              />
            </label>
          ))}
          {(locked || error || report) && (
            <button className="hmBtn" disabled={busy} onClick={clear}>
              {t('Svuota vista', 'Clear view')}
            </button>
          )}
        </div>
        {error && <p role="alert">{problem(error, t)}</p>}
        <div role="status">
          {busy && <p>{t('Verifica in corso…', 'Checking files…')}</p>}
          {report && !locked && (
            <p>
              {report.id} · {t('Verifica locale su Mac', 'Local review on Mac')}
              <code>SHA-256 {report.seal}</code>
              {t(
                'Controlla separatamente esposizioni e autenticità delle ricevute.',
                'Audit exposure and receipt authenticity separately.',
              )}
            </p>
          )}
          {locked && (
            <p>
              {locked.manifest.id} · {t('Varianti', 'Variants')} {locked.manifest.claims.length}
              {' · '}
              {t('Validazione', 'Validation')} {locked.manifest.validation.length}
              {' · '}
              {t('Replica', 'Repeat')} {locked.manifest.repeat.length}
              {report && ' · ' + t('Valutazione calcolata', 'Review calculated')}
              <code>SHA-256 {locked.seal}</code>
              {t(
                'Verifica a parte gli usi precedenti, le ricevute e la data di registrazione.',
                'Audit prior exposure, receipt authenticity and registration time separately.',
              )}
            </p>
          )}
        </div>
        {report && <Results lang={lang} report={report} />}
      </section>
    </>
  )
}
