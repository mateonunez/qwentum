import { Activity } from 'lucide-react'
import { aggregatePanels } from './confirmationStats'
import useTabPreference from './useTabPreference'

export default function LiveTotal({ lang, lanes, panels, names, title, control, pilot = false }) {
  const { t, fmt } = lang
  const [scope, setScope] = useTabPreference(pilot ? 'pilot.scope' : 'ultima.scope', 'all', (v) =>
    ['all', 'pure'].includes(v),
  )
  const [ref, setRef] = useTabPreference(pilot ? 'pilot.ref' : 'ultima.ref', 'Original', (v) =>
    ['Original', 'H1', 'H2', 'H10', 'Timer'].includes(v),
  )
  const selected = names
    .map((_, i) => i)
    .filter((i) => pilot || scope === 'all' || !['H10', 'Timer'].includes(names[i]))
  const labels = selected.map((i) => names[i])
  const base = labels.includes(ref) ? ref : 'Original'
  const reports = panels.map((p) => ({ ids: p.ids, arms: selected.map((i) => p.arms[i]) }))
  const { rows, count, order, graded } = aggregatePanels(lanes, reports, labels, labels.indexOf(base))
  const name = (n) => (n === 'Original' ? lang.names[0] : n)
  const pct = (n) => (n == null ? '—' : (n < 0 ? '+' : n > 0 ? '−' : '') + fmt(Math.abs(n), 1) + '%')
  const number = (n, key) => (key === 'ms' ? fmt(n / 1000, 1) + ' s' : fmt(n))
  const measured = order.filter((i) => rows[i])
  const n = lanes.reduce((sum, l) => sum + l.ids.length, 0)
  const decisions = panels.flatMap((p) => p.arms.find((a) => a.name === 'H10')?.rows.filter(Boolean) ?? [])
  const current = panels.find((p) => ['starting', 'running'].includes(p.status))
  const working = current?.arms[current.active]?.name
  const columns = [
    t('Versione', 'Version'),
    ...(pilot ? [] : [t('Valutate', 'Graded')]),
    t('Corrette', 'Correct'),
    t('Efficienza', 'Efficiency'),
    t('Accuratezza', 'Accuracy'),
    t('Errate', 'Wrong'),
    t('Limite', 'Limit'),
    t('Formato', 'Format'),
    t('Coppie', 'Pairs'),
    t('Guadagni', 'Gains'),
    t('Perdite', 'Losses'),
    t('Ragionamento', 'Reasoning'),
    t('Token totali', 'Total tokens'),
    ...(pilot
      ? [t('Tempo', 'Time')]
      : [t('Attivo', 'Active'), t('Pause', 'Pauses'), t('Trascorso', 'Elapsed')]),
  ]
  return (
    <section className="panel rOverall">
      <div className="row">
        <h2>
          <Activity />
          {title}
        </h2>
        <div className="overallTools">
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
            aria-label={t('Riferimento', 'Reference')}
            value={base}
            onChange={(e) => setRef(e.target.value)}
          >
            {['Original', 'H1', 'H2', 'H10', 'Timer']
              .filter((v) => labels.includes(v))
              .map((v) => (
                <option key={v} value={v}>
                  vs {name(v)}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="oSubtitle">
        {measured.length === 0 ? (
          t(
            'In attesa della prima risposta. Le posizioni si assegnano sulle stesse domande.',
            'Awaiting the first answer. Ranks use shared questions only.',
          )
        ) : (
          <>
            {count}/{n} {t('domande comuni', 'shared questions')} · {measured.length}/{labels.length}{' '}
            {t('versioni con risultati', 'versions with results')}
            {count < n || measured.length < labels.length ? t(' · Provvisorio', ' · Provisional') : ''}
          </>
        )}
      </div>
      <div className="tableBox" tabIndex={0} role="region" aria-label={title}>
        <table className="rScores oTable" aria-label={title}>
          <thead>
            <tr>
              {columns.map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((i) => {
              const label = labels[i]
              const s = rows[i]
              const matched = s && !s.reference && s.paired > 0
              return (
                <tr key={label} className={s?.reference ? 'oBase' : !s ? 'oPending' : ''} data-rank={s?.rank}>
                  <th scope="row">
                    <span className="oRank">{s?.rank ?? '—'}</span>
                    {name(label)}
                    {working === label && <Activity className="gain" aria-label="Live" />}
                  </th>
                  {!pilot && (
                    <td>
                      {graded[i]}/{n}
                    </td>
                  )}
                  {!s ? (
                    columns.slice(pilot ? 1 : 2).map((key) => <td key={key}>—</td>)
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
                      <td>{matched ? s.paired : '—'}</td>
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
                      {!pilot && (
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
        <p className="oDecisions">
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
              'Valutate include tutte le risposte completate. Una volta disponibili coppie con l’originale, punteggi e costi usano solo le domande comuni alle versioni con dati.',
              'Graded counts all completed answers. Once comparable with Original, scores and costs use only questions shared by the versions with data.',
            )}
          </p>
        )}
        <p>
          {t(
            'Precedenza a chi conserva tutte le corrette senza aumentare le errate rispetto all’originale. Poi più corrette, meno perdite, meno errate e meno errori di formato. A parità vince il risparmio medio su tempo (50%), ragionamento (25%) e token totali (25%).',
            'Versions preserving every correct answer without adding net wrong answers vs original come first. Then more correct answers, fewer losses, fewer wrong answers and fewer format errors. Ties use average savings on time (50%), reasoning (25%) and total tokens (25%).',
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
