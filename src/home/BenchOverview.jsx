import { Activity, ArrowRight, Check, ChevronRight, Clock3, Layers, Trophy } from 'lucide-react'
import ResourceStrip from '../ResourceStrip.jsx'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { runStatus, arm, shortCap } from './benchWorkspace.js'
import { currentPanel, longLane, panelSizes, selectionSummary, shortPlan } from './cohort.js'
import { WorkspaceNav } from './BenchNavigation.jsx'
import { overviewBoard } from './stagePlan.js'
import { useCohort } from './useCohort.js'
import { useRun } from './useRun.js'

const active = feed => ['running','preparing','checking','power'].includes(feed?.state)

function Step({ icon: Icon, href, name, state, detail, action, current, complete, children }) {
  return <li data-current={current}>
    <a href={href} aria-current={current ? 'step' : undefined}>
      <span className="crStepIcon">{complete ? <Check /> : <Icon />}</span>
      <span className="wsStepMain">
        <span className="wsStepLabel"><b>{name}</b><small>{state}</small></span>
        <span className="wsStepDetail">{detail}</span>
      </span>
      <span className="wsStepAction">{action}{current ? <ArrowRight /> : <ChevronRight />}</span>
      {children}
    </a>
  </li>
}

function Sequence({ board, lang: { t, fmt } }) {
  const { short, long, variants, winners, draft, valid, review, nomination } = board
  const href = path => '#home/' + path + t('/it','/en')
  const panel = currentPanel(board)
  const stage = panel === 'long' && long?.state === 'complete' ? 'official' : panel
  const { qualified, manual, controls, trials } = selectionSummary(variants,winners,draft)
  const stages = [
    [t('Qualificate','Qualified'),qualified],
    [t('Manuali','Manual picks'),manual],
    [t('Controlli','Controls'),controls],
  ]
  function status(report, fallback) {
    if (board.error) return runStatus('unavailable',t)
    if (board.loading) return t('Caricamento…','Loading…')
    if (report) return runStatus(report.state,t)
    if (board.preview || !valid) return t('Anteprima','Preview')
    return fallback
  }
  function detail(report, lane, total) {
    const current = active(report) && report.current
    const cap = fmt(lane.caps[0])
    if (current) return arm(current.variant,t) + ' · ' + current.id + ' · ' + report.done + '/' + total + t(' valutate',' graded')
    if (report) return report.done + '/' + total + t(' prove valutate · ',' trials graded · ') + cap + ' tok'
    return lane.ids.length + t(' domande · ',' questions · ') + cap + t(' token per risposta',' tokens per answer')
  }
  const action = report => active(report) ? t('Segui live','Follow live')
    : report?.done ? t('Risultati','Results') : t('Apri','Open')
  const complete = long?.state === 'complete'
  return <ol className="wsSequence" aria-label={t('Fasi del confronto','Comparison stages')}>
    <Step icon={Clock3} name={t('GPQA Breve','GPQA Short')} href={href('ud-round-short')}
      state={status(short,t('Pianificato','Planned'))} current={stage === 'short'} complete={short?.state === 'complete'}
      detail={detail(short,shortPlan.lanes[0],board.totalShort)} action={action(short)} />
    <Step icon={Layers} name={t('GPQA Esteso','GPQA Long')} href={href('ud-round-long')}
      state={status(long,board.frozen && !board.frozen.stage ? t('Selezione chiusa','Roster locked')
        : stage === 'short' ? t('In selezione','Selecting') : t('In attesa del via','Awaiting approval'))}
      current={stage === 'long'} complete={complete}
      detail={!long && valid ? variants.length + t(' versioni × ',' versions × ') + panelSizes.long +
        t(' domande · ',' questions · ') + fmt(trials) + t(' prove',' trials') : detail(long,longLane,trials)}
      action={!long && valid ? t('Rivedi selezione','Review roster') : action(long)}>
      {stage === 'long' && valid && <span className="wsGroup">
        <span><small>{t('Riferimento','Reference')}</small><strong>{arm('Original',t)}</strong></span>
        {stages.map(([label,ids]) => ids.length > 0 && <span key={label}>
          <small>{label}</small><strong>{ids.join(' · ')}</strong>
        </span>)}
      </span>}
    </Step>
    <Step icon={Trophy} name={t('Benchmark ufficiali','Official benchmarks')} href={href('official')}
      current={stage === 'official'} state={complete ? t('Da confermare','Review needed') : t('Dopo Esteso','After Long')}
      detail={board.officialPlan ? t('Versioni nel piano ','Versions in plan ') + board.officialPlan.variants.length + t(' · Contesto ',' · Context ') + shortCap(target.modelContext)
        : complete && review.length ? (nomination?.candidates.length ?? 0) + '/' + review.length + t(' candidature salvate',' nominations saved')
        : t('Prima Originale · Matematica e coding · Contesto ','Original first · Math and coding · Context ') + shortCap(target.modelContext)}
      action={complete ? t('Valuta risultati','Review results') : t('Piano','Plan')} />
  </ol>
}

export default function BenchOverview({ lang, saved, blocked }) {
  const { t } = lang
  const board = overviewBoard(useCohort(true,true))
  const local = useRun(saved)
  const elsewhere = active(board.previous) ? board.previous : active(local.feed) ? { ...local.feed, page:'plans' } : null
  const running = [board.long,board.short,elsewhere].find(active)
  return <div className="hmHome bxHome wsHome">
    <WorkspaceNav t={t} section="overview" gpqaWorker={local.gpqaWorker} />
    <div className="hmMain wsOverview wsDashboard">
      <div className="wsWelcome"><h1>{t('Panoramica','Overview')}</h1>
        <p>Qwen4 · Unsloth UD-IQ3_XXS <span>/</span> llama.cpp · Metal</p>
      </div>
      {blocked && <p role="alert">{t('Archivio locale non leggibile. Salvataggio e avvio bloccati.',
        'Local storage unavailable. Saving and starting are disabled.')}</p>}
      {board.error ? <p role="alert">{t('Risultati non disponibili. Riprovo tra 5 s.', 'Results unavailable. Retrying in 5 s.')}</p>
        : !board.loading && !board.valid && <p className="hmEmpty">{t('Anteprima. La selezione richiede i risultati locali verificati.',
          'Preview. Selection requires verified local results.')}</p>}
      {board.previous?.state === 'unavailable' && <p role="alert">{t('Attività precedenti non verificabili.','Past activity unavailable.')}</p>}
      {elsewhere && <a className="wsActive" href={'#home/' + elsewhere.page + t('/it','/en')}>
        <Activity /><b>{t('Altra prova attiva','Another trial is active')}</b>
        <span>{elsewhere.current ? elsewhere.current.variant + ' · ' + elsewhere.current.id : runStatus(elsewhere.state,t)}</span>
        <strong>{t('Segui live','Follow live')} <ArrowRight /></strong>
      </a>}
      <Sequence {...{board,lang}} />
      {import.meta.env.DEV && running && <ResourceStrip lang={lang} pilot={{ current: running.current }} />}
    </div>
  </div>
}
