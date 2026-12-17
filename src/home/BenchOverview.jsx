import { Activity, ArrowRight, Check, ChevronRight, Clock3, Layers, ShieldCheck, Telescope, Trophy } from 'lucide-react'
import ResourceStrip from '../ResourceStrip.jsx'
import { phaseSize } from '../../research/screen/clockFamily.js'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { runStatus, arm, shortCap } from './benchWorkspace.js'
import { currentPanel, longLane, panelSizes, shortPlan } from './cohort.js'
import { WorkspaceNav } from './BenchNavigation.jsx'
import { overviewBoard, rosterGroups } from './stagePlan.js'
import { useCohort } from './useCohort.js'
import { useRun } from './useRun.js'
import { slotLabel, WindowRange } from './RunSchedule.jsx'
import { stageWindows, windowLink } from './scheduleOverview.js'
import './scheduleOverview.css'

const active = feed => ['running','preparing','checking','power'].includes(feed?.state)

function Step({ icon: Icon, href, name, state, detail, action, current, complete, children, windows = {}, t }) {
  const { slot, others = [], revision } = windows
  const manage = item => item.state === 'starting' ? t('Apri','Open')
    : ['scheduled','reserved'].includes(item.state) ? t('Gestisci','Manage') : t('Rivedi','Review')
  return <li data-current={current}>
    <a href={slot ? windowLink(slot,t) : href} aria-current={current ? 'step' : undefined}>
      <span className="crStepIcon">{complete ? <Check /> : <Icon />}</span>
      <span className="wsStepMain">
        <span className="wsStepLabel"><b>{name}</b>
          <small data-window={slot?.state}>
            {(slot || others.length > 0) && 'r' + revision + ' · '}
            {slot ? slotLabel(slot,slot.stage === 'official',t) : state}
          </small>
        </span>
        {slot && <WindowRange {...{slot,t}} />}
        <span className="wsStepDetail">{detail}</span>
      </span>
      <span className="wsStepAction">{slot ? manage(slot) : action}{current ? <ArrowRight /> : <ChevronRight />}</span>
      {children}
    </a>
    {others.map(item => <a className="wsWindowLink" key={item.id} href={windowLink(item,t)}>
      <small data-window={item.state}>{name} r{item.revision} · {slotLabel(item,item.stage === 'official',t)}</small>
      <WindowRange slot={item} t={t} />
      <span className="wsStepAction">{manage(item)} <ChevronRight /></span>
    </a>)}
  </li>
}

