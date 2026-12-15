import { lazy, Suspense, useState, useMemo, useEffect, useRef } from 'react'
import { ArrowUpRight, Check, ChevronDown, Copy, Plus, Search, Waves, X } from 'lucide-react'
import CatalogData from '../science/CatalogData.jsx'
import { readProposals } from '../home/intake.js'
import { searchRecords, proposalLink, derivedProposals } from '../library/records.js'
import { link, stamp } from '../library/Labels.js'
import { labLink } from './contract.js'
import { recordsForLab, screeningRecords, visual } from './replay.js'
import { FilmLink } from '../films/Films.jsx'
import Paired from './Paired.jsx'
import { Region, Scenario } from './Scenarios.jsx'
import './lab.css'

const Protocol = lazy(() => import('./Protocol.jsx'))
const FutureLab = lazy(() => import('../FutureLab.jsx'))
const views = {
  paired: Paired,
  study: Protocol,
  protocol: Protocol,
  future: FutureLab,
  region: Region,
  ceiling: Scenario,
  coverage: Scenario,
}
const viewLabels = (t) => ({
  paired: t('Replay GPQA', 'GPQA replay'),
  future: t('Replay di sviluppo', 'Development replay'),
  study: t('Studio archiviato', 'Archived study'),
  ceiling: t('Limite teorico', 'Theoretical bound'),
  region: t('Copertura', 'Coverage'),
  protocol: t('Schema del test', 'Test diagram'),
  coverage: t('Scenario simulato', 'Simulated scenario'),
})

function localRecords() {
  try {
    const local = readProposals()
    const screening = screeningRecords()
    return { ...local, screening: screening.records, invalid: local.invalid + screening.invalid }
  } catch {
    return { items: [], screening: [], unavailable: true }
  }
}

function Picker({ records, record, t, lang }) {
  const [query, search] = useState('')
  const [filter, show] = useState('all')
  const [open, toggle] = useState(false)
  const rows = useRef(null)
  const labels = viewLabels(t)
  const matching = useMemo(() => searchRecords(records, query), [records, query])
  const counts = { all: matching.length, local: 0 }
  for (const r of matching) {
    const key = r.kind === 'local' ? 'local' : visual(r)
    counts[key] = (counts[key] ?? 0) + 1
  }
  const visible = matching.filter(
    (r) => filter === 'all' || (r.kind === 'local' ? 'local' : visual(r)) === filter,
  )
  useEffect(() => {
    const list = rows.current
    const item = list?.querySelector('[aria-current]')
    if (list) list.scrollTop = item && !query ? (item.previousElementSibling?.offsetTop ?? 0) : 0
  }, [record, query, filter, open])
  function clear() {
    search('')
    show('all')
  }
  return (
    <aside className="lxPicker">
      <button
        className="lxToggle"
        aria-expanded={open}
        aria-controls="lxChoices"
        onClick={() => toggle(!open)}
      >
        <Search /> {t('Cerca o cambia ipotesi', 'Find or change hypothesis')} <ChevronDown />
      </button>
      <div id="lxChoices" className={open ? 'lxOpen' : ''}>
        <div className="lxFields">
          <label className="lxSearch">
            <Search />
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              aria-label={t('Cerca ipotesi', 'Search hypotheses')}
              placeholder={t('ID, titolo, formula…', 'ID, title, formula…')}
            />
          </label>
          <select
            value={filter}
            onChange={(e) => show(e.target.value)}
            aria-label={t('Filtra per vista', 'Filter by view')}
          >
            {Object.entries({
              all: t('Tutte le viste', 'All views'),
              ...labels,
              local: t('Le mie revisioni', 'My revisions'),
            })
              .filter(([id]) => id !== 'coverage')
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name} · {counts[id] ?? 0}
                </option>
              ))}
          </select>
        </div>
        <div className="lxList" ref={rows}>
          {visible.map((r) => (
            <a
              key={r.id}
              href={labLink(r.id, lang)}
              onClick={() => toggle(false)}
              aria-current={r.id === record?.id ? 'page' : undefined}
            >
              <div>
                <b>{r.id}</b>
                <small>{labels[visual(r)]}</small>
              </div>
              {r.title[lang]}
            </a>
          ))}
        </div>
        <div className="lxFooter">
          <small role="status">
            {visible.length
              ? visible.length + ' / ' + records.length
              : t('Nessuna corrispondenza', 'No matches')}
          </small>
          {(query || filter !== 'all') && (
            <button onClick={clear}>
              <X /> {t('Azzera filtri', 'Clear filters')}
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}

function CopyView({ href, t }) {
  const [state, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(href, location.href).href)
      set('ok')
    } catch {
      set('failed')
    }
  }
  return (
    <div className="lxCopy">
      <button className="lxAction" onClick={copy}>
        {state === 'ok' ? <Check /> : <Copy />}
        {state === 'ok' ? t('Copiato', 'Copied') : t('Copia link alla vista', 'Copy view link')}
      </button>
      {state === 'failed' && (
        <a href={href}>
          {t('Apri link', 'Open link')} <ArrowUpRight />
        </a>
      )}
    </div>
  )
}

