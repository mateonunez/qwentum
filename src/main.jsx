import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Archive,
  ArrowRight,
  BookOpen,
  Bookmark,
  Box,
  Braces,
  Check,
  ChevronDown,
  Cpu,
  Database,
  Download,
  FileText,
  FlaskConical,
  House,
  Lightbulb,
  Plus,
  Search,
  Trash2,
  Waves,
  X,
} from 'lucide-react'
import { defaults, exportMatrix, loadWeights, measure, names, source, tensor, sha } from './physics'
import Scene from './Scene'
import { Params, Results, Guide } from './LabPanels'
import ArchiveIndex from './ArchiveIndex'
import { routeFor } from './routes'
import './benchmark.css'
import './research.css'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'

const BenchHome = React.lazy(() => import('./home/BenchHome.jsx'))
const UltimaHome = React.lazy(() => import('./UltimaHome.jsx'))
const ArchivedReport = React.lazy(() => import('./Benchmark'))
const Reader = React.lazy(() => import('./science/Reader.jsx'))
const HypothesisLibrary = React.lazy(() => import('./library/Library.jsx'))
const FutureLab = React.lazy(() => import('./FutureLab.jsx'))
const Laboratory = React.lazy(() => import('./lab/Laboratory.jsx'))
import './library/navigation.css'
import Appearance from './theme/Appearance.jsx'
const kinds = ['Simulazione', 'Ipotesi', 'Piano', 'Nota']
const icons = [Waves, Lightbulb, FileText, BookOpen]
const seeds = [
  {
    id: 'selective-stop',
    title: 'Interferenza selettiva su Qwen4',
    kind: kinds[1],
    body: 'Una sola riga di pesi può frenare la chiusura all’inizio e favorirla più avanti? Confronta la previsione nelle sei traiettorie registrate.',
  },
  {
    id: 'a',
    title: 'Interferenza su Qwen4',
    kind: kinds[0],
    p: defaults,
    body: 'Righe 8 e 9, colonne 233 e 466. Confronta i valori originali con quelli generati dalle due onde e verifica l’errore di inversione.',
  },
  {
    id: 'f',
    title: 'Fase prevista per la colonna 233',
    kind: kinds[1],
    p: { ...defaults, phi: 347 },
    body: 'Fissiamo θ a 45°. Per massimizzare uᵀA′ prima di arrotondare basta combinare le proiezioni di B e della sua rotazione di 90°. La fase ottima è 346,97°. Confronta 347° e 90° nel pannello dei parametri. La proiezione misura un contrasto lessicale, non la qualità delle risposte.',
  },
  {
    id: 'b',
    title: 'Apprendere la direzione u',
    kind: kinds[1],
    p: { ...defaults, mode: 'mirror' },
    body: 'Un agente può proporre direzioni u e ricevere un premio basato sulla variazione della qualità su esempi di sviluppo. Penalizzare le regressioni su compiti protetti. Per confrontare RL, ricerca casuale e direzioni lessicali, tenere fisso il numero di valutazioni. L’inversione recupera lo stato precedente solo in precisione ideale. La ricompensa richiede dati esterni ai pesi.',
  },
  {
    id: 'c',
    title: 'Validare i pesi generati',
    kind: kinds[2],
    p: defaults,
    body: 'Fissare prima gli esempi di test. Confrontare checkpoint originale, rotazione casuale della stessa intensità e rotazione scelta su dati di sviluppo. Misurare accuratezza, ripetizioni, costo e regressioni a parità di decoding. Verificare anche la variante BF16. Le misure geometriche da sole non stabiliscono un aumento di qualità.',
  },
  {
    id: 'd',
    title: 'Tre indici su 512',
    kind: kinds[0],
    p: { ...defaults, mode: 'grover' },
    body: 'Le colonne 228, 233 e 466 superano la soglia 0,1. Osserva la probabilità dopo il decimo passo. La maschera è precalcolata classicamente.',
  },
  {
    id: 'e',
    title: 'Compatibilità e fase',
    kind: kinds[0],
    p: { ...defaults, mode: 'test', phi: 0 },
    body: 'Misura il prodotto scalare normalizzato fra due colonne mediante un’interferenza ideale.',
  },
]
const storageKey = 'qwentum.archive.v1'
function readArchive() {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (
      !Array.isArray(rows) ||
      !rows.every(
        (r) =>
          typeof r.title === 'string' &&
          typeof r.body === 'string' &&
          kinds.includes(r.kind) &&
          Object.hasOwn(names, r.p?.mode) &&
          [r.p.a, r.p.b].every((v) => Number.isInteger(v) && v >= 0 && v < 512) &&
          (r.p.mode === 'mirror' || r.p.a !== r.p.b) &&
          Number.isInteger(r.p.pair) &&
          r.p.pair >= 0 &&
          r.p.pair < 1024 &&
          Number.isInteger(r.p.k) &&
          r.p.k >= 0 &&
          r.p.k <= 20 &&
          [r.p.theta, r.p.phi].every(Number.isInteger) &&
          r.p.theta >= 0 &&
          r.p.theta <= 90 &&
          r.p.phi >= 0 &&
          r.p.phi <= 360 &&
          Number.isFinite(r.p.threshold) &&
          r.p.threshold >= 0.01 &&
          r.p.threshold <= 0.15 &&
          typeof r.id === 'string' &&
          Number.isFinite(r.created),
      )
    )
      return null
    return rows
  } catch {
    return null
  }
}
function Dialog({ title, children, close, english }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="row">
          <h2>{title}</h2>
          <button title={english ? 'Close' : 'Chiudi'} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function download(p, m, data) {
  const snapshot = { source, tensor, sha256: sha, parameters: p, ...m }
  const content = data
    ? exportMatrix(data, p, m)
    : JSON.stringify(snapshot, (_, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v), 2)
  const link = document.createElement('a')
  link.download = 'qwentum-' + p.mode + (data ? '-down_proj.bf16' : '.json')
  link.href = URL.createObjectURL(
    new Blob([content], { type: data ? 'application/octet-stream' : 'application/json' }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
const enModes = {
  waves: 'Weight interference',
  mirror: 'Householder reflection',
  grover: 'Grover amplification',
  test: 'Hadamard test',
}
const enKinds = ['Simulation', 'Hypothesis', 'Plan', 'Note']
const enExamples = {
  'selective-stop': [
    'Selective interference on Qwen4',
    'Can one weight row delay early stops and encourage later ones? Compare the predictions on six recorded trajectories.',
  ],
  a: [
    'Interference on Qwen4',
    'Rows 8 and 9, columns 233 and 466. Compare the original values with the two waves and inspect the inversion error.',
  ],
  f: [
    'Predicted phase for column 233',
    'At θ = 45°, combine the projections of B and its 90° rotation to maximize uᵀA′ before rounding. Compare the optimum near 347° with 90°. This measures lexical contrast. Answer quality needs its own test.',
  ],
  b: [
    'Learning the direction u',
    'Use development outcomes to reward proposed directions and penalize regressions. Give reinforcement learning, random search and lexical directions the same evaluation budget. Inversion is exact only at ideal precision.',
  ],
  c: [
    'Validating generated weights',
    'Freeze the test cases. Compare the original, a random rotation with a matched norm and a phase chosen on development data. Measure accuracy, repetition, cost and regressions with identical decoding. Check BF16 separately.',
  ],
  d: [
    'Three indices out of 512',
    'Columns 228, 233 and 466 exceed 0.1. Inspect the probability at step ten. The mask is computed classically.',
  ],
  e: [
    'Compatibility and phase',
    'Measure the normalized inner product of two columns using ideal interference.',
  ],
}
function Library({ saved, open, remove, create, english }) {
  const t = (it, en) => (english ? en : it)
  const label = (kind) => (kind === 'Tutti' ? t(kind, 'All') : t(kind, enKinds[kinds.indexOf(kind)]))
  const examples = english
    ? seeds.map((r) => ({ ...r, title: enExamples[r.id][0], body: enExamples[r.id][1] }))
    : seeds
  const [filter, setFilter] = useState('Tutti')
  const [q, setQ] = useState('')
  const entries = [...(saved || []), ...examples].filter(
    (r) =>
      (filter === 'Tutti' || r.kind === filter) &&
      (r.title + ' ' + r.body).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <>
      <div className="headline">
        <div>
          <h2>{t('Voci del laboratorio', 'Lab entries')}</h2>
          <p>
            {t(
              'Le tue registrazioni sono salvate in questo browser.',
              'Your entries are stored in this browser.',
            )}
          </p>
        </div>
        <button className="primary" onClick={create}>
          <Plus />
          {t('Nuova voce', 'New entry')}
        </button>
      </div>
      <div className="filters">
        <div className="search">
          <Search />
          <input
            placeholder={t('Cerca nelle voci', 'Search entries')}
            aria-label={t('Cerca nelle voci', 'Search entries')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          aria-label={t('Tipo di voce', 'Entry type')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['Tutti', ...kinds].map((kind) => (
            <option key={kind} value={kind}>
              {label(kind)}
            </option>
          ))}
        </select>
      </div>
      <div className="entries">
        {entries.map((r) => {
          const Icon = icons[kinds.indexOf(r.kind)]
          return (
            <article className="panel" key={r.id}>
              <div className="row">
                <small>
                  <Icon />
                  {label(r.kind)}
                </small>
                {r.created ? (
                  <button onClick={() => remove(r)} title={t('Elimina', 'Delete')}>
                    <Trash2 />
                  </button>
                ) : (
                  <small>Qwentum</small>
                )}
              </div>
              <h2>{r.title}</h2>
              <p>{r.body}</p>
              <small>
                {r.created && new Date(r.created).toLocaleString(t('it-IT', 'en-GB')) + ' · '}
                {r.id === 'selective-stop'
                  ? t('Proiezione · High', 'Projection · High')
                  : t(names[r.p.mode], enModes[r.p.mode])}
              </small>
              {r.id === 'selective-stop' ? (
                <a className="link" href={'#archivio/selective' + t('/it', '/en')}>
                  {t('Esplora la previsione', 'Explore the forecast')} <ArrowRight />
                </a>
              ) : (
                <button className="link" onClick={() => open(r)}>
                  {t('Apri nel laboratorio', 'Open in Lab')} <ArrowRight />
                </button>
              )}
            </article>
          )
        })}
      </div>
      {!entries.length && (
        <p>{t('Nessun risultato. Prova un altro filtro.', 'No matches. Try another filter.')}</p>
      )}
    </>
  )
}
function currentSection() {
  return routeFor(location.hash)
}

function App() {
  const [data, setData] = useState(null)
  const [weightsError, setWeightsError] = useState(null)
  const [p, setP] = useState(defaults)
  const [saved, setSaved] = useState(readArchive)
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const [section, setSection] = useState(currentSection)
  const [toast, setToast] = useState('')
  const [revision, setRevision] = useState(0)
  const isLab = section.startsWith('lab/')
  const future = section.startsWith('lab/future/')
  const weightLab = section.startsWith('lab/weights/')
  const english = section.endsWith('/en')
  const path = section.replace(/\/(en|it)$/, '')
  const home = path.startsWith('home/')
  const activeHome = /^home\/(gpqa(?:\/[\w.+°-]+)?|live|baseline|ud-gpqa|plans|ud-(?:study|all|future)(?:-short|-long)?|ud-tasks(?:-terminal|-deepswe|-nl2repo|-128)?|gpqa-short|gpqa-long|terminal|deepswe|nl2repo|compare\/[\w.+-]+|(?:decisions|propose)(?:\/[\w.+-]+)?)$/.test(path)
  const ultima = path.startsWith('ultima/')
  const library = path.split('/')[0] === 'hypotheses'
  const t = (it, en) => (english ? en : it)
  const to = (path) => '#' + path + t('/it', '/en')
  const m = useMemo(() => (data && weightLab ? measure(data, p) : null), [p, data, weightLab])
  useEffect(() => {
    document.title =
      'Qwentum · ' +
      (isLab ? (english ? 'Lab' : 'Laboratorio') : activeHome ? 'Home' : library ? t('Ipotesi', 'Hypotheses') : ultima ? 'Ultima' : english ? 'Archive' : 'Archivio')
    document.documentElement.lang = english ? 'en' : 'it'
  }, [english, activeHome, library, ultima, isLab])
  useEffect(() => {
    if (!weightLab || data) return
    let stale = false
    loadWeights()
      .then((weights) => {
        if (!stale) setData(weights)
      })
      .catch((cause) => {
        if (!stale) setWeightsError(cause.message)
      })
    return () => {
      stale = true
    }
  }, [weightLab, data])
  function close() {
    setModal(null)
    setError('')
  }
  function apply(next) {
    setP(next)
    setRevision((n) => n + 1)
  }
  function reset(mode) {
    apply({ ...defaults, mode, phi: mode === 'test' ? 0 : 90 })
  }
  function change(patch) {
    setP((old) => ({ ...old, ...patch }))
  }
  useEffect(() => {
    function navigate() {
      setSection(currentSection())
      close()
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 3000)
      return () => clearTimeout(timer)
    }
  }, [toast])
  function persist(entry) {
    const current = readArchive()
    if (!current) {
      setError(
        t(
          'Archivio locale non leggibile. Esporta la simulazione per conservarla.',
          'Local archive unavailable. Export your simulation to keep a copy.',
        ),
      )
      return
    }
    const next = entry ? [entry, ...current] : current.filter((row) => row.id !== modal.id)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setSaved(next)
      close()
      setToast(entry ? t('Salvato in archivio', 'Saved to archive') : t('Voce eliminata', 'Entry deleted'))
    } catch {
      setError(
        t(
          'Spazio locale non disponibile. Esporta la simulazione in JSON.',
          'Local storage unavailable. Export the simulation as JSON.',
        ),
      )
    }
  }
  useEffect(() => {
    const sync = () => setSaved(readArchive())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return (
    <>
      <header>
        <div className="shell bar">
          <a className="brand" href={to('home/live')}>
            <img src="/orbit.svg" alt="" />
            Qwentum
          </a>
          <nav>
            <a className="homeLink" href={to('home/live')} aria-current={activeHome ? 'page' : undefined}>
              <House />
              Home
            </a>
            <a className="libraryLink" href={to('hypotheses')} aria-current={library ? 'page' : undefined}>
              <BookOpen />
              {t('Ipotesi', 'Hypotheses')}
            </a>
            <a href={to('lab')} aria-current={isLab ? 'page' : undefined}>
              <FlaskConical />
              {t('Laboratorio', 'Lab')}
            </a>
            <a href={to('archivio')} aria-current={!activeHome && !isLab && !library ? 'page' : undefined}>
              <Archive />
              {t('Archivio', 'Archive')}
            </a>
          </nav>
          <div className="right">
            <Appearance t={t} />
            <a className="outline language" href={'#' + path + t('/en', '/it')}>
              {t('English', 'Italiano')}
            </a>
            {weightLab && (
              <>
                <button
                  className="model"
                  title={t('Dettagli del modello', 'Model details')}
                  onClick={() => setModal('model')}
                >
                  <i /> <span>Qwen4-35B-A3B</span> <ChevronDown />
                </button>
                <button
                  title={t('Guida', 'Guide')}
                  className="guideBtn"
                  disabled={!data}
                  onClick={() => setModal('guide')}
                >
                  <BookOpen /> <span>{t('Guida', 'Guide')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="shell">
        {!saved && (
          <p role="alert">{t('Archivio locale non leggibile.', 'Could not read the local archive.')}</p>
        )}
        {future ? (
          <React.Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
            <FutureLab id={path.split('/')[2]} lang={english ? 'en' : 'it'} t={t} />
          </React.Suspense>
        ) : isLab && !weightLab ? (
          <React.Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
            <Laboratory path={path} lang={english ? 'en' : 'it'} t={t} />
          </React.Suspense>
        ) : weightLab && !data ? (
          weightsError ? (
            <div role="alert">
              {t(weightsError, 'Could not load or verify BF16 weights.')}
              <button className="outline" onClick={() => location.reload()}>
                {t('Riprova', 'Try again')}
              </button>
            </div>
          ) : (
            <p role="status">{t('Caricamento pesi BF16…', 'Loading BF16 weights…')}</p>
          )
        ) : isLab ? (
          <>
            <div className="headline">
              <div>
                <h1>
                  <button className="title" onClick={() => setModal('modes')}>
                    {t(names[p.mode], enModes[p.mode])}
                    <ChevronDown />
                  </button>
                </h1>
                <div className="meta">
                  <Database /> Layer 39 <b>/</b> shared_expert.down_proj <b>/</b> BF16
                </div>
              </div>
              <div className="actions">
                <a className="outline" href={to('lab')}>
                  <FlaskConical /> {t('Esplora ipotesi', 'Explore hypotheses')}
                </a>
                <a className="outline" href={to('lab/future/P102')}>
                  <Waves /> Future-Weight Programming
                </a>
                <button className="outline" onClick={() => setModal('export')}>
                  <Download />
                  {t('Esporta', 'Export')}
                </button>
                <button className="primary" onClick={() => setModal('save')}>
                  <Bookmark />
                  {t('Salva in archivio', 'Save to archive')}
                </button>
              </div>
            </div>
            <div className="lab">
              <Scene english={english} key={revision} p={p} m={m} />
              <Params
                english={english}
                p={p}
                m={m}
                change={change}
                reset={() => reset(p.mode)}
                help={() => setModal('guide')}
              />
            </div>
            <Results english={english} key={p.mode} p={p} m={m} explain={() => setModal('guide')} />
            <footer>
              <Cpu /> {t('Simulazione classica sui pesi raw', 'Classical simulation on raw weights')}{' '}
              <span>{t('2.048', '2,048')} × 512</span>
            </footer>
          </>
        ) : library ? (
          <React.Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
            {path.split('/')[1] === 'research' ? (
              <Reader id={path.split('/')[2]} lang={english ? 'en' : 'it'} />
            ) : (
              <HypothesisLibrary id={path.split('/')[1]} lang={english ? 'en' : 'it'} />
            )}
          </React.Suspense>
        ) : home || ultima ? (
          <React.Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
            {activeHome ? <BenchHome section={path} english={english} /> : <UltimaHome section={path} english={english} />}
          </React.Suspense>
        ) : path.startsWith('archivio/') ? (
          <React.Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
            <ArchivedReport
              suite={path.split('/')[1]}
              english={english}
              open={(phi) => {
                apply({ ...defaults, phi })
                location.hash = to('lab/weights')
              }}
            />
          </React.Suspense>
        ) : (
          <ArchiveIndex english={english}>
            <Library
              english={english}
              saved={saved}
              open={(r) => {
                apply(r.p)
                location.hash = to('lab/weights')
              }}
              remove={setModal}
              create={() => setModal('save')}
            />
          </ArchiveIndex>
        )}
      </main>
      {modal === 'export' && (
        <Dialog english={english} title={t('Esporta', 'Export')} close={close}>
          <button
            className="option"
            onClick={() => {
              download(p, m)
              close()
            }}
          >
            <Braces />
            {t('Parametri e risultati', 'Parameters and results')} · JSON
          </button>
          {m.before && (
            <>
              <button
                className="option"
                onClick={() => {
                  download(p, m, data)
                  close()
                }}
              >
                <Database />
                {t('Matrice modificata', 'Edited matrix')} · BF16
              </button>
              <p>
                {t(
                  'Solo down_proj del layer 39. File binario di 2 MiB senza intestazione, 2.048 righe × 512 colonne, ordine per righe, little-endian. La copia originale resta invariata.',
                  'Layer 39 down_proj only. Headerless 2 MiB binary, 2,048 rows × 512 columns, row-major, little-endian. The original stays unchanged.',
                )}
              </p>
            </>
          )}
        </Dialog>
      )}
      {modal === 'modes' && (
        <Dialog english={english} title={t('Simulazioni', 'Simulations')} close={close}>
          {Object.entries(names).map(([mode, name]) => (
            <button
              className="option"
              key={mode}
              onClick={() => {
                if (mode !== p.mode) reset(mode)
                close()
              }}
            >
              <Box />
              {t(name, enModes[mode])}
              {p.mode === mode && <Check />}
            </button>
          ))}
        </Dialog>
      )}
      {modal === 'guide' && (
        <Dialog english={english} title={t(names[p.mode], enModes[p.mode])} close={close}>
          <Guide english={english} p={p} m={m} />
        </Dialog>
      )}
      {modal === 'model' && (
        <Dialog english={english} title="Qwen4-35B-A3B" close={close}>
          <div className="guide">
            <p>{t('Estratto BF16 locale · shard 32 di 33', 'Local BF16 excerpt · shard 32 of 33')}</p>
            <pre>{tensor}</pre>
            <p>
              {t(
                '1.048.576 pesi dell’esperto condiviso e 13 righe della testa di output. Le modifiche vengono calcolate in memoria.',
                '1,048,576 shared expert weights and 13 output head rows. Changes are computed in memory.',
              )}
            </p>
            <small>SHA-256 · {t('estratto locale', 'local excerpt')}</small>
            <pre>{sha}</pre>
            <a href={source} target="_blank" rel="noreferrer">
              {t('Checkpoint originale', 'Original checkpoint')} ↗
            </a>
          </div>
        </Dialog>
      )}
      {modal === 'save' && (
        <Dialog english={english} title={t('Salva in archivio', 'Save to archive')} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const fields = Object.fromEntries(new FormData(e.target))
              if (!fields.title.trim()) {
                setError(t('Inserisci un titolo.', 'Enter a title.'))
                return
              }
              persist({ ...fields, id: crypto.randomUUID(), created: Date.now(), p })
            }}
          >
            <label>
              {t('Titolo', 'Title')}
              <input
                name="title"
                maxLength={100}
                required
                defaultValue={isLab ? t(names[p.mode], enModes[p.mode]) : ''}
              />
            </label>
            <label>
              {t('Tipo', 'Type')}
              <select name="kind" defaultValue={isLab ? 'Simulazione' : 'Ipotesi'}>
                {kinds.map((kind, i) => (
                  <option key={kind} value={kind}>
                    {t(kind, enKinds[i])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Note', 'Notes')}
              <textarea
                name="body"
                placeholder={t(
                  'Osservazioni, ipotesi o prossimi passi…',
                  'Observations, hypotheses or next steps…',
                )}
                rows={4}
              />
            </label>
            <small>
              {t('Include i parametri correnti', 'Includes current parameters')} ·{' '}
              {t(names[p.mode], enModes[p.mode])}
            </small>
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              <Bookmark />
              {t('Salva', 'Save')}
            </button>
          </form>
        </Dialog>
      )}
      {modal?.id && (
        <Dialog english={english} title={t('Eliminare questa voce?', 'Delete this entry?')} close={close}>
          <p>{modal.title}</p>
          {error && <p role="alert">{error}</p>}
          <button className="outline" onClick={() => persist(null)}>
            {t('Elimina dall’archivio', 'Delete from archive')}
          </button>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </>
  )
}
// Reuse the mounted root when Vite replaces the application shell during editing.
const root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root'))
if (import.meta.hot) import.meta.hot.data.root = root
root.render(<App />)
