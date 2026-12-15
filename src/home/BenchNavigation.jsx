import { useRef, useState } from 'react'
import {
  Activity, ArrowLeft, ChevronDown, FlaskConical, GitPullRequest, LayoutDashboard,
  Menu, Plus, Radar, SlidersHorizontal, Trophy, X,
} from 'lucide-react'
import { screeningLink, screeningRuns, sections } from './benchSections.js'

export function ArchiveLink({ t }) {
  return <a className="crBack" href={'#archivio' + t('/it','/en')}><ArrowLeft />{t('Archivio', 'Archive')}</a>
}

export function TaskSelector({ t, followup, go }) {
  return (
    <label className="wsSelect wsOfficialSelect">
      <Trophy /><span>{t('Benchmark ufficiali', 'Official benchmarks')}</span>
      <span className="wsSlash">/</span>
      <span className="wsSelectField">
        <select aria-label={t('Confronto ufficiale', 'Official comparison')}
          value={followup ? 'ud-tasks-128' : 'ud-tasks'} onChange={event => go(event.target.value)}>
          <option value="ud-tasks">{t('Pilota · 3 suite', 'Pilot · 3 suites')}</option>
          <option value="ud-tasks-128">{t('Coq · Budget 128K, contesto 16K', 'Coq · 128K budget, 16K context')}</option>
        </select>
        <ChevronDown />
      </span>
    </label>
  )
}

export function WorkspaceNav({ t, section, gpqaWorker }) {
  const trigger = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const href = path => '#home/' + path + t('/it', '/en')
  const destinations = [
    ['overview', LayoutDashboard, t('Panoramica', 'Overview'), t('Sintesi','Overview')],
    ['decisions', GitPullRequest, t('Decisioni', 'Decisions')],
    ['screening', Radar, t('Screening GPQA', 'GPQA screening'), 'GPQA'],
    ['official', Trophy, t('Benchmark ufficiali', 'Official benchmarks'), t('Ufficiali', 'Official')],
  ]
  return (
    <aside className="hmRail wsRail" aria-label="Home"
      onKeyDown={event => {
        if (expanded && event.key === 'Escape') {
          setExpanded(false)
          trigger.current.focus()
        }
      }}>
      <button type="button" className="wsSkip" onClick={event => {
        const content = event.currentTarget.closest('.wsHome').querySelector('.hmMain')
        content.tabIndex = -1
        content.focus()
        content.scrollIntoView({ block: 'start' })
      }}>{t('Vai al contenuto', 'Skip to content')}</button>
      <nav className="wsMainNav" aria-label={t('Aree di lavoro', 'Workspaces')}>
        <small>{t('Spazio di lavoro', 'Workspace')}</small>
        {destinations.map(([key, Icon, label, short]) =>
          <a key={key} href={href(sections[key])} aria-label={label} onClick={() => setExpanded(false)}
            aria-current={section === key ? 'page' : undefined}>
            <Icon /><span>{label}</span><b>{short ?? label}</b>
          </a>
        )}
        <button type="button" ref={trigger} className="wsExpand" aria-expanded={expanded}
          aria-controls="ws-tools" onClick={() => setExpanded(!expanded)}
          aria-label={t('Strumenti', 'Tools')}>{expanded ? <X /> : <Menu />}</button>
      </nav>
      <nav className="wsTools" id="ws-tools" data-expanded={expanded}
        aria-label={t('Strumenti', 'Tools')} onClick={() => setExpanded(false)}>
        <small>{t('Strumenti', 'Tools')}</small>
        <a href={href('plans')} aria-current={section === 'plans' ? 'page' : undefined}>
          <SlidersHorizontal />{t('Piani locali', 'Local plans')}
        </a>
        <a href={href('gpqa/create')}><FlaskConical />{t('Nuova ipotesi', 'New hypothesis')}</a>
        <a href={href('propose')}><Plus />{t('Nuova proposta', 'New proposal')}</a>
        {gpqaWorker && <a className="wsFollowing" href={href('gpqa/runs-' + gpqaWorker)}><Activity />Compact · Live</a>}
      </nav>
    </aside>
  )
}

export function ScreenSelector({ t, run, scope, go }) {
  const options = screeningRuns(t)
  const label = t('Confronto GPQA', 'GPQA comparison')
  return (
    <label className="wsSelect">
      <Radar /><span>{t('Screening GPQA', 'GPQA screening')}</span>
      <span className="wsSlash">/</span>
      <span className="wsSelectField">
        <select aria-label={label} value={run}
          onChange={event => go(screeningLink(event.target.value, scope))}>
          {options.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
        </select>
        <ChevronDown />
      </span>
    </label>
  )
}