function Sequence({ board, source, lang: { t, fmt } }) {
  const { short, long, variants, breakdown, valid, review, nomination } = board
  const href = path => '#home/' + path + t('/it','/en')
  const panel = currentPanel(board)
  const official = stageWindows(source,'official')
  const complete = long?.state === 'complete'
  const stage = panel === 'long' && complete ? (official.slot ? 'official' : 'confirmation') : panel
  const questions = 2 * phaseSize
  const { trials } = breakdown
  function status(report, fallback) {
    if (board.error) return runStatus('unavailable',t)
    if (board.loading) return t('Caricamento…','Loading…')
    if (report) return runStatus(report.state,t)
    if (board.preview || !valid) return t('Anteprima','Preview')
    if (board.scheduleError) return t('Orari non disponibili','Schedule unavailable')
    return fallback
  }
  function detail(report, lane, total) {
    const current = active(report) && report.current
    const cap = fmt(lane.caps[0])
    if (current) return arm(current.variant,t) + ' · ' + current.id + ' · ' + report.done + '/' + total + t(' valutate',' graded')
    if (report) return report.done + '/' + total + t(' prove valutate · ',' trials graded · ') + cap + ' tok'
    if (board.dayZero && valid)
      return '0/' + total + t(' prove · ',' trials · ') + lane.ids.length + t(' domande · ',' questions · ') + cap + ' tok'
    return lane.ids.length + t(' domande · ',' questions · ') + cap + t(' token per risposta',' tokens per answer')
  }
  const action = report => active(report) ? t('Segui live','Follow live')
    : report?.done ? t('Risultati','Results') : t('Apri','Open')
  return <ol className="wsSequence" aria-label={t('Fasi del confronto','Comparison stages')}>
    <Step t={t} icon={Telescope} name={t('Proposte e ipotesi','Proposals and hypotheses')} href={href('decisions')}
      state={t('Revisione','Review')} action={t('Decisioni','Decisions')}
      detail={t('Verifica la previsione e i controlli. Aggiungi al Breve le versioni registrate.',
        'Review the prediction and controls. Add registered versions to Short.')} />
    <Step t={t} windows={stageWindows(source,'short')} icon={Clock3} name={t('GPQA Breve','GPQA Short')} href={href('ud-round-short')}
      state={status(short,board.dayZero ? t('In attesa del via','Awaiting approval') : t('Pianificato','Planned'))} current={stage === 'short'} complete={short?.state === 'complete'}
      detail={detail(short,shortPlan.lanes[0],board.totalShort)} action={action(short)} />
    <Step t={t} windows={stageWindows(source,'long')} icon={Layers} name={t('GPQA Esteso','GPQA Long')} href={href('ud-round-long')}
      state={status(long,board.frozen && !board.frozen.stage ? t('Selezione chiusa','Roster locked')
        : stage === 'short' ? board.dayZero ? t('Dopo Breve','After Short') : t('In selezione','Selecting') : t('In attesa del via','Awaiting approval'))}
      current={stage === 'long'} complete={complete}
      detail={!long && valid && !board.dayZero ? variants.length + t(' versioni × ',' versions × ') + panelSizes.long +
        t(' domande · ',' questions · ') + fmt(trials) + t(' prove',' trials') : detail(long,longLane,trials)}
      action={!long && valid ? t('Rivedi selezione','Review roster') : action(long)}>
      {stage === 'long' && valid && <span className="wsGroup">
        {rosterGroups(breakdown,t).map(([label,ids]) => <span key={label}>
          <small>{label}</small><strong>{ids.join(' · ')}</strong>
        </span>)}
      </span>}
    </Step>
    <Step t={t} icon={ShieldCheck} name={t('Conferma indipendente','Independent confirmation')} href={href('decisions/confirmation')}
      current={stage === 'confirmation'} state={t('Studio separato','Separate study')} action={t('Scegli versioni','Choose versions')}
      detail={'MMLU-Redux 2.0 · ' + fmt(questions) + t(' domande tra validazione e replica',' questions across validation and replication')} />
    <Step t={t} windows={official} icon={Trophy} name={t('Benchmark ufficiali','Official benchmarks')} href={href('official')}
      current={stage === 'official'} state={t('Su approvazione','Approval required')}
      detail={board.officialPlan ? t('Versioni nel piano ','Versions in plan ') + board.officialPlan.variants.length + t(' · Contesto ',' · Context ') + shortCap(target.modelContext)
        : complete && review.length ? (nomination?.candidates.length ?? 0) + '/' + review.length + t(' candidature salvate',' nominations saved')
        : t('Prima Originale · Matematica e coding · Contesto ','Original first · Math and coding · Context ') + shortCap(target.modelContext)}
      action={t('Rivedi piano','Review plan')} />
  </ol>
}

export default function BenchOverview({ lang, saved, blocked }) {
  const { t } = lang
  const source = useCohort(true,true)
  const board = overviewBoard(source)
  const local = useRun(saved)
  const elsewhere = active(board.previous) ? board.previous : active(local.feed) ? { ...local.feed, page:'plans' } : null
  const running = [board.long,board.short,elsewhere].find(active)
  return <div className="hmHome bxHome wsHome">
    <WorkspaceNav t={t} section="overview" gpqaWorker={local.gpqaWorker} />
    <div className="hmMain wsOverview wsDashboard">
      <div className="wsWelcome"><h1>{t('Panoramica','Overview')}</h1>
        <p>Qwen4 · Unsloth UD-IQ3_XXS <span>/</span> llama.cpp · Metal{board.dayZero && <> 37/42 <span>/</span> {t('Giorno zero','Day Zero')}</>}</p>
      </div>
      {blocked && <p role="alert">{t('Archivio locale non leggibile. Salvataggio e avvio bloccati.',
        'Local storage unavailable. Saving and starting are disabled.')}</p>}
      {board.error ? <p role="alert">{t('Risultati non disponibili. Riprovo tra 5 s.', 'Results unavailable. Retrying in 5 s.')}</p>
        : !board.loading && !board.valid && <p className="hmEmpty">{t('Anteprima. La selezione richiede i risultati locali verificati.',
          'Preview. Selection requires verified local results.')}</p>}
      {board.previous?.state === 'unavailable' && <p role="alert">{t('Attività precedenti non verificabili.','Past activity unavailable.')}</p>}
      {board.scheduleError && <p role="alert">{t('Orari non disponibili. Riprovo tra 5 s.', 'Schedule unavailable. Retrying in 5 s.')}</p>}
      {elsewhere && <a className="wsActive" href={'#home/' + elsewhere.page + t('/it','/en')}>
        <Activity /><b>{t('Altra prova attiva','Another trial is active')}</b>
        <span>{elsewhere.current ? elsewhere.current.variant + ' · ' + elsewhere.current.id : runStatus(elsewhere.state,t)}</span>
        <strong>{t('Segui live','Follow live')} <ArrowRight /></strong>
      </a>}
      <Sequence {...{board,source,lang}} />
      {import.meta.env.DEV && running && <ResourceStrip lang={lang} pilot={{ current: running.current }} />}
    </div>
  </div>
}
