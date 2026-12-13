import { hint } from './UltimaTips.jsx'
import { useState } from 'react'
import { compareQuestions, excludeCalibration } from './confirmationStats.js'
import { extraControls, signedInteraction } from './shortExtension.js'
import spec from '../benchmark/short-extension-v2.json'
import './short-evidence.css'

function signed(n, fmt, places = 0) {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), places)
}

function result(row, t) {
  const label = {
    correct: t('Corretta', 'Correct'),
    wrong: t('Errata', 'Wrong'),
    invalid: t('Formato', 'Invalid'),
    unfinished: t('Limite', 'Limit'),
  }[row.status]
  return row.choice == null ? label : label + ' · ' + 'ABCD'[row.choice]
}

function PairedRow({ panel, name, reference, signs, selected, fmt, t }) {
  const arms = [reference, name].map((n) => panel.arms.find((a) => a.name === n))
  if (!arms.every(Boolean)) return null
  const {
    count,
    stats: [base, current],
    cases,
  } = compareQuestions({ ids: panel.ids, arms })
  const newWrong = cases.filter(
    ({ ready, rows: [a, b] }) => ready && a.status !== 'wrong' && b.status === 'wrong',
  ).length
  const newInvalid = cases.filter(
    ({ ready, rows: [a, b] }) => ready && a.status !== 'invalid' && b.status === 'invalid',
  ).length
  const cells = count
    ? [
        panel.ids.length === 1 ? result(arms[1].rows[0], t) : current.correct + '/' + count,
        current.fixes + current.deliveries,
        current.losses,
        newWrong,
        newInvalid,
        signed(current.reasoning - base.reasoning, fmt),
        signed(current.tokens - base.tokens, fmt),
        signed((current.ms - base.ms) / 1000, fmt, 1) + ' s',
      ]
    : Array(8).fill('—')
  return (
    <tr className={selected === name ? 'seHighlight' : ''}>
      <th scope="row">
        <span {...hint(t, name, name)}>{name}</span> {signs && <b>{signs}</b>}
      </th>
      {cells.map((value, i) => (
        <td key={i}>{value}</td>
      ))}
    </tr>
  )
}

