import FinalPanel from './FinalPanel.jsx'
import { finalNames, finalDecoders } from './finalGpqa.js'
import H33Evidence from './H33Evidence'
import { useState } from 'react'
import geometry from '../benchmark/short-geometry-v1.json'
import { interactionAtStart } from './shortExtension.js'
import ShortEvidence from './ShortEvidence.jsx'

function StopLogits({ panel, arm, t, fmt }) {
  const [picked, set] = useState(null)
  const base = panel.arms.find((a) => a.name === 'Original')
  const delta = arm.rows.map((r, i) => {
    const z = base?.rows[i]?.stopLogit
    return Number.isFinite(r?.stopLogit) && Number.isFinite(z) ? r.stopLogit - z : null
  })
  const max = Math.max(0.000001, ...delta.map(Math.abs))
  const index = picked ?? delta.findLastIndex((d) => d != null)
  const text = (value) => (value == null ? '—' : (value > 0 ? '+' : '') + fmt(value, 4))
  return (
    <div className="lgViz lgStops">
      <div className="lgRow">
        <span>
          {t('Δ logit iniziale di chiusura rispetto all’originale', 'Initial stop logit change vs Original')}
        </span>
        {index >= 0 && (
          <b>
            E{panel.ids[index]} · {text(delta[index])}
          </b>
        )}
      </div>
      <div className="lgBars">
        {delta.map((d, i) => (
          <button
            key={i}
            aria-pressed={i === index}
            aria-label={'E' + panel.ids[i] + ' ' + text(d)}
            onClick={() => set(i)}
          >
            <span>
              {d == null ? (
                '·'
              ) : (
                <i
                  style={{
                    height: Math.max(1, (48 * Math.abs(d)) / max) + '%',
                    [d >= 0 ? 'bottom' : 'top']: '50%',
                  }}
                />
              )}
            </span>
            E{panel.ids[i]}
          </button>
        ))}
      </div>
      <div className="lgKey">
        {t(
          'Sopra zero la chiusura è favorita. Il punto indica una misura in attesa.',
          'Above zero, stopping is favored. Dots mark pending measurements.',
        )}
      </div>
    </div>
  )
}

export default function GalleryEvidence({ group, name, panel, longPanel, fmt, t }) {
  const originalPanel = panel
  const followLong = longPanel && longPanel.status !== 'queued'
  const [picked, setPicked] = useState(null)
  const isLong = longPanel && (picked ?? followLong)
  if (group.id === 'H33')
    return <H33Evidence name={name} t={t} fmt={fmt} short={originalPanel} long={longPanel} />
  if (isLong) panel = longPanel
  if (group.scope === 'research') {
    if (group.id !== 'H21.1') return null
    return (
      <div className="lgViz lgStops">
        <div className="lgRow">
          <span>
            {t('Errore medio assoluto', 'Mean absolute error')} · {geometry.transitions}{' '}
            {t('transizioni', 'transitions')}
          </span>
          <strong>
            {fmt(geometry.baselineMAE, 5)} → {fmt(geometry.geometryMAE, 5)}
          </strong>
        </div>
        <p>
          {t('Migliora su', 'Improved on')} {geometry.wins}/{geometry.questions}{' '}
          {t('domande. Soglia di 5/6 non raggiunta.', 'questions. Below the 5/6 threshold.')}
        </p>
      </div>
    )
  }
  const arm = panel?.arms.find((a) => a.name === name)
  const done = arm?.rows.filter(Boolean).length
  const working = arm && ['running', 'starting'].includes(panel.status) && panel.arms[panel.active] === arm
  const interaction = name === 'H23' && arm && interactionAtStart(panel)
  const coupling = group.id === 'H24'
  return (
    <>
      <p>{group.note}</p>
      {group.rule && <code>{group.rule}</code>}
      {arm ? (
        <>
          <div className="lgSource">
            {longPanel && (
              <div className="lgVariants">
                <button aria-pressed={!isLong} onClick={() => setPicked(false)}>
                  {t('Breve', 'Short')}
                </button>
                <button aria-pressed={!!isLong} onClick={() => setPicked(true)}>
                  {t('Esteso', 'Long')}
                </button>
              </div>
            )}
            GPQA · {isLong ? t('Esteso', 'Long') : t('Breve', 'Short')} · {name} · {done}/{panel.ids.length} ·{' '}
            {working
              ? 'Live'
              : done === panel.ids.length
                ? t('Completato', 'Complete')
                : done
                  ? t('Parziale', 'Partial')
                  : t('In coda', 'Queued')}
          </div>
          {!coupling && !finalDecoders.includes(name) && (
            <StopLogits panel={panel} arm={arm} t={t} fmt={fmt} />
          )}
          {interaction && (
            <p>
              {t('Media di |Δ|', 'Mean |Δ|')} · {fmt(interaction.meanAbsolute, 6)} · {interaction.count}/
              {panel.ids.length}
            </p>
          )}
          {finalNames.includes(name) ? (
            <FinalPanel panel={panel} t={t} fmt={fmt} />
          ) : (
            !isLong && (
              <ShortEvidence
                key={group.batch?.version ?? name}
                panel={panel}
                selected={name}
                coupling={coupling}
                batch={group.batch}
                t={t}
                fmt={fmt}
              />
            )
          )}
        </>
      ) : (
        <p>{t('Dati della lane non disponibili.', 'Panel data unavailable.')}</p>
      )}
    </>
  )
}
