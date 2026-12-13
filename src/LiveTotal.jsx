import { finalDecoders } from './finalGpqa.js'
import { decoders } from './h33Lane.js'
import { hint } from './UltimaTips.jsx'
import { useState } from 'react'
import { Activity, Columns3, Search } from 'lucide-react'
import { aggregatePanels, ultimaStandings } from './confirmationStats'
import useTabPreference from './useTabPreference'

export default function LiveTotal({
  lang,
  lanes,
  panels,
  names,
  title,
  panelTitles,
  control,
  pacingChange,
  pilot = false,
}) {
  const { t, fmt } = lang
  const [query, search] = useState('')
  const [full, setFull] = useTabPreference('ultima.fullMetrics', false, (v) => typeof v === 'boolean')
  const [scope, setScope] = useTabPreference(pilot ? 'pilot.scope' : 'ultima.scope', 'all', (v) =>
    ['all', 'pure'].includes(v),
  )
  const references = [
    'Original',
    'H1',
    'H2',
    'H10',
    'Timer',
    'H7.3',
    'H16',
    'H16.3',
    'H33.1',
    'H33-Top2',
    'H33-Review',
    'H34-Control',
  ]
  const [ref, setRef] = useTabPreference(
    pilot ? 'pilot.ref' : names.includes('H7.3') ? 'short.ref' : 'ultima.ref',
    'Original',
    (v) => references.includes(v) && names.includes(v),
  )
  const selected = names
    .map((_, i) => i)
    .filter(
      (i) => pilot || scope === 'all' || !['H10', 'Timer', ...decoders, ...finalDecoders].includes(names[i]),
    )
  const labels = selected.map((i) => names[i])
  const base = labels.includes(ref) ? ref : 'Original'
  const reports = panels.map((p) => ({ ids: p.ids, arms: selected.map((i) => p.arms[i]) }))
  const { rows, count, order, graded, preview, included } = pilot
    ? aggregatePanels(lanes, reports, labels, labels.indexOf(base), { pilot })
    : ultimaStandings(lanes, reports, labels, labels.indexOf(base))
  const name = (n) => (n === 'Original' ? lang.names[0] : n)
  // Filter the finished ordering so searching cannot change a score or rank.
  const needle = query.trim().toLowerCase()
  const visible = order.filter(
    (i) => !needle || [name(labels[i]), labels[i]].some((s) => s.toLowerCase().includes(needle)),
  )
  const pct = (n) => (n == null ? '—' : (n < 0 ? '+' : n > 0 ? '−' : '') + fmt(Math.abs(n), 1) + '%')
  const number = (n, key) => (key === 'ms' ? fmt(n / 1000, 1) + ' s' : fmt(n))
  const ranked = order.filter((i) => rows[i]?.rank != null).length
  const prior = Object.entries(pacingChange?.prior ?? {}).filter(([arm]) => labels.includes(arm))
  const n = lanes.reduce((sum, l) => sum + l.ids.filter((id) => !l.calibration.includes(id)).length, 0)
  const decisions = panels.flatMap((p) => p.arms.find((a) => a.name === 'H10')?.rows.filter(Boolean) ?? [])
  const current = panels.find((p) => ['starting', 'running'].includes(p.status))
  const working = current?.arms[current.active]?.name
  const columns = [
    ['version', t('Versione', 'Version')],
    ...(!pilot && full ? [['graded', t('Valutate', 'Graded')]] : []),
    ['correct', t('Corrette', 'Correct')],
    ['efficiency', t('Efficienza', 'Efficiency')],
    ['accuracy', t('Accuratezza', 'Accuracy')],
    ['wrong', t('Errate', 'Wrong')],
    ['unfinished', t('Limite', 'Limit')],
    ['invalid', t('Formato', 'Format')],
    ...(pilot || full ? [['pairs', t('Coppie', 'Pairs')]] : []),
    ['gains', t('Guadagni', 'Gains')],
    ['losses', t('Perdite', 'Losses')],
    ['reasoning', t('Ragionamento', 'Reasoning')],
    ['tokens', t('Token totali', 'Total tokens')],
    ['ms', pilot ? t('Tempo', 'Time') : t('Attivo', 'Active')],
    ...(!pilot && full
      ? [
          ['pause', t('Pause', 'Pauses')],
          ['elapsed', t('Trascorso', 'Elapsed')],
        ]
      : []),
  ]
  const explain = (key, title) => (pilot ? {} : hint(t, key, title))
  return (
    <section className={'panel rOverall' + (!pilot && !full ? ' oCompact' : '')}>
      <div className="row">
        <h2>
          <Activity />
          {title}
        </h2>
        <div className="overallTools">
          {!pilot && (
            <label className="oFind">
              <Search aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder={t('Cerca versione', 'Find version')}
                aria-label={t('Cerca in classifica', 'Search ranking')}
              />
            </label>
          )}
          {control}
          {!pilot && (
            <select
              aria-label={t('Modalità', 'Mode')}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="all">{t('Tutte le versioni', 'All versions')}</option>
              <option value="pure">{t('Solo pesi statici', 'Static weights only')}</option>
            </select>
          )}
          <select
            {...(!pilot && hint(t, 'reference', t('Riferimento', 'Reference'), false))}
            aria-label={t('Riferimento', 'Reference')}
            value={base}
            onChange={(e) => setRef(e.target.value)}
          >
            {references
              .filter((v) => labels.includes(v))
              .map((v) => (
                <option key={v} value={v}>
                  vs {name(v)}
                </option>
              ))}
          </select>
          {!pilot && (
            <button className="oMetrics" aria-pressed={full} onClick={() => setFull(!full)}>
              <Columns3 aria-hidden="true" />
              {t('Tutte le metriche', 'All metrics')}
            </button>
          )}
        </div>
      </div>
      <div className="oSubtitle">
        {!ranked ? (
          t(
            'La classifica si apre quando l’originale e una variante completano la stessa lane.',
            'Ranks appear when Original and one variant finish the same panel.',
          )
        ) : (
          <>
            {!pilot && lanes.length > 1 && <strong>{included.map((i) => panelTitles[i]).join(' + ')}</strong>}
            <span {...explain('shared', t('Domande comuni', 'Shared questions'))}>
              {count}/{n} {t('domande comuni', 'shared questions')}
            </span>
            <span {...explain('ranked', t('In classifica', 'Ranked'))}>
              {ranked}/{labels.length} {t('in classifica', 'ranked')}
            </span>
          </>
        )}
      </div>
      {prior.length > 0 && (
        <div className="oSubtitle">
          <strong>{t('Esteso · Cambio di ritmo', 'Long · Pacing change')}</strong>
          <span>
            {prior.map(([arm, ids]) => arm + ' · ' + ids.length).join(', ')}{' '}
            {t(
              'prove con pause, poi senza. Il tempo attivo esclude le pause ma può risentire del carico.',
              'trials with pauses, then none. Active time excludes pauses but can vary with load.',
            )}
          </span>
        </div>
      )}
      {preview && (
        <div className="oPreview">
          <strong {...explain('preview', t('Stima', 'Estimate'))}>
            <Activity aria-hidden="true" /> {t('Stima', 'Estimate')} · {name(preview.name)}
          </strong>
          <span>
            {panelTitles[preview.index]} · {preview.done}/{preview.size} {t('valutate', 'graded')}
          </span>
          <span>
            {preview.correct}/{preview.done} {t('corrette', 'correct')}
          </span>
          <b>
            {preview.rank != null
              ? t(
                  `Posizione provvisoria ${preview.rank} su ${preview.versions}`,
                  `Projected rank ${preview.rank} of ${preview.versions}`,
                )
              : t('In attesa del confronto', 'Awaiting comparison')}
          </b>
        </div>
      )}
      <div className="tableBox" tabIndex={0} role="region" aria-label={title}>
        <table className="rScores oTable" aria-label={title}>
          <thead>
            <tr>
              {columns.map(([key, label]) => (
                <th key={key} scope="col">
                  <span {...explain(key, label)}>{label}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td className="oWait" colSpan={columns.length}>
                  {t('Nessuna versione trovata.', 'No matching versions.')}
                </td>
              </tr>
            )}
            {visible.map((i) => {
              const label = labels[i]
              const s = rows[i]
              const matched = s && !s.reference && s.paired > 0
              return (
                <tr key={label} className={s?.reference ? 'oBase' : !s ? 'oPending' : ''} data-rank={s?.rank}>
                  <th scope="row">
                    <span className="oRank">{s?.rank ?? '—'}</span>
                    <span {...explain(label, name(label))}>{name(label)}</span>
                    {working === label && <Activity className="gain" aria-label="Live" />}
                  </th>
                  {!pilot && full && (
                    <td>
                      {graded[i]}/{n}
                    </td>
                  )}
                  {!s ? (
                    columns.slice(!pilot && full ? 2 : 1).map(([key]) => <td key={key}>—</td>)
                  ) : (
                    <>
                      <td>
                        {s.correct}/{s.done}
                      </td>
                      <td>{s.efficiency == null ? '—' : pct(-s.efficiency)}</td>
                      <td>
                        <span className="oTrack" aria-hidden="true">
                          <i style={{ width: (s.correct / s.done) * 100 + '%' }} />
                        </span>
                        {fmt((100 * s.correct) / s.done, 1)}%
                      </td>
                      <td>{s.wrong}</td>
                      <td>{s.unfinished}</td>
                      <td>{s.invalid}</td>
                      {(pilot || full) && <td>{matched ? s.paired : '—'}</td>}
                      <td className={matched && s.gain ? 'rBest' : ''}>{matched ? s.gain : '—'}</td>
                      <td className={matched && s.loss ? 'oLoss' : ''}>{matched ? s.loss : '—'}</td>
                      {['reasoning', 'tokens', 'ms'].map((key, j) => (
                        <td key={key}>
                          {number(s[key], key)}
                          <small>
                            {matched
                              ? pct(s.current[['reasoningSavings', 'tokenSavings', 'timeSavings'][j]])
                              : '—'}
                          </small>
                        </td>
                      ))}
                      {!pilot && full && (
                        <>
                          <td>{number(s.pauseMs, 'ms')}</td>
                          <td>{number(s.wallMs, 'ms')}</td>
                        </>
                      )}
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {labels.includes('H10') && decisions.length > 0 && (
        <p className="oDecisions" {...explain('rho', 'H10 · ρ')}>
          H10 → H1 × {decisions.filter((r) => r.selected === 1).length} · H2 ×{' '}
          {decisions.filter((r) => r.selected === 2).length} ·{' '}
          {t('Dati sufficienti per ρ', 'Enough history for ρ')} {decisions.filter((r) => r.signal).length}/
          {decisions.length}
          {pilot &&
            t(
              ' · Stesse 16 sequenze di H1. Cambia solo il tempo misurato.',
              ' · All 16 sequences matched H1. Only measured time differed.',
            )}
        </p>
      )}
      <details>
        <summary>{t('Come leggiamo la classifica', 'How to read the ranking')}</summary>
        {!pilot && (
          <p>
            {t(
              'La ricerca conserva la posizione. Seleziona “Tutte le metriche” per vedere anche risposte valutate, coppie, pause e tempo trascorso. La stima usa solo le domande già svolte. Ogni versione entra in classifica a fine lane. Le lane successive entrano nel totale quando tutte le versioni selezionate hanno finito.',
              'Search preserves ranks. All metrics shows graded answers, pairs, pauses and elapsed time. The estimate compares matching questions in the current panel. Each version joins the ranking after finishing the panel. Later panels enter the overall ranking once every selected version finishes them.',
            )}
          </p>
        )}
        <p>
          {pilot
            ? t(
                'Prima chi conserva tutte le corrette senza aumentare le errate. Poi più corrette, meno perdite, meno errate, meno errori di formato ed efficienza.',
                'Versions preserving all correct answers without adding net wrong answers come first. Then more correct answers, fewer losses, wrong answers and format errors, then efficiency.',
              )
            : t(
                'Prima meno risposte corrette perse rispetto all’originale, poi più corrette, poi meno risposte incomplete o non valide.',
                'First, fewer correct answers lost vs Original. Then more correct answers, then fewer timeouts and format errors combined.',
              )}{' '}
          {t(
            'A parità conta l’efficienza su tempo attivo (50%), ragionamento (25%) e token totali (25%).',
            'Efficiency breaks ties using active time (50%), reasoning (25%) and total tokens (25%).',
          )}
        </p>
        <p>
          {t(
            'Efficienza rispetto all’originale per gruppo, pesata per numero di domande. Positivo indica risparmio. Il selettore cambia solo Δ, guadagni e perdite. Le soglie si verificano separatamente per gruppo.',
            'Efficiency uses savings vs original per panel, weighted by question count. Positive means savings. The reference changes only deltas, gains and losses. Each panel has its own threshold check.',
          )}
        </p>
      </details>
    </section>
  )
}
