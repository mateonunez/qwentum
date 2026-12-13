import report from '../benchmark/ultima-diagnostics-v1.json'
import { routingAudit } from './diagnosticStats.js'
import { laneLabels } from './unifiedView'
import './ultimaDiagnostics.css'

const { questions, fixed, targets, h72, h73, h11, equalWindows, spectra } = report
const n = questions.length
const hits = (values) => values.filter((x, i) => x === targets[i]).length
const early = h72.first.filter((x) => x != null && x < fixed[0]).length
const limit = fixed.at(-1)

function Stops({ lang: { t, fmt } }) {
  const columns = [
    [t('Obiettivo', 'Target'), targets],
    ['H7.2', h72.first],
    [t('H7.3 · Calibrazione', 'H7.3 · Fitted'), h73.first],
    [t('H7.3 · Fuori campione', 'H7.3 · Held out'), h73.heldOut],
  ]
  return (
    <section className="panel">
      <div className="rk">H7.2 → H7.3 · Q8 · {t('Sei traiettorie di sviluppo', 'Six development trajectories')}</div>
      <h2>{t('Quando si chiuderebbe il ragionamento?', 'When would reasoning stop?')}</h2>
      <p>
        {t(
          'Su ogni traiettoria originale cerchiamo il primo token con margine di chiusura positivo. L’obiettivo è il primo checkpoint fisso con risposta corretta dopo una chiusura forzata.',
          'On each original trajectory we find the first token with a positive stop margin. The target is the earliest fixed checkpoint that produced a correct answer when forced to stop.',
        )}
      </p>
      <div className="diagSummary">
        <div><b>{h72.positive}/{h72.constraints}</b> {t('segni corretti per H7.2', 'H7.2 signs matched')}</div>
        <div><b>{early}/{n}</b> {t('chiusure H7.2 prima di 80', 'H7.2 stops before 80')}</div>
        <div><b>{hits(h73.first)}/{n}</b> {t('H7.3 · obiettivi centrati in calibrazione', 'H7.3 exact matches · fitted')}</div>
        <div><b>{hits(h73.heldOut)}/{n}</b> {t('H7.3 · obiettivi centrati fuori campione', 'H7.3 exact matches · held out')}</div>
      </div>
      <div className="tableBox" tabIndex={0} role="region" aria-label={t('Prima chiusura', 'First stop')}>
        <table className="rScores diagStops">
          <thead>
            <tr>
              <th scope="col">GPQA</th>
              <th scope="col" className="diagScale">
                <span>0</span> <span>{t('Token', 'Tokens')}</span> <span>{limit}</span>
              </th>
              {columns.map(([label]) => <th key={label} scope="col">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {questions.map((name, i) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td aria-hidden="true">
                  <div className="diagAxis">
                    {columns.map(([label, values], j) => j !== 2 && values[i] != null && (
                      <i data-series={j} key={label} style={{ left: (100 * values[i]) / limit + '%' }} />
                    ))}
                  </div>
                </td>
                {columns.map(([label, values]) => <td key={label}>{values[i] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Ogni volta escludiamo una domanda e ricalcoliamo H7.3 sulle altre cinque. Il trattino indica nessun obiettivo o nessuna chiusura entro 512 token. La correttezza prima del token 80 resta ignota.',
          'Each fold fits H7.3 on five questions and tests the sixth. A dash means no target or no stop through token 512. Answer correctness before token 80 is unknown.',
        )}
      </p>
      <details>
        <summary>{t('Vincoli e quantizzazione', 'Constraints and quantization')}</summary>
        <p>
          {t('H7.2 usa le risposte ottenute con chiusura forzata. H7.2-D66 è una variante distinta.', 'H7.2 uses forced-stop labels. H7.2-D66 is a separate variant.')}<br />
          {t('Checkpoint fissi', 'Fixed checkpoints')} · {fixed.join(' / ')}<br />
          H7.2 · {h72.unitMargin}/{h72.constraints} {t('margini firmati ≥ 1', 'signed margins ≥ 1')} · ‖ΔC‖ = {fmt(h72.norm, 5)}<br />
          H7.3 · {fmt(h73.positive)}/{fmt(h73.constraints)} {t('segni preservati', 'signs preserved')} · ε = {fmt(h73.epsilon, 2)} · {t('minimo dopo Q8', 'post-Q8 minimum')} {fmt(h73.minimum, 5)} · ‖ΔC‖ = {fmt(h73.norm, 5)}
        </p>
        <p>{t(
          'H7.3 protegge ogni posizione precedente all’obiettivo. Per Main 85 protegge l’intero intervallo. La precisione nel centrare il token non misura l’accuratezza delle risposte.',
          'H7.3 protects every position before the target, including the entire window for Main 85. Matching a stop token measures timing only. Answer accuracy needs separate testing.',
        )}</p>
      </details>
    </section>
  )
}

function Routing({ panels, lang: { t } }) {
  const labels = laneLabels(t)
  return (
    <section className="panel">
      <div className="rk">H10 · {t('Dati live in sola lettura', 'Read-only live data')}</div>
      <h2>{t('H10 migliora H1?', 'Does H10 improve on H1?')}</h2>
      <p>{t(
        'Le scelte H1 e H2 includono tutte le decisioni. Gli altri conteggi usano solo coppie H10 e H1 sulla stessa domanda.',
        'H1 and H2 counts cover all routing decisions. Other columns use matched H10 and H1 answers on the same question.',
      )}</p>
      <div className="tableBox" tabIndex={0} role="region" aria-label="H10 vs H1">
        <table className="rScores">
          <thead>
            <tr>
              <th>{t('Lane', 'Panel')}</th><th>→ H1</th><th>→ H2</th>
              <th>{t('Coppie', 'Pairs')}</th><th>{t('Sequenze identiche', 'Identical sequences')}</th>
              <th>{t('Guadagni', 'Gains')}</th><th>{t('Perdite', 'Losses')}</th>
            </tr>
          </thead>
          <tbody>
            {panels.map((panel, i) => {
              const r = routingAudit(panel)
              const known = r.h1 + r.h2 > 0
              return (
                <tr key={panel.name}>
                  <th scope="row">{labels[i]}</th>
                  <td>{known ? r.h1 : '—'}</td><td>{known ? r.h2 : '—'}</td>
                  <td>{r.paired}/{panel.ids.length}</td>
                  {[r.same, r.gains, r.losses].map((v, j) => <td key={j}>{r.paired ? v : '—'}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function UltimaDiagnostics({ lang, data, resources }) {
  const { t } = lang
  const matched = data?.plan === report.plan && data?.weights === report.weights
  return (
    <div className="benchmark research uUnified uDiagnostics">
      <div className="headline">
        <div>
          <h1>Ultima · {t('Diagnostica', 'Diagnostics')} <span>v{report.version}</span></h1>
          <p>{t('Analisi esplorativa fuori classifica. Nessuna generazione aggiuntiva.', 'Exploratory analysis outside the ranking. No extra generations.')}</p>
        </div>
        <a className="rAction" href={'#ultima/live' + t('/it', '/en')}>{t('Classifica live', 'Live ranking')}</a>
      </div>
      {resources}
      {!matched && <p role="status">{t('Archivio v1 · Confronto live non disponibile.', 'Archived v1 · Live comparison unavailable.')}</p>}
      <Stops lang={lang} />
      <div className="rPanels">
        <section className="panel">
          <div className="rk">H11 · {t('Controllo temporale', 'Time control')}</div>
          <h2>{t('Il tempo da solo distingue gli estremi', 'Time alone separates the extremes')}</h2>
          <p>{t(
            `Tutti i minimi sono al token 80, dove è disponibile un solo ritardo. Il tempo distingue ${h11.timeWins}/${n} coppie, Fisher ${h11.heldOutWins}/${n}. Risposte corrette agli estremi alto e basso · ${h11.highCorrect}/${n} e ${h11.lowCorrect}/${n}.`,
            `All minima occur at token 80, where only one lag qualifies. Time separates ${h11.timeWins}/${n} pairs, Fisher ${h11.heldOutWins}/${n}. Correct at high and low correlation · ${h11.highCorrect}/${n} and ${h11.lowCorrect}/${n}.`,
          )}</p>
          <p><strong>H11.1</strong> · {t(
            `Con 192 token precedenti e ritardi 16–128, le corrette sono ${equalWindows.highCorrect}/${n} e ${equalWindows.lowCorrect}/${n}. Nessun vantaggio osservato.`,
            `Using 192 preceding tokens and lags 16–128 yields ${equalWindows.highCorrect}/${n} and ${equalWindows.lowCorrect}/${n} correct. No observed advantage.`,
          )}</p>
          <details>
            <summary>{t('Controlli su tempo e margine', 'Time and margin controls')}</summary>
            <p>{t(
              'Quante volte il picco di correlazione cade più tardi o ha un margine di chiusura maggiore rispetto al minimo?',
              'How often does the correlation peak occur later or have a higher stop margin than the minimum?',
            )}</p>
            {[['H11', h11], ['H11.1', equalWindows]].map(([label, row]) => (
              <p key={label}>
                {label} · {t('più tardi', 'later')} {row.timeWins}/{n} · {t('margine maggiore', 'higher margin')} {row.gapWins}/{n}
              </p>
            ))}
            <p>H11.1 · {equalWindows.times.join(' / ')} · {t('token corrente escluso', 'current token excluded')}</p>
          </details>
        </section>
        <section className="panel">
          <div className="rk">H12 · H17 · {t('Picchi spettrali', 'Spectral peaks')}</div>
          <h2>{t('Il periodo dipende dalla misura', 'The period depends on the measure')}</h2>
          <p>{t('Periodo in token e picchi escludendo una domanda alla volta, nello stesso ordine della tabella.', 'Period in tokens and peaks after omitting each question in table order.')}</p>
          <p><strong>H12 · {t('Media coerente', 'Coherent mean')} · {spectra.coherent.period}</strong> → {spectra.coherent.heldOut.join(' / ')}</p>
          <p><strong>H17 · {t('Potenza media', 'Mean power')} · {spectra.power.period}</strong> → {spectra.power.heldOut.join(' / ')}</p>
          <p>{t('Servono controlli sulla fase e sull’ordine temporale.', 'Phase and time-shuffling controls are still needed.')}</p>
        </section>
      </div>
      {matched && <Routing panels={data.panels} lang={lang} />}
      <p className="diagSource">{t('Piano', 'Plan')} {report.plan.slice(0, 12)} · {t('Pesi', 'Weights')} {report.weights.slice(0, 12)} · H7.2 Q8 {h72.row.slice(0, 12)}</p>
    </div>
  )
}