export default function ShortEvidence({ panel, selected, t, fmt, coupling = false, batch }) {
  const primary = batch?.baseline ?? (coupling ? spec.baseline : 'Original')
  const [reference, setRef] = useState(null)
  const [omit, setOmit] = useState(0)
  const [question, setQuestion] = useState('')
  const sensitivity = batch?.excluded ?? (coupling ? spec.sensitivity.excluded : [])
  const groups = [[], sensitivity, ...(batch?.audit?.extraExclusions ?? [])]
  const excluded = question ? panel.ids.filter((id) => id !== Number(question)) : (groups[omit] ?? [])
  const subset = excludeCalibration(panel, excluded)
  subset.arms.forEach((a, i) => {
    a.name = panel.arms[i].name
  })
  const controls = extraControls(batch, panel)
  const direct = batch?.audit?.direct
  const preferred = controls.includes(direct) ? direct : primary
  const base = [primary, ...controls, 'Original'].includes(reference) ? reference : preferred
  const referenceRow = question && subset.arms.find((arm) => arm.name === base)?.rows[0]
  const { points, mean } = signedInteraction(panel, excluded)
  const cells = batch?.configs ?? (coupling ? [...spec.configs, spec.reused] : [{ name: selected }])
  const symbol = (x) => (x > 0 ? '+' : '−')
  const replay = spec.replay
  const peak = Math.max(Number.EPSILON, ...points.map(({ value }) => Math.abs(value)))
  return (
    <div className="seEvidence">
      <div className="seTools">
        <strong>
          {coupling ? t('Interazione tra strati', 'Layer interaction') : 'GPQA · ' + t('Breve', 'Short')}
        </strong>
        {primary !== 'Original' ? (
          <>
            <select
              aria-label={t('Riferimento ', 'Reference ') + (coupling ? 'H24' : 'v' + batch.version)}
              value={base}
              onChange={(e) => setRef(e.target.value)}
            >
              <option value={primary}>vs {primary}</option>
              {direct && !controls.includes(direct) && (
                <option disabled value={direct}>
                  vs {direct} · {t('in attesa', 'pending')}
                </option>
              )}
              {controls.map((name) => (
                <option key={name} value={name}>
                  vs {name}
                </option>
              ))}
              <option value="Original">vs {t('Originale', 'Original')}</option>
            </select>
            {batch && (
              <select
                aria-label={t('Domanda', 'Question') + ' · v' + batch.version}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              >
                <option value="">{t('Tutte le domande', 'All questions')}</option>
                {panel.ids.map((id) => (
                  <option value={id} key={id}>
                    E{id}
                    {batch.inspect.includes(id) ? ' · ' + t('Verifica', 'Check') : ''}
                  </option>
                ))}
              </select>
            )}
            {groups.length > 2 && !question ? (
              <select
                aria-label={t('Sensibilità', 'Sensitivity') + ' · v' + batch.version}
                value={omit}
                onChange={(e) => setOmit(Number(e.target.value))}
              >
                {groups.map((ids, i) => (
                  <option key={i} value={i}>
                    {i
                      ? t('Escludi ', 'Omit ') + ids.map((id) => 'E' + id).join(' · ')
                      : t('Nessuna esclusione', 'No exclusions')}
                  </option>
                ))}
              </select>
            ) : (
              sensitivity.length > 0 &&
              !question && (
                <label>
                  <input
                    type="checkbox"
                    checked={omit === 1}
                    onChange={(e) => setOmit(Number(e.target.checked))}
                  />
                  {t('Escludi ', 'Omit ')}
                  {sensitivity.map((id) => 'E' + id).join(' · ')}
                </label>
              )
            )}
          </>
        ) : (
          <span>vs {t('Originale', 'Original')}</span>
        )}
      </div>
      {referenceRow && (
        <p>
          {base} · E{question} · {result(referenceRow, t)} · {fmt(referenceRow.reasoning)}{' '}
          {t('di ragionamento', 'reasoning')} · {fmt(referenceRow.emitted)} {t('totali', 'total')} ·{' '}
          {fmt(referenceRow.ms / 1000, 1)} s
        </p>
      )}
      {coupling && (
        <>
          <p>
            {t(
              'Riga di chiusura H7.3 fissa. I segni indicano gli strati 38 e 39. La coppia −− riusa H23.',
              'The H7.3 closing row stays fixed. Signs refer to layers 38 and 39. The −− pair reuses H23.',
            )}
          </p>
          <div className="seContrast">
            <span {...hint(t, 'interaction', 'I')}>I = (z₊₊ + z₋₋ − z₊₋ − z₋₊) / 4</span>
            <strong>
              {t('Media con segno', 'Signed mean')} {mean == null ? '—' : signed(mean, fmt, 6)}
            </strong>
            <span>
              {points.length}/{subset.ids.length} {t('quartetti', 'quartets')}
            </span>
          </div>
          {!!points.length && (
            <div className="seValues">
              {points.map(({ id, value }) => (
                <div key={id}>
                  <span>E{id}</span>
                  <span className="seAxis" aria-hidden="true">
                    <i
                      style={{
                        width: (50 * Math.abs(value)) / peak + '%',
                        [value < 0 ? 'right' : 'left']: '50%',
                      }}
                    />
                  </span>
                  <b>{signed(value, fmt, 6)}</b>
                </div>
              ))}
            </div>
          )}
          <p>
            {t(
              'z è il logit di chiusura prima del primo token. I misura solo la non additività su questo prefisso.',
              'z is the stop logit before the first token. I measures non-additivity at this prefix only.',
            )}{' '}
            {t('Scarto massimo osservato', 'Observed maximum difference')} · {t('Originale', 'Original')} / H9
            · {fmt(replay.maxAbsDifference, 5)} ({replay.n}/{spec.ids.length}).
          </p>
        </>
      )}
      <div className="seScroll">
        <table>
          <thead>
            <tr>
              {[
                t('Versione', 'Version'),
                question ? t('Risposta', 'Answer') : t('Corrette', 'Correct'),
                t('Guadagni', 'Gains'),
                t('Perdite', 'Losses'),
                t('Nuove errate', 'New wrong'),
                t('Nuovi formati errati', 'New invalid'),
                t('Δ ragion.', 'Δ reasoning'),
                'Δ token' + t('', 's'),
                t('Δ attivo', 'Δ active'),
              ].map((label, i) => (
                <th scope="col" key={label}>
                  <span
                    {...hint(
                      t,
                      [
                        'version',
                        question ? 'answer' : 'correct',
                        'gains',
                        'losses',
                        'newWrong',
                        'newInvalid',
                        'reasoning',
                        'tokens',
                        'ms',
                      ][i],
                      label,
                    )}
                  >
                    {label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map(({ name, sign38, sign39 }) => (
              <PairedRow
                key={name}
                panel={subset}
                reference={base}
                name={name}
                fmt={fmt}
                t={t}
                selected={selected}
                signs={coupling && symbol(sign38) + symbol(sign39)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          'Totali sulle sole domande in comune. Δ negativo indica un risparmio.',
          'Totals on paired questions only. Negative deltas indicate savings.',
        )}
        {batch &&
          ' ' +
            t(
              'Test esplorativo. Per superare il riferimento servono zero perdite, nessuna nuova errata e nessun nuovo errore di formato.',
              'Exploratory. A better result requires zero losses, no new wrong answers and no new format errors.',
            )}
      </p>
    </div>
  )
}
