import { useState } from 'react'
import { Activity, Download, ChevronDown } from 'lucide-react'
import { totals, paired } from './costMetrics'
import useReport from './useReport'
import './efficiency.css'

function config(c, t) {
  const phi = c.phi == null ? '' : c.phi + '°'
  if (c.gain) return [phi, t('Scala', 'Scale') + ' ×' + c.gain.toFixed(3)].filter(Boolean).join(' · ')
  if (!c.a && !c.b) return phi || t('Originale', 'Original')
  return [phi, 'α ' + c.a, 'β ' + c.b].filter(Boolean).join(' · ')
}

function Session({ arms, t, fmt, split, plan, items }) {
  const dev = split === 'dev'
  const [extra, setExtra] = useState(false)
  const fallback = !!plan && extra
  const origin = arms[0]
  const active = arms.at(-1)
  const describe = (s) =>
    ({
      correct: t('Corretta', 'Correct'),
      wrong: t('Errata', 'Wrong'),
      unfinished: t('Limite', 'Limit'),
      invalid: t('Formato', 'Format'),
    })[s]
  const rowCell = (r) => {
    if (!r) return '—'
    const state = fallback && r.fallback ? r.fallback.status : r.status
    return (
      <>
        <span className={state === 'correct' ? 'gain' : state === 'wrong' ? 'decline' : ''}>
          {describe(state)}
          {fallback && r.fallback ? ' *' : ''}
        </span>
        <small>{r.emitted + (fallback ? (r.fallback?.emitted ?? 0) : 0)} tok</small>
      </>
    )
  }
  const view = arms.map((arm) => totals(arm.rows))
  const ratio = (n) => (n > 0 ? '+' : '') + fmt(n * 100) + '%'
  return (
    <section className="panel trComparison">
      <div className="row">
        <h2>
          {dev
            ? t('Sviluppo · GPQA Main e Diamond', 'Development · GPQA Main and Diamond')
            : 'GPQA Extended · E' + (Number(split.split('-')[0]) + 1) + '–E' + split.split('-')[1]}
        </h2>
        {plan && (
          <label>
            <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} />
            {t('Includi chiusura forzata', 'Include forced closure')}
          </label>
        )}
      </div>
      <div className="answerBands">
        {arms.map((a) => (
          <div key={a.tag}>
            <small>{config(a.config, t)}</small>
            <div className="answerCells">
              {Array.from({ length: a.n }, (_, i) => {
                const row = a.rows[i]
                const state = fallback && row?.fallback ? row.fallback.status : row?.status
                const mark = { correct: '✓', wrong: '×', unfinished: '…', invalid: '?' }[state] ?? '·'
                const title =
                  (dev ? '#' + items[i].id : 'E' + (Number(split.split('-')[0]) + i + 1)) +
                  ' · ' +
                  (describe(state) ?? t('In attesa', 'Pending'))
                return (
                  <span key={i} title={title} aria-label={title} data-state={state}>
                    {mark}
                  </span>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="trScroll">
        <table>
          <thead>
            <tr>
              <th>{t('Pesi', 'Weights')}</th>
              <th>{t('Corrette', 'Correct')}</th>
              <th>{t('Errate', 'Wrong')}</th>
              <th>{t('Limite', 'Limit')}</th>
              <th>{t('Formato', 'Format')}</th>
              <th>Token</th>
              <th>{t('Tempo', 'Time')}</th>
            </tr>
          </thead>
          <tbody>
            {arms.map((a, i) => {
              const v = view[i]
              const s = fallback ? totals(a.rows.map((r) => r.fallback ?? r)) : v
              return (
                <tr key={a.tag}>
                  <td>{config(a.config, t)}</td>
                  <td>{v.n ? s.correct + '/' + v.n : '—'}</td>
                  <td>{s.wrong}</td>
                  <td>{s.unfinished}</td>
                  <td>{s.invalid}</td>
                  <td>{v.emitted + (fallback ? v.extraTokens : 0)}</td>
                  <td>{fmt((v.ms + (fallback ? v.extraMs : 0)) / 1000)} s</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {arms.slice(1).map((a) => {
        const v = paired(origin.rows, a.rows, fallback)
        return (
          !!v.n && (
            <div className="readout" key={a.tag}>
              <strong>
                {config(a.config, t)} · {v.n}/{a.n} {t('coppie', 'pairs')}
              </strong>
              <p>
                {t('Errori corretti', 'Errors fixed')} {v.corrected} ·{' '}
                {t('Nuove risposte corrette da casi senza esito', 'New correct answers from unscored cases')}{' '}
                {v.delivered} · {t('Corrette perse', 'Correct answers lost')} {v.lost}
              </p>
              <p>
                Token {ratio(v.tokenRatio)} · {t('Tempo', 'Time')} {ratio(v.timeRatio)}
              </p>
            </div>
          )
        )
      })}
      <details className="protocol">
        <summary>
          {t('Risultati per domanda', 'Per-question results')}
          <ChevronDown />
        </summary>
        <div className="trScroll">
          <table>
            <thead>
              <tr>
                <th>GPQA</th>
                {arms.map((a) => (
                  <th key={a.tag}>{config(a.config, t)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: active.n }, (_, i) => (
                <tr key={i}>
                  <td>
                    {dev ? items[i].split + ' #' + items[i].id : 'E' + (Number(split.split('-')[0]) + i + 1)}
                  </td>
                  {arms.map((a) => (
                    <td key={a.tag}>{rowCell(a.rows[i])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {plan && (
        <p>
          {t(
            'Le domande provengono da Extended, escluse Main e Diamond. Il candidato e il controllo sono stati fissati prima della prova.',
            'These questions come from Extended outside Main and Diamond. The candidate and control were locked before the run.',
          )}{' '}
          {t(
            'Con la chiusura forzata, * indica una seconda richiesta dopo il limite. Sommiamo i token e il tempo di entrambe le richieste. Ogni versione usa il proprio prefisso.',
            'With forced closure enabled, * marks a second request after reaching the cap. Time and tokens include both requests. Each version uses its own prefix.',
          )}
        </p>
      )}
    </section>
  )
}

function ScaleResult({ arms, t, fmt }) {
  const [base, , scale] = arms
  if (!scale?.config.gain || !scale.finished) return null
  const p = paired(base.rows, scale.rows)
  const a = totals(base.rows),
    b = totals(scale.rows)
  const missed = scale.rows.filter(
    (r, i) => base.rows[i].status === 'unfinished' && r.status === 'wrong',
  ).length
  const replay = arms.map((arm) => totals(arm.rows).delivered).join(' · ')
  return (
    <div className="readout">
      <strong className="gain">
        E1–E12 · {t('Solo scala', 'Scale only')} ×
        {t(scale.config.gain.toFixed(5).replace('.', ','), scale.config.gain.toFixed(5))} ·{' '}
        {fmt(100 * p.tokenRatio)}% token
      </strong>
      <p>
        {t('Risposte corrette', 'Correct answers')} {a.correct} → {b.correct} ·{' '}
        {t('Casi incompleti diventati errori', 'Unfinished answers that became wrong')} {missed}
      </p>
      <p>
        {t(
          'Corrette con chiusura forzata (originale, combinazione, scala)',
          'Correct with forced closure (original, mix, scale)',
        )}{' '}
        · {replay}
      </p>
    </div>
  )
}

export default function Efficiency({ english }) {
  const t = (it, en) => (english ? en : it)
  const fmt = (v) => v.toFixed(1).replace('.', english ? '.' : ',')
  const [traj] = useReport('/trajectories.json', 5000)
  const [data, failed] = useReport('/efficiency.json', 5000)
  if (!data || !traj)
    return <p>{failed ? t('Dati non disponibili', 'Data unavailable') : t('Caricamento…', 'Loading…')}</p>
  const current = data.arms.at(-1)
  const running = ['starting', 'running'].includes(data.status)
  const status =
    {
      queued: t('In coda', 'Queued'),
      review: t('Analisi', 'Review'),
      interrupted: t('Interrotto', 'Interrupted'),
      complete: t('Completato', 'Complete'),
    }[data.status] ?? 'Live'
  const splits = [...new Set(data.arms.map((a) => a.split))].reverse()
  const traces = [...traj.arms, ...data.arms.filter((a) => a.trace).map((a) => ({ ...a, phi: a.config.phi }))]
  return (
    <div className="benchmark gpqa trajectories efficiency" lang={t('it', 'en')}>
      <div className="headline">
        <div>
          <h1>{t('Qualità e costo', 'Quality and cost')}</h1>
          <div className="meta">
            Qwen4 Compact · High · GPQA · EN · {data.budget} {t('token massimi', 'token cap')}
          </div>
        </div>
        <a className="outline" href="/efficiency.json" download>
          <Download />
          {t('Dati JSON', 'JSON data')}
        </a>
      </div>
      <section className="panel">
        <div className="row">
          <h2>
            <Activity />
            {t('Risposte generate', 'Generated answers')} ·{' '}
            {failed ? t('Dati non aggiornati', 'Stale data') : status}
          </h2>
          <small role="status">{new Date(data.updated).toLocaleTimeString(t('it-IT', 'en-GB'))}</small>
        </div>
        {data.status === 'complete' && (
          <ScaleResult arms={data.arms.filter((a) => a.split === '0-12')} {...{ t, fmt }} />
        )}
        {running && current && (
          <>
            <progress max={current.n} value={current.rows.length} aria-label={t('Avanzamento', 'Progress')} />
            <small>
              {config(current.config, t)} · {current.rows.length}/{current.n} ·{' '}
              {data.mode === 'answer'
                ? data.generated + ' tok'
                : data.mode === 'fallback'
                  ? t('Chiusura forzata', 'Forced closure')
                  : t('Calibrazione', 'Calibration')}
            </small>
          </>
        )}
        <p>
          {t(
            'Contiamo le risposte corrette consegnate entro il limite. La lettera deve essere leggibile dopo la fine del ragionamento e la generazione deve terminare. Il tempo include lettura e generazione, senza avvio del motore e sonde di calibrazione.',
            'We count correct answers delivered within the cap. A readable letter must follow the end of reasoning and generation must terminate. Time includes prompt processing and generation, excluding engine startup and calibration probes.',
          )}
        </p>
        <p>
          {t(
            'La fase modifica due colonne del livello 39. I coefficienti α e β combinano i pesi di apertura e chiusura del ragionamento e di fine messaggio. Cambia solo la riga di uscita che segnala la fine del ragionamento.',
            'Phase changes two columns in layer 39. The coefficients α and β mix the reasoning start, reasoning stop and message end weights. That mix changes only the reasoning stop output row.',
          )}
        </p>
      </section>
      {splits.map((split) => (
        <Session
          key={split}
          {...{ t, fmt, split }}
          items={traj.items}
          plan={data.plans?.[split]}
          arms={data.arms.filter((a) => a.split === split)}
        />
      ))}
      <section className="panel trComparison">
        <h2>{t('Costo delle traiettorie · sei domande', 'Trajectory cost · six questions')}</h2>
        <div className="trScroll">
          <table>
            <thead>
              <tr>
                <th>{t('Fase', 'Phase')}</th>
                <th>{t('Margine finale +', 'Final margin +')}</th>
                <th>{t('Fine naturale', 'Natural stop')}</th>
                <th>{t('Token di ragionamento', 'Reasoning tokens')}</th>
                <th>{t('Generazione', 'Generation')}</th>
                <th>{t('Sonde', 'Probes')}</th>
              </tr>
            </thead>
            <tbody>
              {traces.map((a) => {
                const rows = a.rows.filter((r) => r.finished)
                const n = rows.length
                return (
                  n > 0 && (
                    <tr key={String(a.phi)}>
                      <td>{a.phi == null ? t('Originale', 'Original') : a.phi + '°'}</td>
                      <td>
                        {rows.filter((r) => r.points.at(-1).margin > 0).length}/{n}
                      </td>
                      <td>
                        {rows.filter((r) => r.natural).length}/{n}
                      </td>
                      <td>{rows.reduce((s, r) => s + r.end, 0)}</td>
                      <td>{fmt(rows.reduce((s, r) => s + r.generationMs, 0) / 1000)} s</td>
                      <td>{fmt(rows.flatMap((r) => r.points).reduce((s, p) => s + p.ms, 0) / 1000)} s</td>
                    </tr>
                  )
                )
              })}
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'Le sonde servono a misurare il margine su copie del ragionamento. Il loro costo è separato. Un margine positivo non garantisce una risposta generata corretta.',
            'Probes measure the margin on copies of the reasoning prefix. Their cost is separate. A positive margin does not guarantee a correct generated answer.',
          )}
        </p>
      </section>
    </div>
  )
}
