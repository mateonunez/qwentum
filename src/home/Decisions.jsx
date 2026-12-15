import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  FileText,
  FlaskConical,
  RefreshCw,
  Search,
  ShieldCheck,
  Telescope,
} from 'lucide-react'
import { localRead } from '../unifiedView.js'
import { futureLink } from '../../research/screen/futureProposals.js'
import { ArchiveLink, WorkspaceNav } from './BenchNavigation.jsx'
import { readProposals } from './intake.js'
import { decisionBoard, reviewStates, visibleIdeas } from './decisionBoard.js'
import { admitted, addLink } from './stagePlan.js'
import { HistoricalReserve } from './Cohort.jsx'
import ScreenReview from './ScreenReview.jsx'
import ReviewConfirmation from './ReviewConfirmation.jsx'
import './decisions.css'

function useInbox() {
  const [epoch, reload] = useState(0)
  const [notes, set] = useState({})
  useEffect(() => {
    const controller = new AbortController()
    async function read() {
      let browser
      try {
        browser = readProposals()
      } catch {
        browser = { error: true }
      }
      let inbox
      try {
        if (import.meta.env.DEV) inbox = await localRead('bench/research-inbox', controller.signal)
      } catch {
        inbox = { inboxError: true, poolError: true }
      }
      if (!controller.signal.aborted) set({ browser, inbox, loaded: true })
    }
    function refresh() {
      if (!document.hidden) reload((n) => n + 1)
    }
    window.addEventListener('storage', refresh)
    document.addEventListener('visibilitychange', refresh)
    read()
    return () => {
      controller.abort()
      window.removeEventListener('storage', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [epoch])
  return { ...notes, refresh: () => reload((n) => n + 1) }
}

function Paper({ item: p, parent, onParent, t }) {
  const lang = t('it', 'en')
  const intake = addLink('short', admitted(p), lang)
  const sources = {
    agent: t('Agente di ricerca', 'Research agent'),
    local: t('Questo browser', 'This browser'),
    catalog: t('Catalogo', 'Catalog'),
  }
  const goals = {
    quality: t('Qualità', 'Quality'),
    speed: t('Velocità', 'Speed'),
    exact: t('Equivalenza', 'Equivalence'),
  }
  return (
    <article className="dbPaper" aria-labelledby="idea-title">
      <div className="dbByline">
        <code>{p.revision}</code> · {sources[p.origin]}
        {p.goal && ' · ' + goals[p.goal]}
        <span className="dbBadge" data-state={p.state}>
          {reviewStates(t)[p.state]}
        </span>
      </div>
      <h2 id="idea-title">{p.title}</h2>
      <p>{p.mechanism}</p>
      <div className="dbVerdict">
        <strong>{p.origin === 'agent' ? t('Revisione', 'Review') : t('Decisione', 'Decision')}</strong>
        <p>
          {p.finding ??
            t(
              'La proposta attende una valutazione del metodo e dei controlli.',
              'The proposed method and controls await review.',
            )}
        </p>
        <strong>{t('Prossimo passo', 'Next step')}</strong>
        <p>
          {p.next ??
            t(
              'Controlla fonte, costo, varianti simili e criterio di scarto prima di preparare un test.',
              'Check the source, cost, related variants and falsifier before preparing a test.',
            )}
        </p>
      </div>
      {p.diagnostic && <p><b>{p.diagnostic}</b> · {t('Le nuove verifiche su Originale sono una misura separata. Il risultato della proposta iniziale resta invariato.',
        'The new checks on Original are separate. The original proposal keeps its recorded decision.')}</p>}
      <div className="dbActions">
        {p.diagnostic && <a className="hmBtn bxPrimary" href={'#home/ud-round-short/analysis/' + lang}>
          {t('Vedi diagnostica','View diagnostic')} <ArrowRight />
        </a>}
        {intake && <a className="hmBtn bxPrimary" href={intake}>
          {t('Aggiungi al Breve','Add to Short')} <ArrowRight />
        </a>}
        {p.state === 'screen' && (
          <a className="hmBtn" href={'#home/ud-future-short/' + lang}>
            {t('Screening precedente', 'Prior screening')} <ArrowRight />
          </a>
        )}
        {p.lab && (
          <a className="hmBtn" href={futureLink(p.id, lang)}>
            <FlaskConical />
            {t('Prove in Lab', 'Lab evidence')}
          </a>
        )}
        {p.origin === 'agent' && p.state === 'develop' && (
          <a className="hmBtn" href={'#home/propose/P-agent-' + p.id + '/' + lang}>
            {t('Prepara proposta', 'Draft proposal')} <ArrowRight />
          </a>
        )}
        {p.origin === 'agent' && parent && (
          <a className="hmBtn" href={'#home/decisions/' + parent.id + '/' + lang} onClick={onParent}>
            {t('Vedi origine', 'See parent')} · {p.parents[0]} <ArrowRight />
          </a>
        )}
      </div>
      <details className="dbMethod" key={p.id}>
        <summary>{t('Metodo e fonti','Method and sources')}</summary>
        <div className="dbActions">
        {p.origin !== 'agent' && (
          <a className="hmBtn" href={'#home/propose/' + p.id + '/' + lang}>
            {p.origin === 'local'
              ? t('Apri proposta', 'Open proposal')
              : t('Deriva proposta', 'Adapt proposal')}{' '}
            <ArrowUpRight />
          </a>
        )}
        {p.citation && (
          <a className="hmBtn" target="_blank" rel="noopener noreferrer" href={p.citation}>
            <FileText />
            {t('Fonte', 'Source')} <ArrowUpRight />
          </a>
        )}
      </div>
      <dl>
        {[
          [t('Previsione', 'Prediction'), p.prediction],
          [t('Controllo', 'Control'), p.control],
          [t('Criterio di scarto', 'Falsifier'), p.falsifier],
          [t('Costo', 'Cost'), p.cost],
          [t('Riferimento', 'Reference'), p.reference],
          [t('Origine', 'Based on'), p.parents?.join(' · ')],
          [t('Formula', 'Formula'), p.formula],
          [t('Fonte', 'Source'), !p.citation && p.source],
          ['SHA-256', p.digest],
        ].map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {p.link && (
        <a href={p.link}>
          {t('Scheda completa', 'Full record')} <ArrowRight />
        </a>
      )}
      </details>
    </article>
  )
}

function Research({ lang: { t }, selected, notes }) {
  const { browser, inbox, refresh, loaded } = notes
  const [filter, change] = useState('')
  const [query, search] = useState('')
  const [offset, more] = useState(25)
  const inspector = useRef(null)
  const sidebar = useRef(null)
  const [detail, showDetail] = useState(Boolean(selected))
  const list = useMemo(() => decisionBoard(t, inbox?.items, browser?.items), [browser, inbox, t])
  const items = visibleIdeas(list, query, filter)
  const chosen = items.find((row) => row.id === selected || row.revision === selected)
  const missing = selected && !filter && !query && !chosen
  const current = missing ? null : (chosen ?? items[0])
  const count = Math.max(offset, chosen ? items.indexOf(chosen) + 1 : 0)
  const states = reviewStates(t)
  const origins = {
    agent: t('Agente', 'Agent'),
    local: t('Personali', 'Personal'),
    catalog: t('Catalogo', 'Catalog'),
  }
  const invalid = (browser?.invalid ?? 0) + (inbox?.invalid ?? 0)
  const pending = list.filter((p) => p.state === 'pending').length
  useEffect(() => {
    if (detail && chosen && inspector.current && window.matchMedia('(max-width: 700px)').matches) {
      inspector.current.scrollIntoView({ block: 'start' })
      inspector.current.focus({ preventScroll: true })
    }
  }, [selected, !!chosen, detail])
  function back() {
    showDetail(false)
    requestAnimationFrame(() => {
      const link =
        sidebar.current?.querySelector('[data-selected=true]') ?? sidebar.current?.querySelector('input')
      link?.focus({ preventScroll: true })
      link?.scrollIntoView({ block: 'center' })
    })
  }
  return (
    <>
      {(browser?.error || inbox?.inboxError || invalid > 0) && (
        <p className="dbAlert" role="alert">
          {browser?.error && t('Archivio del browser non disponibile. ', 'Browser records unavailable. ')}
          {inbox?.inboxError && t('Agente locale non raggiungibile. ', 'Local inbox unavailable. ')}
          {invalid > 0 && t('Schede non valide escluse', 'Excluded invalid records') + ' · ' + invalid}
        </p>
      )}
      <section className="dbLibrary" data-detail={!!(detail && chosen)}>
        <div className="dbSidebar" ref={sidebar}>
          <div className="dbSearch">
            <label>
              <Search />
              <input
                type="search"
                aria-label={t('Cerca proposte', 'Search proposals')}
                placeholder={t('Codice, nome o idea', 'Code, name or idea')}
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  more(25)
                }}
              />
            </label>
            <button type="button" aria-label={t('Aggiorna proposte', 'Refresh proposals')} onClick={refresh}>
              <RefreshCw />
            </button>
          </div>
          <div className="dbFilter">
            <select
              aria-label={t('Filtra proposte', 'Filter proposals')}
              value={filter}
              onChange={(e) => {
                change(e.target.value)
                more(25)
              }}
            >
              <option value="">{t('Tutte le proposte', 'All proposals')}</option>
              <option value="future">Future-Weight Programming · {list.filter(p => p.lab).length}</option>
              {[
                [t('Origine', 'Origin'), origins, 'origin'],
                [t('Stato', 'Status'), states, 'state'],
              ].map(([label, group, key]) => (
                <optgroup key={key} label={label}>
                  {Object.entries(group).map(([id, name]) => {
                    const n = list.filter((p) => p[key] === id).length
                    return (
                      <option key={id} disabled={!n} value={id}>
                        {name} · {n}
                      </option>
                    )
                  })}
                </optgroup>
              ))}
            </select>
            <small aria-live="polite">
              {items.length} {t('proposte', 'proposals')}
            </small>
          </div>
          {pending > 0 && (
            <button
              className="dbPending"
              aria-pressed={filter === 'pending'}
              onClick={() => {
                change(filter === 'pending' ? '' : 'pending')
                search('')
                more(25)
              }}
            >
              {states.pending} · {pending}
              <ChevronRight />
            </button>
          )}
          <div className="dbList">
            {items.slice(0, count).map((p) => (
              <a
                key={p.id}
                href={'#home/decisions/' + p.id + t('/it', '/en')}
                aria-current={p === chosen ? 'page' : undefined}
                data-selected={current === p}
                onClick={() => showDetail(true)}
              >
                <span>
                  <code>{p.id}</code>
                  <small data-state={p.state}>{states[p.state]}</small>
                </span>
                <span>
                  {p.title}
                  <ChevronRight />
                </span>
              </a>
            ))}
            {count < items.length && (
              <button className="hmBtn" type="button" onClick={() => more(count + 25)}>
                {t('Altre proposte', 'More proposals')} · {items.length - count}
              </button>
            )}
          </div>
        </div>
        <div className="dbInspector" ref={inspector} tabIndex={-1}>
          <button className="dbBack hmBtn" type="button" onClick={back}>
            <ArrowLeft />
            {t('Torna alle proposte', 'Back to proposals')}
          </button>
          {current ? (
            <Paper
              item={current}
              parent={list.find(
                ({ id, revision }) => id === current.parents?.[0] || revision === current.parents?.[0],
              )}
              onParent={() => {
                search('')
                change('')
                showDetail(true)
              }}
              t={t}
            />
          ) : (
            <div className="dbPaper">
              <h2>
                {!loaded
                  ? '…'
                  : missing
                    ? t('Proposta non disponibile qui', 'Proposal unavailable here')
                    : t('Nessuna corrispondenza', 'No matches')}
              </h2>
              <p>
                {missing &&
                  t(
                    'Le schede locali sono disponibili solo sul dispositivo di origine.',
                    'Local records are only available on the original device.',
                  )}
              </p>
              <a
                href={'#home/decisions' + t('/it', '/en')}
                onClick={() => {
                  search('')
                  change('')
                }}
              >
                {t('Torna a tutte le proposte', 'Show all proposals')}
              </a>
            </div>
          )}
        </div>
      </section>
    </>
  )
}

export default function Decisions({ lang, selected }) {
  const { t } = lang
  const page = ['gpqa', 'confirmation'].includes(selected) ? selected : 'research'
  const notes = useInbox()
  if (page === 'gpqa') return <div className="hmHome bxHome wsHome">
    <WorkspaceNav section="archive" t={t} />
    <div className="hmMain wsOverview dbMain">
      <ArchiveLink t={t} />
      <div className="wsWelcome"><div>
        <h1>{t('GPQA · Analisi precedenti','GPQA · Prior analyses')}</h1>
        <p>{t('Risultati dei gruppi precedenti alla selezione attuale.', 'Results from the groups that preceded the current selection.')}</p>
      </div></div>
      <ScreenReview lang={lang} notes={notes.inbox?.items} />
      <HistoricalReserve t={t} />
    </div>
  </div>
  return (
    <div className="hmHome bxHome wsHome">
      <WorkspaceNav section="decisions" t={t} />
      <div className="hmMain wsOverview dbMain">
        <div className="wsWelcome">
          <div>
            <h1>{t('Decisioni', 'Decisions')}</h1>
            <p>{t('Esamina le proposte e le prove necessarie per confermarle.',
              'Review proposals and the evidence needed to confirm them.')}</p>
          </div>
          <a className="hmBtn" href={'#home/ud-round-long' + t('/it','/en')}>
            {t('Selezione Esteso','Long selection')} <ArrowRight />
          </a>
        </div>
        <div role="navigation" aria-label={t('Fasi della ricerca', 'Research stages')} className="dbTabs">
          {[
            [Telescope, 'research', t('Proposte', 'Proposals')],
            [ShieldCheck, 'confirmation', t('Conferma', 'Confirmation')],
          ].map(([Icon, key, name]) => (
            <a
              key={key}
              aria-current={page === key ? 'page' : undefined}
              href={'#home/decisions' + (key === 'research' ? '' : '/' + key) + t('/it', '/en')}
            >
              <Icon />
              {name}
            </a>
          ))}
        </div>
        {page === 'confirmation' ? (
          <>
            {notes.inbox?.poolError && (
              <p role="alert" className="dbAlert">
                {t('Impossibile verificare il campione locale.', 'Local sample could not be verified.')}
              </p>
            )}
            <ReviewConfirmation lang={lang} pool={notes.inbox?.pool} />
          </>
        ) : (
          <Research lang={lang} selected={selected === 'research' ? null : selected} notes={notes} />
        )}
      </div>
    </div>
  )
}
