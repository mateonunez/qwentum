import { useState } from 'react'
import { ArrowRight, ArrowUpRight, FlaskConical, Gauge } from 'lucide-react'
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import rules from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }
import { armNames } from './variants.js'
import { useRun } from './useRun.js'
import { previousScreen, futureScreen, routingReview, screeningLimits, selectionReceipt } from './screenReview.js'
import { useDivergence } from './useDivergence.js'
import { suiteKind } from './benchWorkspace.js'
import { candidates, compareDivergence } from '../../research/screen/firstDivergence.js'
import replay from '../../research/screen/first-divergence-v1.json' with { type: 'json' }
import { informativeCeiling } from '../../research/screen/prefixMatched.js'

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

function RoutingReview({ lang: { t, fmt }, supplements }) {
  const pct = n => Number.isFinite(n) ? fmt(n * 100, 1) + '%' : '—'
  const reports = candidates.map(id => [id, compareDivergence(replay,id,'all')])
  const comparisons = future.lanes.map(({suite}) => [suite, compareDivergence(replay, 'H16.3', suite)])
  const labels = { reasoning:t('Ragionamento','Reasoning'), generated:t('Token totali','Total tokens'),
    active:t('Tempo attivo','Active time') }
  return <section className="hmPanel dbSection dbRouting">
    <div className="hmLine">
      <h2><FlaskConical />P119 · {t('Prima divergenza','First divergence')}</h2>
      <a href={'#home/ud-future-short' + t('/it','/en')}>{t('Classifica di Breve','Short ranking')} <ArrowRight /></a>
    </div>
    <p>{t('P119 usa H16.3 solo se chiude il ragionamento alla prima differenza con Originale. Controlliamo la scelta e tutti i token fino alla fine.',
      'P119 uses H16.3 only if it closes reasoning at the first difference from Original. We check the decision and every token through termination.')}</p>
    <div className="dbArms">
      {future.lanes.map(({suite,ids}) => {
        const r = routingReview(supplements.find(p => p.suite === suite))
        return <div key={suite}>
          <div><strong>{suiteKind(suite,t)}</strong>
            <span className="dbBadge" data-state={r ? 'screen' : 'hold'}>
              {r ? t('Nativo · esplorativo','Native · exploratory') : t('In attesa di dati completi','Awaiting complete data')}
            </span>
          </div>
          {r ? <>
            <dl>{[[t('Corrette','Correct'),r.candidate.solved + '/' + ids.length],
              [t('Originale','Original'),r.original.solved + '/' + ids.length],
              [t('Perse','Lost'),r.lost],[t('Nuove errate','New wrong'),r.newWrong]].map(([label,n]) =>
                <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}</dl>
            <p>{t('Recuperi da errata / limite / formato', 'Recoveries from wrong / limit / format')}
              {' · '}<b>{r.fixed} / {r.recoveredLimit} / {r.recoveredInvalid}</b></p>
            <p>{t('Risparmi vs Originale e soglie di riferimento', 'Savings vs Original and reference thresholds')}</p>
            {r.costs.map(c => <div key={c.field} className="dbSaving">
              <span>{labels[c.field]}</span>
              <b>{pct(c.saving)} / ≥{pct(c.threshold)}</b>
            </div>)}
            {r.repeated != null && <p>{t('Chiusure multiple nel gruppo P112','Multiple closes in P112')} · {r.repeated}/{r.mainCount}</p>}
          </> : <p>{suite === 'gpqa-long'
            ? t('Esteso non misurato in questo gruppo. Le nuove prove sono nello screening attuale.',
                'Long was not measured in this group. New trials are tracked in the current screen.')
            : t('Servono 11 prove verificate sulla stessa serie di domande.', 'Requires 11 verified trials on the same questions.')}</p>}
        </div>
      })}
    </div>
    <p>{t('H29 misura il costo di una chiusura più rapida. Prima di Math e Coding, ricontrollare P119 su domande nuove contro H16.3, H16.2 e una regola che decide allo stesso punto. Nessun trasferimento automatico.',
      'H29 measures the cost of closing earlier. Before Math and Coding, recheck P119 on fresh questions against H16.3, H16.2 and a timing-matched rule. No automatic transfer.')}</p>
    {comparisons.every(([,report]) => report) && <details>
      <summary>{t('Quanto cambia rispetto a usare sempre H16.3? · Replay','What changes versus always using H16.3? · Replay')}</summary>
      <p>{t('Stesse sequenze storiche. Il replay ricostruisce le risposte e conta i token. Il costo della scelta richiede una misura nativa.',
        'Same archived sequences. Replay reconstructs answers and counts tokens. Routing cost requires native measurement.')}</p>
      <div className="hmScroll" tabIndex={0} role="region" aria-label={t('Replay per gruppo','Replay by panel')}>
        <table>
          <thead><tr>{[t('Gruppo','Panel'), t('Versione','Version'), t('Corrette','Correct'), t('Errate','Wrong'),
            t('Non valide','Invalid'), t('Incomplete','Unfinished'), t('Token totali','Total tokens')].map(label =>
              <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{comparisons.flatMap(([suite, report]) =>
            [['H16.3',report.edited], ['P119',report.replay]].map(([id,row]) =>
              <tr key={suite + id}><th scope="row">{suiteKind(suite,t)}</th><td>{id}</td>
                <td>{row.correct}/{report.n}</td><td>{row.wrong}</td><td>{row.invalid}</td>
                <td>{row.unfinished}</td><td>{fmt(row.emitted)}</td></tr>))}</tbody>
        </table>
      </div>
    </details>}
    {reports.every(([,report]) => report) && <details>
      <summary>{t('Altre varianti della regola · solo replay', 'Other versions of the rule · replay only')}</summary>
      <p>{t('Stesse 31 domande già viste. Le cifre indicano corrette, perdite e nuove errate rispetto a Originale. La simulazione non misura tempi reali.',
        'Same 31 previously seen questions. Counts show correct answers, losses and new wrong answers vs Original. Replay cannot measure latency.')}</p>
      {reports.map(([id,{replay:r,n}]) => <p key={id}><b>{id}</b> · {r.correct}/{n} · {r.lost} {t('perse','lost')} · {r.newWrong} {t('nuove errate','new wrong')}</p>)}
    </details>}
  </section>
}

function NextChecks({ t, notes, panel }) {
  const [short, long] = future.lanes.map(lane => informativeCeiling(replay,lane.suite))
  const coverage = panel?.parent.coverage?.['gpqa-short']
  const lang = t('/it','/en')
  const candidates = [
    ['prefix-matched-routing.v1', t('Controllo sullo stesso prefisso', 'Matched-prefix control'),
      short != null && long != null && t(
        'Originale e H16.3 differiscono per correttezza su ' + short + ' domande di Breve e ' + long + ' di Esteso. Servono almeno 3 domande informative e le due distribuzioni di token sullo stesso prefisso. Breve da solo non basta.',
        'Original and H16.3 disagree on correctness on ' + short + ' Short and ' + long + ' Long questions. We need at least 3 informative questions and both token distributions at each shared prefix. Short alone cannot suffice.')],
    ['correct-convergence.v1', t('Convergenza corretta','Correct convergence'),
      t('Solo diagnostica. Metti a confronto movimento grezzo e frequenze dei token su dati di sviluppo nuovi. Mantieni separati accordo e correttezza.',
        'Diagnostics only. Compare raw movement and token frequencies on fresh development data. Separate agreement from correctness.')],
  ]
  return <section className="hmPanel dbSection">
    <div className="hmLine"><h2><ArrowRight />{t('Prossimi controlli','Next checks')}</h2></div>
    <p><a href={'#home/decisions/P106' + lang}>P106 · {t('Quarta alternativa', 'Fourth option')} <ArrowUpRight /></a></p>
    <p>{coverage?.comparable > 0 && <>
      {t('Breve · coppie contenenti la risposta corretta','Short · pairs covering the correct answer')}
      {' · '}<b>{coverage.fourth}/{coverage.comparable}</b> {t('contro','vs')} {coverage.terminal}/{coverage.comparable}
      {' · '}{coverage.comparable}/{coverage.graded} {t('confrontabili.','comparable.')}
    </>} {t('La copertura della coppia resta distinta dall’esito. P106.v2 verifica le due opzioni nel nuovo Breve.',
        'Pair coverage is separate from the outcome. P106.v2 checks both choices in the new Short panel.')}</p>
    {candidates.filter(([id]) => notes?.some(n => n.id === id)).map(([id,title,body]) =>
      <div key={id}><p><a href={'#home/decisions/' + id + lang}>{title} <ArrowUpRight /></a></p><p>{body}</p></div>)}
  </section>
}

export default function ScreenReview({ lang, notes }) {
  const { t, fmt } = lang
  const report = useRun(future)
  const { supplements } = useDivergence(true, report.feed)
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
      <RoutingReview lang={lang} supplements={supplements} />
      <NextChecks t={t} notes={notes} panel={supplements.find(p => p.suite === 'gpqa-short')} />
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
