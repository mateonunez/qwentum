import { useState } from 'react'
import { ArrowUpRight, Activity, Clock3, Download, ChevronDown } from 'lucide-react'
import { transferNames } from '../transfer.js'
import { arm, shortCap, runStatus } from './benchWorkspace.js'
import { budgetScenario, resultSummary, scheduleSummary } from './runReport.js'
import { jump } from './RunBoard'
import './runOverview.css'

const hours = (s, fmt) =>
  s == null ? '—' : s < 60 ? fmt(s, 1) + ' s' : s < 3600 ? fmt(s / 60, 1) + ' min' : fmt(s / 3600, 2) + ' h'

export function Workline({ lang: { t, fmt }, plan, jobs, feed, scope, go, unavailable, onPick }) {
  const all = scheduleSummary(jobs, feed)
  const focus = all.focus
  const id = focus?.job
  const live = all.active
  const isHeld = all.waiting
  const running = feed?.state === 'running'
  const label = live ? t('Ora', 'Now') : isHeld ? t('Da verificare', 'Needs review') : t('Prossima', 'Next')
  return (
    <div className="qwOverview">
      <div role="group" className="qwLanes" aria-label={t('Stato per benchmark', 'Benchmark progress')}>
        {plan.lanes.map(({ suite, caps }) => {
          const x = scheduleSummary(
            jobs.filter((j) => j.suite === suite),
            feed,
          )
          const selected = scope === suite
          const status = unavailable
            ? '—'
            : x.active
              ? runStatus('running', t)
              : x.waiting
                ? runStatus('review', t)
                : x.done === x.total
                  ? runStatus('complete', t)
                  : x.done
                    ? t('Parziale', 'Partial')
                    : runStatus('pending', t)
          return (
            <button
              type="button"
              className={'qwLane' + (x.active ? ' now' : '') + (x.waiting ? ' hold' : '')}
              key={suite}
              aria-pressed={selected}
              onClick={() => go(selected ? 'live' : suite)}
            >
              <span>
                <b>{transferNames[suite]}</b>{' '}
                <em>
                  {unavailable ? '—' : x.done}/{x.total}
                </em>
              </span>
              <span>
                <small>{caps.map(shortCap).join(' · ')} tok</small>
                <small>{status}</small>
              </span>
              <progress
                max={x.total}
                value={unavailable ? undefined : x.done}
                aria-label={transferNames[suite]}
              />
            </button>
          )
        })}
      </div>
      {id && !unavailable && (
        <div className="qwFocus">
          <button
            type="button"
            onClick={() => {
              onPick(id)
              jump('home-reasoning')
            }}
          >
            {running ? <Activity /> : <ArrowUpRight />}
            <strong>{label}</strong> <b>{arm(id.variant, t)}</b> <span>{id.id}</span>
          </button>
          {live && all.next && (
            <span>
              {t('Poi', 'Next')} · {arm(all.next.job.variant, t)} · {all.next.job.id}
            </span>
          )}
          {!live && !isHeld && (
            <span>
              {t('Per turno', 'Per turn')} · {fmt(plan.context)} in / {fmt(plan.turnCap)} out
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export function Capacity({ list, lang: { t, fmt } }) {
  const [input, edit] = useState('')
  const rate = input.trim() ? Number(input.replace(',', '.')) : null
  const { rows, seconds } = budgetScenario(list, rate)
  if (!list.length) return null
  return (
    <details className="qwCapacity">
      <summary>
        <Clock3 />
        {t('Tempo e budget', 'Time and budget')}
        <small>
          {t('Soglia più alta', 'Highest minimum')} · {fmt(Math.max(...rows.map((r) => r.minimum)), 1)} tok/s
        </small>
        <ChevronDown />
      </summary>
      <div>
        <p>
          {t(
            'Velocità media minima per esaurire il budget più alto prima dello stop di sicurezza. Conta tutto il tempo, inclusi strumenti e verifica.',
            'Minimum average rate to use the largest budget before the safety stop. This includes setup, tools and grading.',
          )}
        </p>
        <div className="qwScenario">
          {rows.map((r) => (
            <div key={r.suite}>
              <span>
                {transferNames[r.suite]}
                <small>
                  {shortCap(r.max)} tok · {hours(r.seconds, fmt)}
                </small>
              </span>
              <b>{fmt(r.minimum, 1)} tok/s</b>
            </div>
          ))}
        </div>
        <label>
          {t('Simula una velocità effettiva', 'Try an end-to-end rate')}
          <input
            value={input}
            type="text"
            inputMode="decimal"
            maxLength={7}
            placeholder={t('es. 10', 'e.g. 10')}
            onChange={(event) => edit(event.target.value)}
          />
          tok/s
        </label>
        {input.trim() !== '' && (
          <div role="status">
            {seconds === null ? (
              t('Inserisci un valore positivo.', 'Enter a positive rate.')
            ) : (
              <>
                {t('A budget pieno', 'At full budgets')} · <strong>{hours(seconds, fmt)}</strong>{' '}
                {t('senza interruzioni o tentativi ripetuti.', 'without interruptions or retries.')}
                {rows.some((r) => r.atRisk > 0) && (
                  <p className="bxWarning">
                    {t(
                      'Tempo insufficiente per usare tutto il budget',
                      'Insufficient time to use the full budget',
                    )}{' '}
                    ·{' '}
                    {rows
                      .filter((r) => r.atRisk)
                      .map((r) => transferNames[r.suite] + ' (' + r.atRisk + '/' + r.count + ')')
                      .join(', ')}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </details>
  )
}

export function SummaryDownload({ lang: { t }, feed, plan }) {
  const [error, warn] = useState(false)
  const [busy, work] = useState(false)
  if (!feed?.rows?.length) return null
  async function download() {
    work(true)
    warn(false)
    try {
      const data = await resultSummary(plan, feed)
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = 'qwentum-' + plan.digest.slice(0, 12) + '-' + data.coverage.graded + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    } catch {
      warn(true)
    } finally {
      work(false)
    }
  }
  return (
    <div className="qwExport">
      <button className="hmBtn" disabled={busy} onClick={download}>
        <Download />
        {t('Esporta risultati', 'Export results')}
      </button>
      <span>
        {error
          ? t('Verifica i dati prima di esportarli.', 'Check data before exporting.')
          : t(
              'Intero piano · JSON con misure e impronte, senza testo privato.',
              'Full plan · JSON with metrics and digests, no private text.',
            )}
      </span>
    </div>
  )
}

export function ReceiptCosts({ summary: x, lang: { t, fmt } }) {
  if (!x.done) return null
  const metrics = [
    [t('Generati', 'Generated'), x.work === null ? '—' : fmt(x.work) + ' tok'],
    [t('Modello', 'Model'), hours(x.model, fmt)],
    [t('Strumenti', 'Tools'), hours(x.tools, fmt)],
    [t('Verifica', 'Grading'), hours(x.verification, fmt)],
    [t('Tempo totale', 'Elapsed'), hours(x.wall, fmt)],
    [t('Effettivi', 'End to end'), x.rate === null ? '—' : fmt(x.rate, 2) + ' tok/s'],
  ]
  return (
    <div className="qwCosts">
      <div>
        {metrics.map(([k, v]) => (
          <span key={k}>
            {k}
            <b>{v}</b>
          </span>
        ))}
      </div>
      <p>
        {t('Solo prove valutate', 'Graded trials only')} · {x.done}/{x.total}.{' '}
        {t(
          'Il totale comprende la preparazione. Sono esclusi attese esterne e tentativi scartati.',
          'Elapsed time includes setup. External waits and discarded attempts are excluded.',
        )}
      </p>
      {x.limited > 0 && (
        <p className="bxWarning">
          {t('Fermate al limite', 'Stopped at a limit')} · {x.limited} ·{' '}
          {t('con punti per i file salvati', 'with credit for saved files')} · {x.limitCredits}
        </p>
      )}
    </div>
  )
}
