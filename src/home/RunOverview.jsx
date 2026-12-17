import { useState } from 'react'
import { ArrowUpRight, Activity, Clock3, Download, ChevronDown } from 'lucide-react'
import { choiceSuite, suiteLabel } from '../transfer.js'
import { arm, shortCap, runStatus, suiteKind } from './benchWorkspace.js'
import { laneState } from './benchSections.js'
import { baselineHealth, budgetScenario, resultSummary, scheduleSummary } from './runReport.js'
import { jump } from './RunBoard'
import './runOverview.css'

const hours = (s, fmt) =>
  s == null ? '—' : s < 60 ? fmt(s, 1) + ' s' : s < 3600 ? fmt(s / 60, 1) + ' min' : fmt(s / 3600, 2) + ' h'

export function OriginalHealth({ cells, t, fmt }) {
  const stats = baselineHealth(cells)
  if (!stats) return null
  const full = cells.filter((c) => c.graded && c.row.repeatScan !== undefined)
  const items = [
    [t('Corrette', 'Correct'), stats.correct + '/' + stats.graded],
    [t('Errate', 'Wrong'), stats.wrong],
    [t('Formato', 'Invalid format'), stats.invalid],
    [t('Al limite', 'Token limit'), stats.limit],
    [t('Cicli brevi', 'Short patterns'), stats.scanned ? stats.loops + '/' + stats.scanned : '—'],
    ...(cells[0]?.job.suite.startsWith('gpqa-')
      ? [[t('Cicli ≥128 tok', 'Loops ≥128 tok'), full.length ? full.filter((c) => c.row.repeatScan).length + '/' + full.length : '—']]
      : [[t('Ciclo più lungo', 'Longest loop'), stats.longest === null ? '—' : fmt(stats.longest) + ' tok']]),
  ]
  return (
    <div className="qwCosts">
      <div>
        <span>{t('Originale', 'Original')}</span>
        {items.map(([label, value]) => <span key={label}>{label}<b>{value}</b></span>)}
      </div>
      <p>{cells[0]?.job.suite.startsWith('gpqa-') ? t(
        'Cicli brevi · 8 copie di 1–16 token. Cicli ≥128 tok · almeno 3 copie esatte di qualsiasi periodo. Solo tracce disponibili, anche se la risposta è corretta.',
        'Short patterns · 8 copies of 1–16 tokens. Loops ≥128 tok · at least 3 exact copies of any period. Available traces only, including correct answers.',
      ) : t(
        'Solo domande valutate. Un ciclo è una sequenza di 1–16 token ripetuta almeno 8 volte di seguito. Può comparire anche in una risposta corretta.',
        'Graded questions only. A loop is a 1–16 token pattern repeated at least 8 times in a row. Correct answers can also contain loops.',
      )}</p>
    </div>
  )
}

export function Workline({ lang: { t, fmt }, plan, jobs, feed, scope, go, unavailable, onPick, onFollow, focused, visit, status, supplements = [] }) {
  const all = scheduleSummary(scope ? jobs.filter(j => j.suite === scope) : jobs, feed)
  const focus = all.focus
  const id = focus?.job
  const live = all.active
  const isHeld = all.waiting
  const running = !!live
  const label = live ? t('Ora', 'Now') : isHeld ? t('Da verificare', 'Needs review') : t('Prossima', 'Next')
  if (focused) {
    const gpqa = choiceSuite(plan.lanes[0].suite)
    return (
      <div className="wsPanels">
        {plan.lanes.length > 1 && <div className="wsLanes" data-gpqa={gpqa} role="group" aria-label={t('Filtra per gruppo', 'Filter by panel')}>
          <button type="button" aria-pressed={!scope} onClick={() => go('live')}>
            <b>{t('Tutto','All')}</b>
          </button>
          {plan.lanes.map(({ suite, caps, ids }) => {
            const x = scheduleSummary(jobs.filter(j => j.suite === suite), feed)
            const state = laneState(x, status)
            const label = gpqa ? suiteKind(suite,t) : suiteLabel(suite,t)
            const added = supplements.find(s => s.suite === suite)?.cells.length ?? 0
            const count = (unavailable ? '—' : x.done + added) + '/' + (x.total + added)
            return <button type="button" key={suite} aria-pressed={scope === suite}
              aria-label={label + ' · ' + caps.map(n => fmt(n)).join(' / ') + ' tok · ' + count}
              onClick={() => go(suite)}>
              <span className="wsFullName">
                <b>{label}</b>
                <small>{gpqa ? fmt(ids.length) + t(' domande', ' questions') : suiteKind(suite,t)}
                  {' · '}{caps.map(n => fmt(n)).join(' / ')} tok</small>
              </span>
              <span className="wsShortName">
                <b>{({terminal: 'Coq', deepswe: 'DeepSWE'})[suite] ?? label}</b>
                <small>{gpqa ? fmt(ids.length) + t(' dom. · ', ' Q · ') : ''}{caps.map(shortCap).join(' / ')} tok</small>
              </span>
              <span data-state={state}>
                <em>{count}</em>
                {['running','paused','review','power','storage','pressure'].includes(state) &&
                  <small>{runStatus(state,t)}</small>}
              </span>
            </button>
          })}
        </div>}
        {id && !unavailable && <div className="wsNext">
          <button type="button" onClick={() => {
            if (live) onFollow()
            else onPick(id)
            visit('questions')
          }}>
            {live ? <Activity /> : <ArrowUpRight />}
            <strong>{isHeld && status === 'paused' ? t('In pausa','Paused') :
              status === 'planned' ? t('Prima prova','First trial') : label}</strong>
            {suiteLabel(id.suite,t)} · {arm(id.variant,t)} · {gpqa ? id.id : t('Compito ', 'Task ') + id.id}
          </button>
          <span>{plan.variants.length + Number(supplements.some(s => s.suite === id.suite))} {plan.variants.length === 1 ? t('versione','version') : t('versioni','versions')}</span>
        </div>}
      </div>
    )
  }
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
                <b>{suiteLabel(suite, t)}</b>{' '}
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
                aria-label={suiteLabel(suite, t)}
              />
            </button>
          )
        })}
      </div>
      {(plan.lanes[0].suite === 'baseline' || plan.lanes[0].suite.startsWith('gpqa-')) && !unavailable && (
        <OriginalHealth cells={all.cells.filter((c) =>
          (!scope || c.job.suite === scope) && c.job.variant === 'Original')} t={t} fmt={fmt} />
      )}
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
              {plan.version >= 5 && id.suite.startsWith('gpqa-')
                ? <>{t('Contesto', 'Context')} · {fmt(plan.context)} · {fmt(id.cap)} {t('in uscita', 'output')}</>
                : <>{t('Per turno', 'Per turn')} · {fmt(plan.context)} in / {fmt(plan.turnCap)} out</>}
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
                {suiteLabel(r.suite, t)}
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
                      .map((r) => suiteLabel(r.suite, t) + ' (' + r.atRisk + '/' + r.count + ')')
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
      {x.limited > 0 && x.cells[0]?.job.suite !== 'baseline' && !choiceSuite(x.cells[0]?.job.suite ?? '') && (
        <p className="bxWarning">
          {t('Fermate al limite', 'Stopped at a limit')} · {x.limited} ·{' '}
          {t('con punti per i file salvati', 'with credit for saved files')} · {x.limitCredits}
        </p>
      )}
    </div>
  )
}
