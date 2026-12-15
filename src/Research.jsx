import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { locale } from './Confirmation'
import { compareQuestions } from './confirmationStats'
import { comparisonStatus } from './h52Stats'
import useReport from './useReport'
import useTabPreference from './useTabPreference'
import probe from '../benchmark/h53-projection.json'
import './research.css'

const route = (id, t) => '#archivio' + (id ? '/' + id : '') + t('/it', '/en')
const signed = (n, fmt, d = 1) => (n > 0 ? '+' : '') + fmt(n, d)
function Projection({ lang }) {
  const { t, fmt } = lang
  const [scale, choose] = useState(2)
  const { raw, protected: shield } = probe.sweep.find((d) => d.scale === scale)
  const limit = Math.max(raw.stop, shield.stop)
  const data = shield.margins
  const yMin = Math.min(...data, ...raw.margins) - 1
  const yMax = Math.max(6, ...data, ...raw.margins) + 1
  const x = (i) => 12 + (576 * i) / limit
  const y = (v) => 9 + (128 * (yMax - v)) / (yMax - yMin)
  const [cursor, seek] = useState(null)
  const at = cursor ?? shield.stop
  function curve(series, color) {
    const last = series.length - 1
    return (
      <g>
        <polyline
          fill="none"
          stroke={color}
          vectorEffect="non-scaling-stroke"
          strokeWidth="1.45"
          points={series.map((m, i) => x(i) + ',' + y(m)).join(' ')}
        />
        <circle cx={x(last)} cy={y(series[last])} r="4" fill={color} />
      </g>
    )
  }
  return (
    <section className="panel rProjection">
      <div className="rk">{t('Previsione Q8', 'Q8 forecast')} · Diamond 66</div>
      <h2>{t('H5.3 · Interferenza protetta', 'H5.3 · Protected interference')}</h2>
      <p>
        {t(
          'Come cambia la prima chiusura proteggendo l’inizio del ragionamento?',
          'How does protecting early reasoning change the first stop?',
        )}
      </p>
      <div className="rChoices">
        {probe.sweep.map(({ scale: s }) => (
          <button
            key={s}
            onClick={() => {
              choose(s)
              seek(null)
            }}
            aria-pressed={scale === s}
          >
            {s < 0 ? '315' : t('Specchio', 'Mirror')} ×{fmt(Math.abs(s), Number.isInteger(s) ? 0 : 2)}
          </button>
        ))}
      </div>
      <div className="rSplit">
        <div>
          <small>
            <i className="rawDot" />
            {t('Senza protezione', 'Unprotected')}
          </small>
          <strong>{raw.stop}</strong> token
        </div>
        <div>
          <small>
            <i />
            {t('Con protezione', 'Protected')}
          </small>
          <strong>{shield.stop}</strong> token
        </div>
      </div>
      <div className="rChart">
        <svg
          role="img"
          aria-label={t('Margine di chiusura per token', 'Stop margin by token')}
          viewBox="0 0 600 148"
          preserveAspectRatio="none"
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect()
            seek(
              Math.max(
                0,
                Math.min(limit, Math.round(((((e.clientX - b.left) * 600) / b.width - 12) * limit) / 576)),
              ),
            )
          }}
          onPointerLeave={() => seek(null)}
        >
          <rect x={x(0)} width={x(16) - x(0)} height="148" fill="#bba7ff16" />
          <path d={'M0 ' + y(0) + 'H600'} stroke="#738099" strokeDasharray="4 5" />
          {curve(data, 'var(--lime)')}
          {curve(raw.margins, 'var(--plot-red)')}
          <path d={'M' + x(at) + ' 0V148'} stroke="var(--muted)" strokeDasharray="3 4" />
        </svg>
        <div className="rLegend">
          <span>t = {at}</span>
          <span>
            {t('Margine', 'Margin')} ·{' '}
            <b>{raw.margins[at] != null ? signed(raw.margins[at], fmt, 2) : '—'}</b> /{' '}
            <em>{data[at] != null ? signed(data[at], fmt, 2) : '—'}</em>
          </span>
        </div>
        <input
          type="range"
          min="0"
          max={limit}
          value={at}
          aria-label={t('Token della proiezione', 'Forecast token')}
          style={{ '--progress': (100 * at) / limit + '%' }}
          onChange={(e) => seek(+e.target.value)}
        />
      </div>
      <p>
        {t(
          'Sopra lo zero prevediamo la chiusura. La fascia viola indica gli stati 0–16. Simulazione su una sola traiettoria registrata.',
          'A positive margin predicts a stop. Purple marks states 0–16. Simulation on one recorded trajectory.',
        )}
      </p>
      <p className="rPeak">
        {t('Con protezione · Massimo prima di 134', 'Protected · Peak before 134')}{' '}
        {signed(shield.maxBefore134, fmt, 2)} · {t('A 134', 'At 134')} {signed(shield.at134, fmt, 2)}
      </p>
      <details>
        <summary>{t('Come funziona la protezione', 'How protection works')}</summary>
        <p>
          {t(
            'Prima di quantizzare, rendiamo la direzione ortogonale agli stati 0–16 e 686. Ripristiniamo la norma e modifichiamo solo la riga di chiusura. La protezione è approssimata dopo Q8.',
            'Before quantization we make the direction orthogonal to states 0–16 and 686, restore its norm and edit only the closing row. Protection is approximate after Q8.',
          )}
        </p>
      </details>
    </section>
  )
}

