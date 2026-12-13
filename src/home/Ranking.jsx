import { useState } from 'react'
import { ChartNoAxesColumn, ChevronRight, Search } from 'lucide-react'
import { hint } from '../UltimaTips'
import { leaderboard } from './model.js'

export default function Ranking({ lang: { t, fmt }, names, panel, short, long, pick, supplement }) {
  const [combined, combine] = useState(false)
  const [ref, compare] = useState('Original')
  const [query, search] = useState('')
  const [details, expand] = useState(false)
  const pool = combined ? long : panel
  const base = pool.arms.some((a) => a.name === ref && a.rows.every(Boolean)) ? ref : 'Original'
  const result = leaderboard(panel, short, long, combined, base)
  const { order, rows, graded, included, count, preview } = result
  const listed = order.filter((i) =>
    [result.names[i], names[result.names[i]]].some((v) =>
      v.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  )
  const n = combined ? short.n + long.n : panel.n
  const gain = (v, suffix = '%') =>
    v == null ? '—' : (v > 0 ? '−' : v < 0 ? '+' : '') + fmt(Math.abs(v), 1) + suffix
  const columns = [
    ['correct', t('Corrette', 'Correct')],
    ['losses', t('Perse', 'Lost')],
    ['gains', t('Correzioni', 'Fixes')],
    ['gains', t('Recuperi', 'Recovered')],
    ['wrong', t('Errate', 'Wrong')],
    ['invalid', t('Formato', 'Format')],
    ['unfinished', t('Limite', 'Limit')],
    ['efficiency', t('Efficienza', 'Efficiency')],
    ['reasoning', t('Ragionamento', 'Reasoning')],
    ['tokens', t('Totali', 'Tokens')],
    ['ms', t('Attivo', 'Active')],
    ['throughput', 'tok/s'],
    ['elapsed', t('Trascorso', 'Elapsed')],
  ]
  const visible = (i) => details || ![4, 5, 6, 12].includes(i)
  return (
    <section className="hmPanel hmRanking" id="home-ranking">
      <div className="hmLine">
        <h2>
          <ChartNoAxesColumn />
          {t('Classifica', 'Ranking')}
        </h2>
        <div className="hmPills">
          {!supplement && (
            <>
              <button aria-pressed={!combined} onClick={() => combine(false)}>
                {t('Questa prova', 'This panel')}
              </button>
              <button aria-pressed={combined} onClick={() => combine(true)}>
                {t('Entrambe le GPQA', 'Both GPQA panels')}
              </button>
            </>
          )}
          <button aria-pressed={details} onClick={() => expand(!details)}>
            {t('Tutte le metriche', 'All metrics')}
          </button>
        </div>
      </div>
      <div className="hmLine hmRankTools">
        <span>
          {rows.filter(Boolean).length}/{rows.length} {t('in classifica', 'ranked')} · {count}/{n}{' '}
          {t('domande comuni', 'shared questions')}
          {combined && included.length < 2 && ' · ' + t('Solo Breve per ora', 'Short only so far')}
        </span>
        <label className="hmSearch">
          <Search />
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            aria-label={t('Cerca in classifica', 'Search ranking')}
            placeholder={t('Trova versione', 'Find version')}
          />
        </label>
        <select
          aria-label={t('Riferimento', 'Reference')}
          value={base}
          onChange={(e) => compare(e.target.value)}
        >
          {pool.arms
            .filter((a) => a.rows.every(Boolean))
            .map((a) => (
              <option key={a.name} value={a.name}>
                vs {a.name}
              </option>
            ))}
        </select>
      </div>
      {preview && (
        <div className="hmEst">
          {t('Stima', 'Estimate')} · {preview.name} · {names[preview.name]} · {preview.done}/{preview.size}{' '}
          {t('valutate', 'graded')} · {preview.correct} {t('corrette', 'correct')}{' '}
          {preview.rank != null && ' · #' + preview.rank}
        </div>
      )}
      <div className="hmScroll">
        <table>
          <thead>
            <tr>
              <th>{t('Versione', 'Version')}</th>
              {columns.map(
                ([key, title], i) =>
                  visible(i) && (
                    <th key={title}>
                      <span {...hint(t, i === 2 ? 'fixes' : i === 3 ? 'recoveries' : key, title)}>
                        {title}
                      </span>
                    </th>
                  ),
              )}
            </tr>
          </thead>
          <tbody>
            {listed.map((i) => {
              const name = result.names[i],
                s = rows[i]
              const diff = s?.current
              const rate = s?.ms ? (1000 * s.tokens) / s.ms : null
              const change = (x, d) => (
                <>
                  {x}
                  <small>{!s.reference && gain(d)}</small>
                </>
              )
              const values = s && [
                <b>
                  {s.correct}/{count}
                </b>,
                s.reference ? '—' : diff.losses,
                s.reference ? '—' : diff.fixes,
                s.reference ? '—' : diff.deliveries,
                s.wrong,
                s.invalid,
                s.unfinished,
                (s.efficiency > 0 ? '+' : '') + fmt(s.efficiency, 1) + '%',
                change(fmt(s.reasoning), diff.reasoningSavings),
                change(fmt(s.tokens), diff.tokenSavings),
                change(fmt(s.ms / 1000, 1) + ' s', diff.timeSavings),
                rate == null ? '—' : fmt(rate, 1),
                fmt(s.wallMs / 1000, 1) + ' s',
              ]
              return (
                <tr key={name} className={s?.rank === 1 ? 'winner' : s?.reference ? 'base' : ''}>
                  <th>
                    <button onClick={() => pick(name)}>
                      <small>{s?.rank ?? '·'}</small>
                      <span>
                        <strong>{name}</strong>
                        <em>{names[name]}</em>
                      </span>
                      <ChevronRight />
                    </button>
                  </th>
                  {values ? (
                    values.map(
                      (val, k) =>
                        visible(k) && (
                          <td
                            key={k}
                            className={
                              k === 1 && diff.losses ? 'hmBad' : k === 2 && diff.fixes ? 'hmGood' : ''
                            }
                          >
                            {val}
                          </td>
                        ),
                    )
                  ) : (
                    <td colSpan={columns.filter((_, k) => visible(k)).length}>
                      {graded[i]}/{n} · {t('In attesa', 'Pending')}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
        {!listed.length && <p className="hmEmpty">{t('Nessuna versione trovata', 'No matching versions')}</p>}
      </div>
      <details>
        <summary>{t('Come leggere la classifica', 'How to read the ranking')}</summary>
        <p>
          {t(
            'Prima le minori perdite rispetto all’Originale, poi le corrette, i casi incompleti o non validi e infine l’efficienza. Il riferimento cambia solo i confronti. Efficienza storica calcolata per metà sul tempo attivo e per un quarto ciascuno su ragionamento e token totali. Le durate risentono delle condizioni della macchina.',
            'Fewer losses vs Original first, then more correct, fewer invalid or unfinished answers, then efficiency. Changing the reference only changes comparisons. Historical efficiency weights active time at 50%, reasoning and total tokens at 25% each. Timing varies with machine conditions.',
          )}
        </p>
      </details>
    </section>
  )
}
