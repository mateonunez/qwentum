import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ceiling } from '../../research/screen/proposals.js'
import regret from '../../research/screen/regret-result.json'
import sky from '../../research/screen/sky-result.json'
import { metrics, projection } from './contract.js'
import { format } from '../library/Labels.js'

function Bars({ title, values, n }) {
  return (
    <section className="lxMeasures">
      <strong>{title}</strong>
      {values.map(([label, count]) => (
        <div key={label}>
          <span>{label}</span>
          <div>
            <i style={{ width: (100 * count) / n + '%' }} />
          </div>
          <b>
            {count} / {n}
          </b>
        </div>
      ))}
    </section>
  )
}

export function Region({ t, settings, share }) {
  const traces = regret.perTrace
  const [cut, set] = useState(
    settings[0] === 'omit' && Number(settings[1]) <= traces.length ? Number(settings[1]) : 0,
  )
  const rows = traces.filter((r, i) => cut !== i + 1)
  const sum = (name) => rows.reduce((v, r) => v + r[name], 0)
  const n = sum('informative')
  return (
    <>
      <div className="lxLine">
        <label>
          {t('Escludi una traccia', 'Omit one trace')}{' '}
          <select value={cut} onChange={(e) => set(Number(e.target.value))}>
            <option value="0">{t('Nessuna', 'None')}</option>
            {traces.map((_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        {share(['omit', cut])}
      </div>
      <Bars
        title={t('Copertura con 3 o 4 candidati', 'Coverage among 3 or 4 candidates')}
        n={n}
        values={[
          [t('Punto medio', 'Midpoint'), sum('activeMidpoint')],
          [t('Coppia robusta', 'Robust pair'), sum('activeRobust')],
        ]}
      />
      <p>
        Δ {sum('activeRobust') - sum('activeMidpoint')} ·{' '}
        {t('Sviluppo, nessun tempo misurato.', 'Development data, no timing measurement.')}
      </p>
      <code>regret-result.json · SHA-256 {regret.rows}</code>
    </>
  )
}

export function Scenario({ record, t, lang, settings, share }) {
  const local = record.kind === 'local'
  const { lab, screen } = record
  const initial = local ? 100 : Math.round(screen.verificationCost * 100000)
  const max = local ? 100 : 100000
  const [x, set] = useState(
    settings[0] === (local ? 'coverage' : 'cost') && /^\d+$/.test(settings[1]) && Number(settings[1]) <= max
      ? Number(settings[1])
      : initial,
  )
  const at = (p) => (local ? projection(lab, p).value : ceiling(screen.category, p / max))
  const threshold = local ? lab.threshold : screen.targetPct
  if (!local && (at(initial) == null || Math.abs(at(initial) - screen.upperPct) > 1e-8))
    return (
      <p role="alert">{t('Il calcolo non coincide con la scheda.', 'Calculation differs from the card.')}</p>
    )
  const start = at(0),
    end = at(max),
    value = at(x)
  const low = Math.min(0, start, end, threshold)
  const high = Math.max(0, start, end, threshold)
  const y = (v) => 183 - ((v - low) * 156) / (high - low || 1)
  const fmt = (v) => format(v, lang, local ? 6 : 3)
  const name = local
    ? t('Quota modificata', 'Share changed')
    : t('Costo di verifica β', 'Verification cost β')
  const outcome = local
    ? t(...metrics[lab.metric])
    : t('Risparmio massimo teorico', 'Theoretical savings ceiling')
  const thresholdMet = local ? projection(lab, x).pass : value >= threshold
  const sign = local && lab.metric !== 'accuracy' ? '≤' : '≥'
  const unit = local ? '' : '%'
  const xy = 18 + (524 * x) / max
  const atlas = sky.primary.total
  return (
    <>
      <div className="lxLine">
        <strong>{outcome}</strong>
        <button className="lxAction" onClick={() => set(initial)}>
          <RotateCcw /> {t('Ripristina', 'Reset')}
        </button>
      </div>
      <div className="lxPlot">
        <div className="lxLegend">
          <span>
            {t('Soglia', 'Target')} {sign} {fmt(threshold)}
            {unit}
          </span>
          <span aria-live="polite">
            {fmt(value)}
            {unit} ·{' '}
            {thresholdMet
              ? local
                ? t('In soglia', 'Meets target')
                : t('Possibile, da verificare', 'Possible, unverified')
              : t('Fuori soglia', 'Misses target')}
          </span>
        </div>
        <svg
          className="lxCurve"
          viewBox="0 0 560 210"
          role="img"
          aria-label={outcome + ' · 0% → ' + fmt(start) + unit + ' · 100% → ' + fmt(end) + unit}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={'M' + (18 + 131 * i) + ' 16v170'} stroke="var(--edge)" />
          ))}
          <path d={'M18 ' + y(0) + 'h524'} stroke="#515b6c" />
          <path
            d={'M18 ' + y(threshold) + 'h524'}
            stroke="var(--violet)"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <path d={'M18 ' + y(start) + 'L542 ' + y(end)} stroke="var(--lime)" strokeWidth="3" />
          <path d={'M' + xy + ' 187V' + y(value)} stroke="var(--lime)" strokeDasharray="2 3" />
          <circle cx={xy} cy={y(value)} r="6" fill="var(--lime)" stroke="var(--plot-bg)" />
          <text x="18" y={y(start) - 12}>
            {fmt(start)}
            {unit}
          </text>
          <text x="542" textAnchor="end" y={y(end) - 12}>
            {fmt(end)}
            {unit}
          </text>
          <text x="18" y="207">
            0%
          </text>
          <text x="280" textAnchor="middle" y="207">
            50%
          </text>
          <text x="542" textAnchor="end" y="207">
            100%
          </text>
        </svg>
        <label className="lxRange">
          {name} · {fmt((100 * x) / max)}%
          <input
            type="range"
            min="0"
            max={max}
            value={x}
            style={{ '--progress': (100 * x) / max + '%' }}
            aria-valuetext={fmt((100 * x) / max) + '%'}
            onChange={(e) => set(Number(e.target.value))}
          />
        </label>
      </div>
      <p>
        {local
          ? t(
              'Media simulata con effetto uniforme. La soglia riguarda solo la metrica scelta.',
              'Simulated average assuming a uniform effect. The threshold covers only the selected metric.',
            )
          : t(
              'Quanto potremmo risparmiare nel caso migliore? Aumenta il costo di verifica per vedere quando il vantaggio svanisce. Un valore negativo indica un costo aggiuntivo.',
              'How much could we save in the best case? Raise verification cost to see when the benefit disappears. Negative values mean extra cost.',
            )}
      </p>
      <div className="lxLine">
        <code>
          {local
            ? 'y = (1 − x) × ' + fmt(start) + ' + x × ' + fmt(end)
            : 'ceiling(' + screen.category + ', β) · proposals.js'}
        </code>
        {share([local ? 'coverage' : 'cost', x])}
      </div>
      {record.id === 'P028' && (
        <Bars
          title={t('Filtro di stabilità · proposte corrette', 'Stability filter · correct offers')}
          n={atlas.stableOffers}
          values={[
            [t('Margine', 'Margin'), atlas.matchedMarginHits],
            [t('Stabilità', 'Stability'), atlas.stableHits],
          ]}
        />
      )}
    </>
  )
}