function H52Results({ lang }) {
  const { t, fmt } = lang
  const [, setDetail] = useTabPreference('h52.view', 0, (v) => [0, 1, 2].includes(v))
  const [which, pick] = useTabPreference('overview.results', 1, (v) => [0, 1].includes(v))
  const [d, error] = [
    useReport('/dimension-h52-main.json', 15000, true),
    useReport('/dimension-h52-long.json', 15000, true),
  ][which]
  if (!d)
    return (
      <section className="panel">
        {error ? t('Dati non disponibili', 'Data unavailable') : t('Caricamento…', 'Loading…')}
      </section>
    )
  const { cases, count, stats } = compareQuestions(d)
  const names = [lang.names[0], 'H1', 'H2', t('Minimo', 'Minimum'), '315', t('Specchio', 'Mirror')]
  const hits = cases.flatMap((q, i) =>
    q.ready ? q.rows.slice(1).map((_, j) => comparisonStatus(d.forecasts[i], q.rows, j + 1)) : [],
  )
  const best = Math.max(...stats.map((s) => s.correct))
  return (
    <section className="panel observed">
      <div className="rk">{t('Misure reali', 'Measured')} · GPQA Extended</div>
      <h2>{t('H5.2 · Risposte e costi', 'H5.2 · Answers and costs')}</h2>
      <p>
        {t(
          'In pausa dopo E29. Confronto sulle domande completate da tutti.',
          'Paused after E29. Only questions completed by every version are scored.',
        )}
      </p>
      <div className="rChoices">
        {[1024, 4096].map((n, i) => (
          <button key={n} aria-pressed={i === which} onClick={() => pick(i)}>
            {fmt(n)} token{t('', 's')}
          </button>
        ))}
        <span>
          {count} {t('domande', 'questions')}
        </span>
      </div>
      <table className="rScores">
        <thead>
          <tr>
            {[
              t('Versione', 'Version'),
              t('Corrette', 'Correct'),
              t('Errate', 'Wrong'),
              t('Limite', 'Limit'),
              t('Formato', 'Format'),
              t('Δ token', 'Δ tokens'),
              t('Δ tempo', 'Δ time'),
            ].map((v) => (
              <th key={v}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats.map((s, i) => (
            <tr key={i}>
              <th>{names[i]}</th>
              <td className={s.correct === best ? 'rBest' : ''}>
                {s.correct}/{count}
              </td>
              <td>{s.wrong}</td>
              <td>{s.unfinished}</td>
              <td className={s.invalid ? 'rBad' : ''}>{s.invalid}</td>
              <td>{i ? signed(-s.tokenSavings, fmt) + '%' : '—'}</td>
              <td>{i ? signed(-s.timeSavings, fmt) + '%' : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="rNote">
        {which
          ? t(
              'Su E29 H1 risponde correttamente. H2 chiude due volte. I quattro casi sono stati scelti per i disaccordi precedenti.',
              'On E29 H1 answers correctly. H2 closes twice. The four cases were selected for previous disagreements.',
            )
          : t(
              'H1 e H2 recuperano E23 e conservano le cinque corrette. Entrambe aggiungono due risposte errate.',
              'H1 and H2 recover E23 and preserve all five correct answers. Both add two wrong answers.',
            )}
      </div>
      <p>
        {hits.filter((x) => x === 'hit').length} {t('chiusure esatte', 'exact stops')} ·{' '}
        {hits.filter((x) => x === 'noStop').length} {t('limiti previsti', 'predicted limits')} ·{' '}
        {t('Δ rispetto all’originale', 'Δ vs original')}
      </p>
      <a className="link" href={route('h52', t)} onClick={() => setDetail(which + 1)}>
        {t('Domanda per domanda', 'Question by question')} <ArrowUpRight />
      </a>
    </section>
  )
}

export function H5History({ english }) {
  const lang = locale(english)
  const { t } = lang
  return (
    <div className="benchmark research">
      <div className="headline">
        <div>
          <h1>H5.2 · H5.3</h1>
          <p>
            {t(
              'Storico · Risposte GPQA e simulazione di protezione su Diamond 66. Escluse da Ultima.',
              'History · GPQA answers and a protection simulation on Diamond 66. Excluded from Ultima.',
            )}
          </p>
        </div>
      </div>
      <div className="rPanels">
        <H52Results lang={lang} />
        <Projection lang={lang} />
      </div>
    </div>
  )
}
