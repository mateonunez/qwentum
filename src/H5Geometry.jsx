import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import audit from '../benchmark/h5-geometry.json'
import './h5-geometry.css'

const { periods, pairs, first, probes, controls } = audit
const unit = pairs.find((pair) => pair.plus.scale === 1)
const shorter = (arm) => arm.reasoningDelta.filter((v) => v < 0).length

function Boundary({ point, arm, lang }) {
  const { t, fmt } = lang
  const probe = probes[point.index]
  const gap = probe.center + probe.slope * arm.scale
  return (
    <div>
      <strong>
        {arm.scale === 0 ? '' : point.scale > 0 ? '+' : '−'}
        {Math.abs(arm.scale)} · {arm.flips.length}/{probes.length} {t('cambi', 'flips')}
      </strong>
      <span>
        {t('Prima soglia', 'First threshold')} {point.scale > 0 ? '+' : ''}
        {fmt(point.scale, 2)} · {probe.question} · t={probe.token}
      </span>
      <span>
        {arm.flips.includes(point.index) ? (
          <b className="decline">
            {point.closes
              ? t('Chiude subito', 'Stops immediately')
              : t('Salta la chiusura', 'Skips the stop')}
          </b>
        ) : (
          t('Decisione invariata', 'Decision unchanged')
        )}{' '}
        · {t('margine', 'margin')} {gap > 0 ? '+' : ''}
        {fmt(gap, 3)}
      </span>
    </div>
  )
}

export default function H5Geometry({ lang, period }) {
  const { t, fmt } = lang
  const [pair, choose] = useState(unit)
  const { plus, minus } = pair
  const picked = periods.find((p) => p.period === period)
  const labels = ['315', t('Specchio', 'Mirror')]
  return (
    <section className="panel h5Geometry">
      <div className="row">
        <h2>{t('A parità di norma restano due righe', 'Matching the edit norm leaves two rows')}</h2>
        <code>{t('Simulazione 3D', '3D simulation')} · Q8</code>
      </div>
      <p>
        {t(
          'Manteniamo i due vincoli e portiamo ogni modifica alla norma di 315 prima di quantizzare. I periodi nello stesso gruppo producono pesi identici byte per byte.',
          'Keep both constraints and match the edit norm to 315 before quantization. Periods in the same group produce byte-identical weights.',
        )}
      </p>
      <div className="h5Pair">
        {[unit.plus, unit.minus].map((arm, i) => (
          <div key={arm.hash}>
            <strong>
              {labels[i]} <small> · {arm.hash.slice(0, 8)}</small>
            </strong>
            <div className="h5Periods">
              {periods
                .filter((p) => p.matchedHash === arm.hash)
                .map((p) => (
                  <span key={p.period} data-active={period === p.period}>
                    {p.period}
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
      <p>
        {t(
          'Tra due misure la decisione può cambiare. Anche per H1 e H2 la previsione era zero, eppure entrambe hanno ridotto i token di ragionamento su',
          'Read 0/24 with care. These probes also predicted zero changes for H1 and H2, yet both used fewer reasoning tokens on',
        )}{' '}
        {shorter(controls[0])}/{controls[0].reasoningDelta.length}{' '}
        {t('domande del test di sviluppo.', 'development questions.')}
      </p>
      <details className="protocol">
        <summary>
          {t('Quanto contano i quattro punti?', 'How much do the four samples matter?')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Se omettiamo il token 35 oppure il 491, i sei periodi producono una sola riga per prova. Con tre punti centrati restano al massimo due direzioni indipendenti.',
            'Drop token 35 or 491 and all six periods yield one row per trial. Three centered points span at most two independent directions.',
          )}
        </p>
        {picked && (
          <p>
            {t('Periodo', 'Period')} {period} ·{' '}
            {t('Componente libera rispetto a 315', 'Free component relative to 315')} ·{' '}
            {t('punti con lo stesso peso', 'equal weights')} <code>{fmt(picked.scale, 2)}×</code> ·{' '}
            {t('pesi basati sugli intervalli', 'time-weighted')} <code>{fmt(picked.trapezoidScale, 2)}×</code>
          </p>
        )}
      </details>
      <details className="protocol">
        <summary>
          {t('Quanto serve per cambiare una decisione?', 'How far until a decision changes?')}
          <ChevronDown />
        </summary>
        <p>
          {t(
            'Amplifica solo la parte libera di 315 e del suo specchio. A 1× vale il',
            'Scale only the free component of 315 and its mirror. At 1× it accounts for',
          )}{' '}
          {fmt(100 * audit.freeSquaredFraction, 2)}%{' '}
          {t('della norma al quadrato.', 'of the squared edit norm.')}
        </p>
        <div className="categories">
          {pairs.map((p) => (
            <button type="button" key={p.plus.scale} onClick={() => choose(p)} aria-pressed={p === pair}>
              {p.plus.scale}×
            </button>
          ))}
        </div>
        <div className="h5Pair" aria-live="polite">
          <Boundary point={first.positive} arm={plus} lang={lang} />
          <Boundary point={first.negative} arm={minus} lang={lang} />
        </div>
        <p>
          {t(
            'Margini prima di Q8 su stati fissi. Le due soglie segnalano rischi. La norma della modifica è',
            'Pre-Q8 margins at fixed states. Both thresholds indicate risks. Edit norm',
          )}{' '}
          {fmt(plus.norm, 3)} ·{' '}
          {t('errore massimo stimato sui vincoli dopo Q8', 'estimated max constraint error after Q8')}{' '}
          {fmt(Math.max(plus.maxAnchorError, minus.maxAnchorError), 4)} logit.
        </p>
      </details>
    </section>
  )
}
