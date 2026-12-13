import { hint } from './UltimaTips.jsx'
import { Activity, Check, ChevronDown } from 'lucide-react'
import { extensionMethods, interactionAtStart, shortBatches } from './shortExtension.js'
import ShortEvidence from './ShortEvidence.jsx'
import geometry from '../benchmark/short-geometry-v1.json'
import './short-block.css'

export default function ShortBlock({ lang: { t, fmt }, extra, extended, selectShort, showing }) {
  const panel = extra.panels[0]
  const methods = extensionMethods(t)
  const interaction = interactionAtStart(extended)
  const done = panel.arms.reduce((n, a) => n + a.rows.filter(Boolean).length, 0)
  const h24 = panel.arms.filter((a) => a.name.startsWith('H24-'))
  const batches = shortBatches.filter((b) =>
    b.configs.every((c) => panel.arms.some((a) => a.name === c.name)),
  )
  const scheduled = new Set(batches.flatMap((b) => b.configs.map((c) => c.name)))
  const chips = (queued) =>
    panel.arms.map(({ name, rows }, i) => {
      if (scheduled.has(name) !== queued) return null
      const n = rows.filter(Boolean).length
      const live = extra.status === 'running' && panel.active === i
      const complete = n === panel.ids.length
      return (
        <a
          key={name}
          {...hint(t, name, name, false)}
          className={live ? 'live' : complete ? 'done' : ''}
          href={'#ultima/hypotheses/' + name + t('/it', '/en')}
        >
          {live ? <Activity /> : complete ? <Check /> : null}
          {name}{' '}
          <small>
            {n}/{panel.ids.length}
          </small>
        </a>
      )
    })
  return (
    <div className="shortBlock">
      <div className="shortTitle">
        <strong>{t('GPQA · Breve · Nuove varianti', 'GPQA · Short extension')}</strong>
        <span>
          +{panel.arms.length} {t('varianti', 'variants')} · {done}/{panel.ids.length * panel.arms.length}
        </span>
        <button className="uLink" onClick={selectShort} aria-pressed={showing}>
          {showing
            ? t('Mostra le 31 originali', 'Show original 31')
            : t('Confronta tutte le ', 'Compare all ') + extended.arms.length}
        </button>
      </div>
      <div className="shortArms">{chips(false)}</div>
      {!!batches.length && (
        <div className="shortArms shortBefore">
          <strong>{t('Dopo H12-R · Prima di GPQA Esteso', 'After H12-R · Before GPQA Long')}</strong>
          {chips(true)}
        </div>
      )}
      {batches.map((batch) => {
        const measured = batch.configs.reduce(
          (sum, { name }) => sum + panel.arms.find((a) => a.name === name).rows.filter(Boolean).length,
          0,
        )
        return (
          <details key={batch.version}>
            <summary>
              <ChevronDown />v{batch.version} · {batch.configs.map((c) => c.name).join(' / ')} · {measured}/
              {batch.generations}
            </summary>
            <ShortEvidence panel={extended} batch={batch} fmt={fmt} t={t} />
          </details>
        )
      })}
      {h24.length > 0 && (
        <details>
          <summary>
            <ChevronDown />
            H24 · {t('Accoppiamento di fase', 'Relative phase coupling')} ·{' '}
            {h24.flatMap((a) => a.rows).filter(Boolean).length}/{h24.length * panel.ids.length}
          </summary>
          <ShortEvidence panel={extended} coupling fmt={fmt} t={t} />
        </details>
      )}
      <details>
        <summary>
          <ChevronDown />
          {t('Metodi e controlli', 'Methods and checks')}
        </summary>
        <p>
          {t(
            'Stesse 11 domande e stesso budget. Esteso ripete tutte le versioni su altre 20 domande.',
            'Same 11 questions and budget. Long repeats every version on 20 different questions.',
          )}
        </p>
        <dl>
          {panel.arms.map(({ name }) => (
            <div key={name}>
              <dt {...hint(t, name, name)}>{name}</dt>
              <dd>{methods[name]}</dd>
            </div>
          ))}
        </dl>
        {interaction && (
          <p>
            <b>H23</b> ·{' '}
            {t(
              'Interazione media assoluta sul logit iniziale di chiusura',
              'Mean absolute interaction on the initial stop logit',
            )}
            {' · '}
            {fmt(interaction.meanAbsolute, 5)} · {interaction.count}/{panel.ids.length} · |H23 − H8 − H7.3 +{' '}
            {t('Originale', 'Original')}|
          </p>
        )}
        <p>
          <b>H21.1</b> · {t('Verifica offline', 'Offline screen')} · {geometry.transitions}{' '}
          {t('transizioni', 'transitions')}
          {' · '}
          {t('Errore medio assoluto', 'Mean absolute error')} {fmt(geometry.baselineMAE, 4)} →{' '}
          {fmt(geometry.geometryMAE, 4)}
          {' · '}
          {t('Migliora su', 'Improved on')} {geometry.wins}/{geometry.questions} {t('domande', 'questions')}.{' '}
          {t('Soglia di 5/6 non raggiunta.', 'Below the 5/6 threshold.')}
        </p>
        <p>
          {t('In preparazione', 'Pending')} · <b>H20</b> {t('serve accesso al router', 'needs router access')}{' '}
          · <b>H22</b> {t('serve un modello donatore', 'needs a donor model')}
        </p>
      </details>
    </div>
  )
}
