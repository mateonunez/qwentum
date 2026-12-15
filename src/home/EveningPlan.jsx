import { ArrowRight, ChevronDown, ChevronRight, MoonStar } from 'lucide-react'
import { eveningPlan } from './eveningPlan.js'
import { previousScreen } from './screenReview.js'
import { shortCap } from './benchWorkspace.js'
import './eveningPlan.css'

const history = previousScreen()

function duration(seconds) {
  if (seconds == null) return '—'
  const minutes = Math.round(seconds / 60)
  return [
    minutes >= 60 && Math.floor(minutes / 60) + ' h',
    (minutes % 60 || minutes < 60) && (minutes % 60) + ' min',
  ]
    .filter(Boolean)
    .join(' ')
}

export default function EveningPlan({ lang: { t, fmt }, ...observations }) {
  const plan = eveningPlan(observations)
  const href = (path) => '#home/' + path + t('/it', '/en')
  const labels = {
    coq: t('Coq · Originale', 'Coq · Original'),
    short: t('GPQA Breve', 'GPQA Short'),
    long: t('GPQA Esteso', 'GPQA Long'),
    p119: t('P119 · Esteso', 'P119 · Long'),
    deepswe: 'DeepSWE',
    nl2repo: 'NL2Repo',
    final: t('Confronto finale', 'Final comparison'),
  }
  const state = {
    approval: t('Serve il via', 'Approval needed'),
    short: t('Dopo Breve', 'After Short'),
    long: t('Dopo Esteso · serve il via', 'After Long · approval needed'),
    power: t('Verifica alimentazione', 'Check power'),
    active: t('In corso', 'Running'),
    complete: t('Completato', 'Complete'),
    time: t('Oltre il limite di tempo', 'Above time limit'),
    pilot: t('Controlla il pilota', 'Check pilot'),
    review: t('Da verificare', 'Check required'),
    resume: t('Interrotto', 'Paused'),
    missing: import.meta.env.DEV ? t('Dati da verificare', 'Check records') : t('Anteprima', 'Preview'),
    revision: t('Nuovo piano necessario', 'New plan required'),
    confirmation: t('In attesa di conferma', 'Awaiting confirmation'),
  }
  return (
    <section className="evPlan" aria-labelledby="evening-title">
      <header>
        <h2 id="evening-title">
          <MoonStar />
          {t('Piano serale', 'Evening plan')}
        </h2>
        <span>
          {plan.start} – {plan.end} · {t('Roma', 'Rome')}
        </span>
        <small>{t('Avvio manuale per ogni piano', 'Manual start for each plan')}</small>
        <strong data-late={plan.fits === false}>
          {plan.seconds == null
            ? t('Stima non disponibile', 'Estimate unavailable')
            : plan.seconds === 0
              ? state.complete
              : t('Stima residua ', 'Remaining estimate ') +
                duration(plan.seconds) +
                (plan.fits === false ? t(' · fuori finestra', ' · outside window') : '')}
        </strong>
      </header>
      <div className="evSteps">
        {plan.steps.map(({ id, cap, route, done, total, seconds, state: phase, reason }, i) => (
          <a key={id} href={href(route)} data-state={phase}>
            <div>
              <em>0{i + 1}</em>
              <b>{labels[id]}</b>
              <ChevronRight />
            </div>
            <span>
              {shortCap(cap)} · {done == null ? total + t(' prove', ' trials') : done + '/' + total}
              {seconds > 0 && ' · ~' + duration(seconds)}
            </span>
            <small>{state[reason ?? phase]}</small>
          </a>
        ))}
      </div>
      <footer>
        <details>
          <summary>
            {t('Stime e vincoli', 'Estimates and limits')} <ChevronDown />
          </summary>
          <p>
            {t(
              'Una prova alla volta. Coq, il gruppo GPQA principale e P119 richiedono autorizzazioni distinte. Nessuna partenza programmata.',
              'One run at a time. Coq, the primary GPQA panel and P119 require separate approvals. No scheduled launch.',
            )}
          </p>
          {plan.steps.some(s => s.id === 'p119') && <p>{t(
            'Per P119 scegliamo, domanda per domanda, il maggiore dei tempi storici di Originale e H16.3. Il costo della scelta resta da misurare.',
            'For P119 we use the slower recorded time of Original and H16.3 for each question. Routing overhead is still unmeasured.',
          )}</p>}
          <p>
            {t(
              'Coq usa il ritmo osservato a 64K. Per GPQA usiamo la durata della stessa domanda sulla variante di origine. Stime escluse preparazione, pause, attese e nuovi costi.',
              'Coq uses the observed 64K rate. GPQA uses each parent’s time on the same question. Estimates exclude setup, pauses, waiting and new overhead.',
            )}
          </p>
          {plan.later.map((r) => (
            <a href={href(r.route)} key={r.id}>
              {labels[r.id]} {r.cap && shortCap(r.cap)}
              {' · '}
              {state[r.reason ?? r.state]}
              {r.reason === 'time' && ' · ' + fmt(Math.round(r.seconds)) + ' s / ' + fmt(r.deadline) + ' s'}
              <ChevronRight />
            </a>
          ))}
        </details>
        <a href={href('decisions/gpqa')}>
          {history && (
            <span>
              {history.filter((r) => r.passed).length}/{history.length}{' '}
              {t('oltre soglia nel giro precedente', 'passed the previous screen')}
            </span>
          )}
          {t('Vedi decisioni', 'Review decisions')} <ArrowRight />
        </a>
      </footer>
    </section>
  )
}
