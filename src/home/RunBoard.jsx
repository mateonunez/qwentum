import {
  Activity,
  ArrowUpRight,
  AudioLines,
  ListChecks,
  Trophy,
  CalendarDays,
  Gauge,
  ChartNoAxesColumn,
  GitFork,
} from 'lucide-react'

export const jump = (id) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

// Keep navigation, reading order and landmarks identical across protocols.
export default function RunBoard({
  lang,
  title,
  kicker = 'QWEN4 COMPACT  /  HIGH',
  subtitle,
  status,
  live,
  count,
  planned,
  total,
  caption,
  participants,
  resources,
  follow,
  tests,
  viewTests,
  viewReasoning,
  reasoning,
  questions,
  ranking,
  plan,
  workspace,
  analysis,
}) {
  const { t, fmt } = lang
  return (
    <>
      <div className="hmHeading">
        <div>
          <div className="hmKicker" data-state={workspace?.status}>
            {kicker}{' '}
            <span className={live ? 'hmLive' : ''}>
              {live && <i />}
              {status}
            </span>
          </div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="hmProgress">
          <div>
            <b>
              {planned ? (total == null ? '—' : fmt(total)) : <>{count == null ? '—' : fmt(count)} <span>/ {fmt(total)}</span></>}
            </b>
            {!planned && <small>{count != null && total ? fmt((count / total) * 100, 1) + '%' : '—'}</small>}
          </div>
          {count != null ? (
            <progress value={count} max={total} aria-label={t('Valutate', 'Graded')} />
          ) : (
            <div className="hmNoReport" />
          )}
          <div>{caption}</div>
        </div>
      </div>
      {participants}
      {resources}
      {workspace ? (
        <WorkspaceViews {...{ t, follow, plan, questions, ranking, analysis, workspace }} />
      ) : <>
      <div className="hmToolbar">
        {follow && (
          <button className="hmBtn" onClick={follow}>
            <Activity />
            {t('Segui live', 'Follow live')}
          </button>
        )}
        {reasoning && (
          <button onClick={viewReasoning ?? (() => jump('home-reasoning'))}>
            <AudioLines />
            {t('Ragionamento', 'Reasoning')}
          </button>
        )}
        <button onClick={() => jump('home-questions')}>
          <ListChecks />
          {t('Domande', 'Questions')}
        </button>
        <button onClick={() => jump('home-ranking')}>
          <Trophy />
          {t('Classifica', 'Ranking')}
        </button>
        {plan && (
          <button onClick={() => jump('home-plan')}>
            <CalendarDays />
            {t('Piano', 'Plan')}
          </button>
        )}
        {viewTests && (
          <button className="hmRight" onClick={viewTests}>
            {t('Vedi i test', 'View tests')}
            <ArrowUpRight />
          </button>
        )}
        {tests && (
          <a className="hmRight" href={tests}>
            {t('Vedi i test', 'View tests')}
            <ArrowUpRight />
          </a>
        )}
      </div>
      {reasoning && <div id="home-reasoning">{reasoning}</div>}
      {questions}
      {ranking}
      {plan && <div id="home-plan">{plan}</div>}
      </>}
    </>
  )
}

function WorkspaceViews({ t, follow, plan, questions, ranking, analysis, workspace }) {
  const { activePanel, visit, pilot } = workspace
  const views = [
    ...(workspace.budget ? [['budget', Gauge, 'Budget', workspace.budget]] : []),
    ['plan', CalendarDays, t('Piano', 'Plan'), plan],
    ['questions', ListChecks, t('Domande e ragionamento', 'Questions & reasoning'), questions],
    ['ranking', Trophy, pilot ? t('Risultati', 'Results') : t('Classifica', 'Ranking'), ranking],
    ...(workspace.analysis ? [['analysis', ChartNoAxesColumn, workspace.analysisLabel ?? t('Analisi', 'Analysis'), analysis]] : []),
    ...(workspace.supplement ? [['supplement', GitFork, workspace.supplement.label, workspace.supplement.content]] : []),
  ]
  const [selected, ,label, contents] = views.find(([id]) => id === activePanel) ?? views[0]
  return <>
    <div id="ws-views" className="wsViews" role="group" aria-label={t('Vista del confronto', 'Comparison view')}>
      {views.map(([id, Icon, text]) => {
        const short = id === 'supplement' ? workspace.supplement.id : id === 'questions' ? t('Domande', 'Questions') : null
        return <button key={id} type="button" aria-pressed={id === selected}
          aria-controls="ws-content" aria-label={text} onClick={() => visit(id)}>
          <Icon />
          {short ? <span className={'wsLabel wsLabel-' + id}>
            <span className="wsFullName">{text}</span><span className="wsShortName">{short}</span>
          </span> : text}
        </button>
      })}
      {follow && selected !== 'questions' && <button className="wsFollowing" type="button" onClick={follow}>
        <Activity />{t('Segui live', 'Follow live')}
      </button>}
    </div>
    <div id="ws-content" role="region" aria-label={label} className="wsContent">
      <div id={selected === 'plan' ? 'home-plan' : undefined}>
        {contents}
      </div>
    </div>
  </>
}

export function RankingSection({ t, controls, children, pilot }) {
  return (
    <section className="hmPanel hmRanking" id="home-ranking">
      <div className="hmLine">
        <h2>
          <ChartNoAxesColumn />
          {pilot ? t('Risultati','Results') : t('Classifica', 'Ranking')}
        </h2>
        <div className="hmPills">{controls}</div>
      </div>
      {children}
    </section>
  )
}
