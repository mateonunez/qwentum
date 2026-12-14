import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, Download, FlaskConical, GitBranch, ListChecks, Upload } from 'lucide-react'
import { addProposal, maxBytes, parseProposal, proposal, readProposals, ref } from './intake.js'
import './intake.css'

function load() {
  try {
    return readProposals()
  } catch {
    return { items: [], unavailable: true }
  }
}

function download(item) {
  const blob = new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.download = ref(item) + '.json'
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

function message(error, t) {
  const notes = {
    duplicate: t('Questa revisione è già presente.', 'That revision already exists.'),
    conflict: t('Questo ID ha già un altro tipo.', 'This ID already belongs to another type.'),
    title: t('Inserisci entrambi i nomi.', 'Enter both names.'),
    parents: t(
      'Controlla gli ID. Usa fino a 8 riferimenti distinti.',
      'Check the IDs. Use up to 8 distinct references.',
    ),
    reference: t('Usa Original o un ID come H16.3.', 'Use Original or an ID like H16.3.'),
    source: t('Indica la fonte del benchmark.', 'Provide the benchmark source.'),
    content: t('Verifica che i campi siano compilati.', 'Check the required fields.'),
    storage: t('Impossibile salvare nel browser.', 'Could not save to this browser.'),
  }
  return Object.hasOwn(notes, error)
    ? notes[error]
    : t(
        'Proposta non valida. Importa un singolo JSON fino a 32 KiB.',
        'Invalid proposal. Import one JSON file up to 32 KiB.',
      )
}

function topics(benchmark, t) {
  return [
    [
      'mechanism',
      benchmark
        ? t('Prove, dati e suddivisione', 'Tasks, data and split')
        : t('Cosa cambia e quali dati usa', 'Mechanism and inputs'),
    ],
    [
      'control',
      benchmark
        ? t('Condizioni da mantenere uguali', 'Conditions to hold constant')
        : t('Controllo per isolare l’effetto', 'Control to isolate the effect'),
    ],
    [
      'criterion',
      benchmark
        ? t('Metrica e regola di valutazione', 'Metric and scoring rule')
        : t('Previsione e soglia di successo', 'Prediction and success threshold'),
    ],
    [
      'falsifier',
      benchmark
        ? t('Cosa invaliderebbe il confronto?', 'What would invalidate the comparison?')
        : t('Cosa smentirebbe l’ipotesi?', 'What would refute the hypothesis?'),
    ],
  ]
}

function Editor({ kind, base, onSave, t }) {
  const benchmark = kind === 'benchmark'
  const related = base?.parents.slice(base.revision === 1 ? 0 : 1)
  return (
    <form
      className="qiForm"
      onSubmit={(event) => {
        event.preventDefault()
        const fields = Object.fromEntries(new FormData(event.currentTarget))
        onSave(() => proposal(kind, fields, base))
      }}
    >
      {base && (
        <small>
          {t('Deriva da', 'Based on')} {ref(base)} · {t('Nuova revisione', 'New revision')}{' '}
          {base.revision + 1}
        </small>
      )}
      <div className="qiPair">
        <label>
          {t('Nome inglese', 'English name')}
          <input name="en" lang="en" defaultValue={base?.title.en} required maxLength={90} />
        </label>
        <label>
          {t('Nome italiano', 'Italian name')}
          <input name="it" lang="it" defaultValue={base?.title.it} required maxLength={90} />
        </label>
      </div>
      <div className="qiPair">
        <label>
          {t('Modello di riferimento', 'Baseline')}
          <input name="reference" defaultValue={base?.reference ?? 'Original'} required maxLength={42} />
        </label>
        <label>
          {t('ID collegati · facoltativi', 'Related IDs · optional')}
          <input
            name="parents"
            defaultValue={related?.join(', ')}
            maxLength={350}
            placeholder="P101, R104, H16.3"
          />
        </label>
      </div>
      {topics(benchmark, t).map(([field, label]) => (
        <label key={field}>
          {label}
          <textarea name={field} rows={2} defaultValue={base?.[field]} required maxLength={1000} />
        </label>
      ))}
      <label>
        {t('Fonte', 'Source')}
        {!benchmark && t(' · facoltativa', ' · optional')}
        <input
          name="source"
          placeholder={t('Documento, dataset o URL', 'Document, dataset or URL')}
          defaultValue={base?.source}
          required={benchmark}
          maxLength={500}
        />
      </label>
      <button className="hmBtn bxPrimary" type="submit">
        {t('Salva proposta locale', 'Save local proposal')}
      </button>
    </form>
  )
}

export default function Intake({ lang }) {
  const { t } = lang
  const [library, setLibrary] = useState(load)
  const [selected, select] = useState(null)
  const [kind, edit] = useState(null)
  const [error, setError] = useState('')
  const [query, search] = useState('')
  const file = useRef(null)
  const top = useRef(null)
  useEffect(() => {
    const refresh = () => setLibrary(load())
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  useEffect(() => {
    top.current?.scrollIntoView({ block: 'start' })
  }, [selected, kind])

  function navigate(item, mode = null) {
    setError('')
    if (!item && !mode) search('')
    select(item)
    edit(mode)
  }
  function save(factory) {
    try {
      const item = factory()
      addProposal(item)
      setLibrary(load())
      navigate(item)
    } catch (problem) {
      setError(problem instanceof DOMException ? 'storage' : problem.message)
    }
  }
  async function importFile(event) {
    const input = event.currentTarget
    const chosen = input.files[0]
    input.value = ''
    if (!chosen) return
    if (chosen.size > maxBytes) return setError('invalid')
    try {
      const raw = await chosen.text()
      save(() => parseProposal(raw))
    } catch {
      setError('invalid')
    }
  }
  const { items, invalid, unavailable } = library
  const label = (type) => (type === 'benchmark' ? 'Benchmark' : t('Ipotesi', 'Hypothesis'))
  const rows = items
    .filter((item) =>
      [ref(item), item.title.en, item.title.it, label(item.kind)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.id.localeCompare(b.id) || b.revision - a.revision)
  const hasLater =
    selected && items.some((item) => item.id === selected.id && item.revision > selected.revision)
  return (
    <section className="qi" ref={top}>
      {(selected || kind) && (
        <div className="qiBar">
          <button type="button" className="hmBtn" onClick={() => navigate(kind ? selected : null)}>
            <ArrowLeft />
            {kind ? t('Annulla', 'Cancel') : t('Proposte', 'Proposals')}
          </button>
          <strong>{label(kind || selected.kind)}</strong>
        </div>
      )}
      <p className="qiIntro">
        {t(
          'Solo in questo browser. Le proposte richiedono una revisione prima di entrare nel piano.',
          'Saved in this browser only. Proposals need review before they can enter a plan.',
        )}
      </p>
      {unavailable && <p role="alert">{message('storage', t)}</p>}
      {!!invalid && (
        <p role="alert">
          {t('Revisioni locali non leggibili', 'Unreadable local revisions')} · {invalid}
        </p>
      )}
      {kind ? (
        <Editor kind={kind} base={selected} onSave={save} t={t} />
      ) : selected ? (
        <>
          <div className="qiIdentity">
            <code>{ref(selected)}</code>
            <h3>{t(selected.title.it, selected.title.en)}</h3>
            <small>{t(selected.title.en, selected.title.it)}</small>
          </div>
          <dl>
            {[
              ['reference', t('Riferimento', 'Baseline')],
              ['parents', t('Deriva da', 'Based on')],
              ...topics(selected.kind === 'benchmark', t),
              ['source', t('Fonte', 'Source')],
            ].map(([field, name]) =>
              selected[field].length ? (
                <div key={field}>
                  <dt>{name}</dt>
                  <dd>{field === 'parents' ? selected.parents.join(', ') : selected[field]}</dd>
                </div>
              ) : null,
            )}
          </dl>
          <div className="qiBar">
            <button type="button" className="hmBtn bxPrimary" onClick={() => download(selected)}>
              <Download />
              {t('Esporta JSON', 'Export JSON')}
            </button>
            {!hasLater && (
              <button type="button" className="hmBtn" onClick={() => navigate(selected, selected.kind)}>
                <GitBranch />
                {t('Nuova revisione', 'New revision')}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="qiPair">
            <button
              type="button"
              className="hmBtn"
              disabled={unavailable}
              onClick={() => navigate(null, 'hypothesis')}
            >
              <FlaskConical />
              {t('Nuova ipotesi', 'New hypothesis')}
            </button>
            <button
              type="button"
              className="hmBtn"
              disabled={unavailable}
              onClick={() => navigate(null, 'benchmark')}
            >
              <ListChecks />
              {t('Nuovo benchmark', 'New benchmark')}
            </button>
          </div>
          <div className="qiBar">
            <strong>
              {t('Proposte locali', 'Local proposals')} · {items.length}
            </strong>
            <button
              type="button"
              className="hmBtn"
              disabled={unavailable}
              onClick={() => file.current.click()}
            >
              <Upload />
              {t('Importa JSON', 'Import JSON')}
            </button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={importFile} />
          </div>
          {items.length > 0 && (
            <input
              className="qiSearch"
              type="search"
              aria-label={t('Cerca proposte', 'Search proposals')}
              placeholder={t('ID, tipo o nome', 'ID, type or name')}
              value={query}
              onChange={(event) => search(event.target.value)}
            />
          )}
          {rows.map((item) => (
            <button type="button" className="qiItem" key={ref(item)} onClick={() => navigate(item)}>
              <span>
                <small>
                  {label(item.kind)} · {ref(item)}
                </small>
                <strong>{t(item.title.it, item.title.en)}</strong>
              </span>
              <ChevronRight />
            </button>
          ))}
          {!rows.length && !unavailable && (
            <p className="qiHint">
              {items.length
                ? t('Nessuna corrispondenza.', 'No matches.')
                : t(
                    'Crea una proposta o importa una revisione esportata da Home.',
                    'Create a proposal or import a revision exported from Home.',
                  )}
            </p>
          )}
        </>
      )}
      {error && <p role="alert">{message(error, t)}</p>}
    </section>
  )
}
