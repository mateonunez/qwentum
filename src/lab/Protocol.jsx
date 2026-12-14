import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { StudyVisuals, testFor } from '../ReplayArchive.jsx'
import { format, label } from '../library/Labels.js'
import { labLink } from './contract.js'
import '../lab-gallery.css'

export default function Protocol({ record: r, records, t, lang, share, settings }) {
  const local = r.kind === 'local'
  const study = r.kind === 'study'
  const n = study && Number(r.id.slice(1))
  const steps = [
    [t('Meccanismo', 'Mechanism'), r.rule || r.summary[lang]],
    [t('Controllo', 'Control'), r.control],
    [t('Previsione', 'Prediction'), r.criterion],
    [t('Requisito', 'Prerequisite'), r.prerequisite?.[lang]],
    [
      r.kind === 'study' && r.runs > 0 ? t('Evidenza', 'Evidence') : t('Descrizione', 'Description'),
      !local && r.rule && r.summary[lang],
    ],
    [t('Decisione', 'Decision'), r.review?.reason?.[lang] || (r.status && label(r.status, lang))],
    [t('Test decisivo', 'Decisive test'), r.falsifier || r.test?.[lang] || (study && testFor(n, t))],
  ].filter(([, value]) => value)
  const [step, inspect] = useState(
    settings[0] === 'step' && Number(settings[1]) < steps.length ? Number(settings[1]) : 0,
  )
  const group = records.filter((s) => s.kind === 'study' && s.review?.action === r.review?.action)
  const highest = Math.max(1, ...group.map((s) => s.runs))
  return (
    <>
      {local && (
        <small>
          {r.reference} → {r.id} ·{' '}
          {r.lab
            ? t('Test proposto', 'Proposed test')
            : t(
                'Formato precedente. Crea una revisione per aggiungere stime.',
                'Legacy format. Revise to add estimates.',
              )}
        </small>
      )}
      {study && r.runs > 0 && (
        <div className="raCard">
          <StudyVisuals n={n} t={t} fmt={(x, d) => format(x, lang, d)} />
        </div>
      )}
      <div className="lxFlow">
        <div>
          {steps.map(([name], i) => (
            <span key={name}>
              {!!i && <ArrowRight />}
              <button aria-pressed={i === step} onClick={() => inspect(i)}>
                {i + 1} · {name}
              </button>
            </span>
          ))}
        </div>
        <p aria-live="polite">{steps[step][1]}</p>
      </div>
      {study && (
        <>
          <div className="lxLine">
            <strong>
              {t('Prove archiviate', 'Archived runs')} · {r.id} · {r.runs}
            </strong>
            <span>
              {label(r.review.action, lang)} · {group.length} {t('studi', 'studies')}
            </span>
          </div>
          <div className="lxStudies">
            {group.map((s) => (
              <a
                key={s.id}
                aria-current={s.id === r.id ? 'page' : undefined}
                href={labLink(s.id, lang)}
                title={s.title[lang] + ' · ' + s.runs}
                aria-label={s.id + ' · ' + s.title[lang] + ' · ' + s.runs}
              >
                <b>{s.runs}</b>
                <i style={{ height: (45 * s.runs) / highest }} />
                {s.id}
              </a>
            ))}
          </div>
          <small>
            {t(
              'Altezza = numero di prove con la stessa decisione di revisione. Apri uno studio per esaminarlo. Le prove possono riusare i dati.',
              'Height counts runs per study with the same review decision. Open a study to inspect it. Runs may reuse data.',
            )}
          </small>
          {r.digest && (
            <code>
              {r.id} · SHA-256 {r.digest}
            </code>
          )}
        </>
      )}
      {(!study || !r.runs) && !local && (
        <p className="lxNote">
          {study
            ? t('Nessuna prova archiviata.', 'No archived runs.')
            : r.kind === 'method'
              ? t('Manca un gruppo GPQA completo per il confronto.', 'A complete GPQA panel is missing.')
              : t(
                  'Manca un modello di costo verificabile per questa proposta.',
                  'No verified cost model for this proposal.',
                )}
        </p>
      )}
      {share(['step', step])}
    </>
  )
}