function Workspace({ record, records, data, settings, t, lang }) {
  const mode = visual(record)
  const View = views[mode]
  const local = record.kind === 'local'
  const screening = record.origin === 'screen'
  const source = screening
    ? '#home/screen/' + record.id + '/' + lang
    : local
      ? '#home/propose/' + record.id + '/' + lang
      : link(record.id, lang)
  const draft = proposalLink(record.id, lang)
  const parents = record.parents ?? record.screen?.parents ?? []
  const derived = [
    ...derivedProposals(records, record),
    ...records.filter(
      (item) =>
        item.kind === 'local' &&
        item.parents?.some((id) => id === record.id || id === record.screen?.revision),
    ),
  ]
  const share = (params) => {
    const href = labLink(record.id, lang, params)
    return <CopyView key={href} href={href} t={t} />
  }
  return (
    <section className="lxWork">
      <div className="lxLine">
        <span className="lxBadge">{viewLabels(t)[mode]}</span>
        <a className="lxText" href={source}>
          {screening
            ? 'Screening'
            : local
              ? t('Proposta e JSON', 'Proposal and JSON')
              : t('Scheda ipotesi', 'Hypothesis card')}{' '}
          <ArrowUpRight />
        </a>
      </div>
      <h2>
        <span>{record.screen?.revision ?? record.id}</span> {record.title[lang]}
      </h2>
      {!local && <FilmLink record={record} compact {...{ t, lang }} />}
      {mode === 'paired' ? (
        <details className="lxIntro">
          <summary>{t('Cosa cambia in questa versione?', 'What changes in this version?')}</summary>
          <p>{record.summary[lang]}</p>
        </details>
      ) : (
        mode !== 'protocol' && <p className="lxSummary">{record.summary[lang]}</p>
      )}
      <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
        <View
          {...{ record, records, data, settings, t, lang, share }}
          embedded
          id={record.id}
          expected={record.screen?.revision}
        />
      </Suspense>
      {local && !screening && (
        <small>
          {t(
            'Solo in questo browser. Per ricreare la vista altrove importa prima la stessa revisione JSON in Home.',
            'Browser only. Import the same JSON revision in Home before opening this link elsewhere.',
          )}
        </small>
      )}
      {record.test && mode !== 'future' && mode !== 'protocol' && (
        <p>
          <b>{t('Come smentirla', 'How to refute it')}</b> · {record.test[lang]}
        </p>
      )}
      {record.rule && mode !== 'protocol' && <code className="lxRule">{record.rule}</code>}
      {(parents.length > 0 || derived.length > 0) && (
        <div className="lxLineage">
          {parents.map((id) => {
            const parent = records.find((r) => r.id === id || r.screen?.revision === id)
            return parent ? (
              <a key={id} href={labLink(parent.id, lang)}>
                {id}
              </a>
            ) : (
              <span key={id}>{id}</span>
            )
          })}
          {!!parents.length && ' → '}
          <b>{record.id}</b>
          {!!derived.length && ' → '}
          {derived.map((item) => (
            <a key={item.id} href={labLink(item.id, lang)}>
              {item.id}
            </a>
          ))}
        </div>
      )}
      <div className="lxLine lxBottom">
        <small>
          {local
            ? t('Revisione locale', 'Local revision')
            : t('Catalogo', 'Catalog') + ' · ' + stamp(data, lang)}
        </small>
        {draft && (
          <a className="lxText" href={draft}>
            <Plus /> {t('Deriva una proposta', 'Draft a related proposal')}
          </a>
        )}
      </div>
    </section>
  )
}

function Explorer({ data, path, lang, t }) {
  const [library, refresh] = useState(localRecords)
  useEffect(() => {
    const update = () => refresh(localRecords())
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])
  const records = useMemo(
    () => [...recordsForLab(data.records, library.items), ...library.screening],
    [data, library],
  )
  const [, , id = 'H37', ...settings] = path.split('/')
  const record = records.find((r) => r.id.toLowerCase() === id.toLowerCase())
  return (
    <>
      {library.unavailable || library.invalid > 0 ? (
        <p role="alert">
          {t('Alcune revisioni locali non sono leggibili.', 'Some local revisions could not be read.')}
        </p>
      ) : null}
      <div className="lxGrid">
        <Picker {...{ records, record, t, lang }} />
        {record ? (
          <Workspace key={path} {...{ record, records, data, t, lang, settings }} />
        ) : (
          <section className="lxWork">
            <h2>
              {id} · {t('Scheda non disponibile', 'Card unavailable')}
            </h2>
            <p>
              {t(
                'Controlla il codice o importa in Home la revisione locale.',
                'Check the ID or import the local revision in Home.',
              )}
            </p>
            <a className="lxText" href={'#lab/' + lang}>
              {t('Torna al Lab', 'Back to Lab')}
            </a>
          </section>
        )}
      </div>
    </>
  )
}

export default function Laboratory({ path, lang, t }) {
  return (
    <div className="lx">
      <div className="lxHead">
        <div>
          <h1>{t('Laboratorio', 'Lab')}</h1>
          <p>
            {t(
              'Scegli un’ipotesi e riproduci il grafico. Nessuna nuova inferenza.',
              'Pick a hypothesis and replay its chart. No new inference.',
            )}
          </p>
        </div>
        <div className="lxLine">
          <a className="lxAction" href={'#lab/weights/' + lang}>
            <Waves /> {t('Pesi BF16', 'BF16 weights')}
          </a>
          <a className="lxAction" href={'#home/propose/' + lang}>
            <Plus /> {t('Nuova proposta', 'New proposal')}
          </a>
        </div>
      </div>
      <CatalogData t={t}>{(data) => <Explorer {...{ data, path, lang, t }} />}</CatalogData>
    </div>
  )
}
