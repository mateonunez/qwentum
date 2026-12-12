import H52Forecast from './H52Forecast'
import { pairedStats } from './h52Stats'
import { Cases, locale } from './Confirmation'
import useReport from './useReport'
import useTabPreference from './useTabPreference'
import { compareQuestions } from './confirmationStats'
import './h52.css'

export default function H52({ english }) {
  const lang = locale(english)
  const { t, fmt } = lang
  const names = [lang.names[0], 'H1', 'H2', 'H5 · Min', 'H5 · 315', t('H5 · Specchio', 'H5 · Mirror')]
  lang.names = names
  const [main, error] = useReport('/dimension-h52-main.json', 3000, true)
  const [long, otherError] = useReport('/dimension-h52-long.json', 3000, true)
  const [view, setView] = useTabPreference('h52.view', 0, (n) => [0, 1, 2].includes(n))
  const [metric, setMetric] = useTabPreference('h52.metric', 0, (i) => [0, 1, 2, 3].includes(i))
  const extended =
    view === 2 ||
    (view === 0 &&
      (['complete', 'paused'].includes(main?.status) ||
        (long && long.status !== 'queued' && !['starting', 'running'].includes(main?.status))))
  const report = extended ? long : main
  const failed = extended ? otherError : error
  const scope = 'H52.' + (extended ? 'long' : 'main')
  const options = [
    t('Segui live', 'Follow live'),
    t('84 domande', '84 questions') +
      ' · ' +
      fmt(1024) +
      (main?.status === 'paused' ? t(' · Pausa', ' · Paused') : ''),
    t('24 casi', '24 cases') +
      ' · ' +
      fmt(4096) +
      (long?.status === 'paused' ? t(' · Pausa', ' · Paused') : ''),
  ]
  if (!report)
    return (
      <p role="status">
        {failed
          ? t('Dati non disponibili. Riprovo tra 3 s.', 'Data unavailable. Retrying in 3 s.')
          : t('Caricamento…', 'Loading…')}
      </p>
    )
  const { cases, stats, count, done } = compareQuestions(report)
  const { status, n, active, item, generated, phase } = report
  const stale =
    failed || (['starting', 'running'].includes(status) && Date.now() - Date.parse(report.updated) > 180000)
  const live = !stale && ['starting', 'running'].includes(status)
  const state = stale
    ? t('Ultimo dato disponibile', 'Last available update')
    : live
      ? 'Live'
      : status === 'complete'
        ? t('Completato', 'Complete')
        : status === 'paused'
          ? t('In pausa', 'Paused')
          : status === 'queued'
            ? t('In coda', 'Queued')
            : t('Interrotto', 'Interrupted')
  const predicting = phase === 'forecast'
  const caption =
    live && item != null
      ? (predicting ? t('Previsione', 'Forecast') : names[active]) +
        ' · E' +
        report.ids[item] +
        ' · ' +
        fmt(generated) +
        ' / ' +
        fmt(report.budget) +
        ' token'
      : state
  return (
    <div className="benchmark confirmation h52">
      <div className="headline">
        <div>
          <h1>{t('H5.2 · Chiudere prima, rispondere meglio?', 'H5.2 · Stop earlier, answer better?')}</h1>
          <p>
            Qwen4 Compact · GPQA Extended · EN · High ·{' '}
            {t('Pesi fissi per tutte le domande', 'Fixed weights across questions')}
          </p>
        </div>
        <a className="link" href={'#archivio/dimensions' + t('/it', '/en')}>
          {t('H5.1 · Calibrazione', 'H5.1 · Calibration')} ↗
        </a>
      </div>
      <div className="categories">
        {options.map((title, i) => (
          <button key={i} aria-pressed={i === view} onClick={() => setView(i)}>
            {title}
          </button>
        ))}
      </div>
      <section className="panel cfBoard">
        <div className="row">
          <div>
            <div className="cfKicker">
              {state} ·{' '}
              {extended
                ? t('Casi discordanti', 'Disagreements')
                : t('Confronto principale', 'Primary comparison')}{' '}
              · {new Date(report.updated).toLocaleTimeString(t('it-IT', 'en-GB'))}
            </div>
            <h2>
              {status === 'paused'
                ? t('Risultati parziali', 'Partial results') +
                  ' · ' +
                  (extended
                    ? cases
                        .filter((q) => q.ready)
                        .map((q) => 'E' + q.id)
                        .join(', ')
                    : 'E' + report.ids[0] + '–E' + report.pausedAt)
                : caption}
            </h2>
          </div>
          <div className="cfLive">
            <strong>
              {done} / {6 * n}
            </strong>{' '}
            {t('generazioni', 'generations')}
            <progress value={done} max={6 * n} aria-label={t('Generazioni', 'Generations')} />
            <small>
              {report.forecasts.filter(Boolean).length} / {n} {t('tracce elaborate', 'traces processed')}
            </small>
            <small>
              {count} / {n} {t('domande complete su 6 versioni', 'questions complete across 6 versions')}
            </small>
          </div>
        </div>
        {live && report.order && (
          <p className="cfGuide">
            {t('Blocco', 'Block')} {report.block + 1}/6 ·{' '}
            {report.order.split('').map((i, j) => (
              <span key={i}>
                {j > 0 ? ' → ' : ''}
                <b className={!predicting && +i === active ? 'gain' : ''}>{names[i]}</b>
              </span>
            ))}
          </p>
        )}
        {status === 'paused' && (
          <p className="cfGuide">
            {t(
              'Il confronto si è fermato dopo il primo blocco. Le domande rimanenti sono escluse dai conteggi.',
              'The comparison paused after the first block. Counts exclude the remaining questions.',
            )}
          </p>
        )}
        {extended && (
          <p className="cfGuide">
            {t(
              'Questi 24 casi sono stati scelti per i disaccordi tra originale, H1 e H2. I risultati restano separati dalle 84 domande.',
              'These 24 cases were selected for disagreements between original, H1 and H2. Results stay separate from the 84 questions.',
            )}
          </p>
        )}
        <div className="categories h52Metric">
          {[
            t('Esiti', 'Results'),
            t('Errori', 'Errors'),
            t('Variazioni', 'Changes'),
            t('Costi', 'Costs'),
          ].map((v, i) => (
            <button key={i} aria-pressed={metric === i} onClick={() => setMetric(i)}>
              {v}
            </button>
          ))}
        </div>
        <div className="tableBox" data-metric={metric}>
          <table className="cfCompare">
            <thead>
              <tr>
                {[
                  t('Versione', 'Version'),
                  t('Eseguite', 'Run'),
                  t('Corrette', 'Correct'),
                  t('Errate', 'Wrong'),
                  t('Limite', 'Limit'),
                  t('Formato', 'Format'),
                  t('Coppie', 'Pairs'),
                  t('Guadagni', 'Gains'),
                  t('Perse', 'Lost'),
                  t('Δ token', 'Δ tokens'),
                  t('Δ tempo', 'Δ time'),
                ].map((title) => (
                  <th key={title}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.map((s, i) => {
                const paired = pairedStats(cases, i)
                const delta = (change) =>
                  change == null ? '—' : (change > 0 ? '+' : '') + fmt(change, 1) + '%'
                const outcomes = report.arms[i].rows.filter(Boolean)
                return (
                  <tr key={i}>
                    <th scope="row">{names[i]}</th>
                    <td>
                      {s.done}/{n}
                    </td>
                    {['correct', 'wrong', 'unfinished', 'invalid'].map((key) => (
                      <td key={key}>{s.done ? outcomes.filter((r) => r.status === key).length : '—'}</td>
                    ))}
                    <td>{i ? paired.n : '—'}</td>
                    <td className={paired.gain ? 'gain' : ''}>{i && paired.n ? paired.gain : '—'}</td>
                    <td className={paired.loss ? 'decline' : ''}>{i && paired.n ? paired.loss : '—'}</td>
                    <td>{delta(paired.tokens)}</td>
                    <td>{delta(paired.time)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="cfGuide">
          {t(
            'Esiti sulle prove eseguite. Guadagni, perdite e variazioni confrontano solo le domande eseguite anche dall’originale. Min è la modifica di norma minima.',
            'Outcomes cover completed runs. Gains, losses and changes use only questions also run on the original. Min is the minimum-norm edit.',
          )}
        </p>
        {report.audit && !extended && (
          <details className="h52Forecast">
            <summary>{t('Risultati sui criteri prefissati', 'Results against frozen criteria')}</summary>
            <p className="cfGuide">
              {t(
                'Zero risposte corrette perse, almeno il 15% di token e il 10% di tempo risparmiati. Intervallo al 95% sul risparmio di token sopra lo zero.',
                'Zero correct answers lost, at least 15% fewer tokens and 10% less time. The 95% interval for token savings must be above zero.',
              )}
            </p>
            {report.audit.slice(1).map((a, i) => (
              <p key={i} className="cfGuide">
                <b>{names[i + 1]}</b> ·{' '}
                {a.passed
                  ? t('Criteri soddisfatti', 'Criteria met')
                  : t('Criteri non raggiunti', 'Criteria unmet')}{' '}
                · {t('Risparmio token', 'Token savings')} {fmt(a.tokenSavings, 1)}% (
                {a.tokenCI.map((n) => fmt(n, 1) + '%').join(' – ')})
              </p>
            ))}
          </details>
        )}
      </section>
      <Cases
        key={scope}
        scope={scope}
        cases={status === 'paused' ? cases.filter((q) => q.rows.some(Boolean)) : cases}
        lang={lang}
        prefix="E"
        followId={live ? report.ids[item] : null}
        latestId={report.ids[report.forecasts.findLastIndex((f) => f?.valid)]}
        renderExtra={(focus) => <H52Forecast key={focus.id} focus={focus} report={report} lang={lang} />}
      />
    </div>
  )
}
