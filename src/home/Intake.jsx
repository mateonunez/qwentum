import { sources } from '../science/sources.js'
import { researchPath } from '../science/research.js'
import { labLink, labFromEditor, metrics, projection, validLab } from '../lab/contract.js'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Download,
  FlaskConical,
  GitBranch,
  ListChecks,
  Upload,
} from 'lucide-react'
import {
  addProposal,
  catalogueHref,
  citationHref,
  draftKey,
  editorValues,
  hiddenFromScreening,
  maxBytes,
  parseProposal,
  proposal,
  proposalLimits,
  readDrafts,
  readProposals,
  ref,
  setScreeningHidden,
} from './intake.js'
import './intake.css'

function load() {
  try {
    const library = readProposals()
    const hidden = new Set(library.items.map(ref).filter((id) => hiddenFromScreening(id)))
    return { ...library, hidden }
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
    lab: t('Verifica le tre stime del Lab e la metrica.', 'Check the three Lab estimates and the metric.'),
    duplicate: t('Questa revisione è già presente.', 'That revision already exists.'),
    conflict: t('Questo ID ha già un altro tipo.', 'This ID already belongs to another type.'),
    title: t('Inserisci entrambi i nomi.', 'Enter both names.'),
    parents: t(
      'Controlla gli ID. Usa fino a 8 riferimenti distinti.',
      'Check the IDs. Use up to 8 distinct references.',
    ),
    reference: t('Usa Original o un ID come H16.3.', 'Use Original or an ID like H16.3.'),
    source: t('Indica un riferimento valido per la fonte.', 'Provide a valid source reference.'),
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

function example(benchmark, t) {
  if (benchmark)
    return {
      en: 'Example · Addition with carrying',
      it: 'Esempio · Addizioni con riporto',
      mechanism: t(
        'Genera 20 addizioni con riporto e altre 10 per una conferma indipendente.',
        'Generate 20 additions with carrying and another 10 for independent confirmation.',
      ),
      control: t(
        'Stesso ordine, istruzioni e limite di token per ogni versione.',
        'Keep order, instructions and token cap identical across versions.',
      ),
      criterion: t(
        'Conta le somme esatte su 20. Separa risposte errate, non valide e incomplete.',
        'Count exact sums out of 20. Separate wrong, invalid and unfinished answers.',
      ),
      falsifier: t(
        'Scarta il confronto se una domanda compare anche tra gli esempi di calibrazione.',
        'Reject the comparison if any task also appears in calibration.',
      ),
      source: t(
        'Esempio illustrativo · generatore locale di addizioni, versione 1',
        'Illustrative example · local addition generator, version 1',
      ),
    }
  return {
    en: 'Example · Repetition check',
    it: 'Esempio · Controllo ripetizioni',
    mechanism: t(
      'Dopo due frasi identiche chiedi al modello di verificare la risposta una sola volta.',
      'After two identical sentences, ask the model to check its answer once.',
    ),
    control: t(
      'Fai la stessa verifica a un numero fisso di token, a parità di budget.',
      'Run the same check at a fixed token count with the same budget.',
    ),
    criterion: t(
      'Ridurre i token totali di almeno il 10% rispetto a Original, mantenendo tutte le risposte corrette.',
      'Use at least 10% fewer total tokens than Original while retaining all correct answers.',
    ),
    falsifier: t(
      'Una risposta corretta persa o lo stesso risparmio con il controllo a tempo fisso.',
      'One lost correct answer or equal savings from the fixed-time control.',
    ),
  }
}

function Citation({ value }) {
  const href = citationHref(value)
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {value}
      <ArrowUpRight />
    </a>
  ) : (
    value
  )
}

function Related({ id, t, items, navigate }) {
  const previous = items.find((row) => ref(row) === id)
  const href = catalogueHref(id, t('it', 'en'))
  if (previous)
    return (
      <button type="button" className="hmBtn" onClick={() => navigate(previous)}>
        {id}
      </button>
    )
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {id}
      <ArrowUpRight />
    </a>
  ) : (
    <code>{id}</code>
  )
}

function drafts() {
  try {
    return readDrafts()
  } catch {
    return []
  }
}

function LabFields({ data, bind, t }) {
  const lab = labFromEditor(data)
  const numeric = data.metric && data.metric !== 'protocol'
  return (
    <fieldset>
      <legend><span>04</span> {t('Riproduci nel Lab', 'Reproduce in Lab')}</legend>
      <label>
        {t('Cosa vuoi visualizzare?', 'What should the Lab show?')}
        <select {...bind('metric')} required>
          <option value="">{t('Scegli una vista', 'Choose a view')}</option>
          <option value="protocol">{t('Schema del test · senza stime', 'Test diagram · no estimates')}</option>
          {Object.entries(metrics).map(([id, name]) =>
            <option key={id} value={id}>{t('Scenario', 'Scenario')} · {t(...name)}</option>)}
        </select>
      </label>
      {numeric ? <>
        <small>{t('Stime medie per domanda. Il grafico varia la quota di domande a cui applichi la modifica.',
          'Estimates per question. Vary the share of questions that receive the change.')}</small>
        <div className="qiPair">
          {[
            ['baseline', data.reference || t('Riferimento', 'Baseline')],
            ['prediction', t('Con la modifica', 'With the change')],
            ['threshold', (data.metric === 'accuracy' ? '≥ ' : '≤ ') + t('Soglia di successo', 'Success threshold')],
          ].map(([field, name]) => (
            <label key={field}>{name}
              <input {...bind(field)} type="number" step="0.000001" min="0"
                max={data.metric === 'accuracy' ? 100 : 1e9} required />
            </label>
          ))}
        </div>
        {validLab(lab) && <small role="status">{t('Al 50% di copertura', 'At 50% coverage')} ·{' '}
          {projection(lab, 50).value.toLocaleString(t('it-IT', 'en-US'), { maximumFractionDigits: 6 })}
          {' · '}{t('Simulazione', 'Simulation')}</small>}
      </> : data.metric && <small>{t('Il Lab collega idea, controllo, previsione e criterio di confutazione.',
        'The Lab links the mechanism, control, prediction and falsifier.')}</small>}
    </fieldset>
  )
}

function Editor({ kind, base, seed, onSave, t, error }) {
  const benchmark = kind === 'benchmark'
  const fromAgent = seed?.id?.startsWith('P-agent-')
  const key = draftKey(kind, base, seed)
  const paper = seed && sources.find((item) => seed.id === 'paper-' + item.id)
  const [restored] = useState(() => drafts().find((d) => d.key === key))
  const [data, setData] = useState(() => restored?.values ?? {
    ...editorValues(base, seed), ...(!benchmark && !base?.lab && !fromAgent && { metric: '' }),
  })
  const [status, setStatus] = useState(restored ? 'restored' : '')
  const sample = example(benchmark, t)
  function change(values) {
    const next = { ...data, ...values }
    setData(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
      setStatus('draft')
    } catch {
      setStatus('failed')
    }
  }
  function bind(name) {
    return { name, value: data[name], onChange: (e) => change({ [name]: e.target.value }) }
  }
  const descriptions = topics(benchmark, t)
  const textBox = ([field, label]) => (
    <label key={field}>
      {label}
      <textarea
        {...bind(field)}
        rows={field === 'mechanism' ? 3 : 2}
        required
        maxLength={1000}
        placeholder={sample[field]}
      />
    </label>
  )
  const [idea, ...test] = descriptions
  const blank = !base && !seed && !Object.keys(sample).some((name) => data[name])
  return (
    <form
      className="qiForm"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(() => proposal(kind, data, base), key)
      }}
    >
      {base && (
        <small>
          {t('Deriva da', 'Based on')} {ref(base)} · {t('Nuova revisione', 'New revision')}{' '}
          {base.revision + 1}
        </small>
      )}
      {paper ? (
        <small>
          {t('Fonte della proposta', 'Proposal source')} ·{' '}
          <a target="_blank" rel="noreferrer" href={researchPath(t('it', 'en'), paper.id)} lang="en">
            {paper.title} <ArrowUpRight />
          </a>
          <br />
          {paper.limit[t('it', 'en')]}
        </small>
      ) : (
        seed && (
          <small>
            {fromAgent ? t('Proposta di ricerca', 'Research proposal') : t('Spunto dal catalogo', 'Catalogue inspiration')} ·{' '}
            <Related id={seed.parent || seed.id} t={t} items={[]} /> ·{' '}
            {t('Verifica i campi prima di salvare.', 'Review the fields before saving.')}
            {fromAgent && seed.cost && <><br /><b>{t('Costo', 'Cost')}</b> · {seed.cost}</>}
            {fromAgent && seed.next && <><br /><b>{t('Prossimo passo', 'Next step')}</b> · {seed.next}</>}
          </small>
        )
      )}
      <div className="qiDraftStatus">
        <small role="status">
          {status === 'failed'
            ? t(
                'Bozza non salvata. Mantieni aperto il modulo.',
                'Draft storage unavailable. Keep this form open.',
              )
            : status === 'restored'
              ? t('Bozza recuperata da questa scheda.', 'Draft restored from this tab.')
              : status === 'draft'
                ? t('Bozza conservata in questa scheda.', 'Draft kept in this tab.')
                : t('Evita prompt o dati privati.', 'Keep private prompts and data out.')}
        </small>
        {blank && (
          <button className="hmBtn" type="button" onClick={() => change(benchmark ? sample : {
            ...sample, metric: 'emitted', baseline: '1000', prediction: '850', threshold: '900',
          })}>
            {t('Compila con un esempio', 'Fill with an example')}
          </button>
        )}
      </div>
      <fieldset>
        <legend>
          <span>01</span>{' '}
          {benchmark
            ? t('Che cosa misuri?', 'What will you measure?')
            : t('Qual è l’idea?', 'What’s the idea?')}
        </legend>
        <div className="qiPair">
          <label>
            {t('Nome inglese', 'English name')}
            <input {...bind('en')} lang="en" required maxLength={proposalLimits.title} />
          </label>
          <label>
            {t('Nome italiano', 'Italian name')}
            <input {...bind('it')} lang="it" required maxLength={proposalLimits.title} />
          </label>
        </div>
        {textBox(idea)}
      </fieldset>
      <fieldset>
        <legend>
          <span>02</span> {t('Come valuti il risultato?', 'How will you judge the result?')}
        </legend>
        <label>
          {t('Modello di riferimento', 'Baseline')}
          <input {...bind('reference')} required maxLength={proposalLimits.reference} placeholder="Original, H16.3" />
        </label>
        {test.map(textBox)}
      </fieldset>
      <fieldset>
        <legend>
          <span>03</span> {t('Fonti e precedenti', 'Sources and prior work')}
        </legend>
        <label>
          {benchmark
            ? t('Fonte dei dati', 'Data source')
            : t('Riferimento scientifico', 'Research reference')}
          {!benchmark && t(' · facoltativa', ' · optional')}
          <textarea
            {...bind('source')}
            rows={2}
            placeholder={t(
              'Articolo, DOI, versione del dataset o link HTTPS',
              'Paper, DOI, dataset version or HTTPS link',
            )}
            required={benchmark}
            maxLength={500}
          />
        </label>
        {citationHref(data.source) && (
          <small>
            {t('Apri la fonte', 'Open source')} · <Citation value={data.source} />
          </small>
        )}
        <label>
          {t('ID collegati · facoltativi', 'Related IDs · optional')}
          <input {...bind('parents')} maxLength={350} placeholder="P101, R104, H16.3" />
          <small>
            {t('Proposte P, studi R, ipotesi H. Massimo ', 'Proposals P, studies R, hypotheses H. Up to ')}
            {base ? 7 : 8}.
          </small>
        </label>
      </fieldset>
      {!benchmark && <LabFields data={data} bind={bind} t={t} />}
      {error && <p role="alert">{message(error, t)}</p>}
      <button className="hmBtn bxPrimary" type="submit">
        {t('Salva proposta locale', 'Save local proposal')}
      </button>
    </form>
  )
}

function Details({ selected, items, navigate, t, hidden, toggleVisibility }) {
  const hasLater = items.some((item) => item.id === selected.id && item.revision > selected.revision)
  return (
    <>
      <div className="qiIdentity">
        <code>{ref(selected)}</code>
        <h3>{t(selected.title.it, selected.title.en)}</h3>
        <small>{t(selected.title.en, selected.title.it)}</small>
      </div>
      <div className="qiBar">
        <a className="hmBtn" href={'#home/decisions/' + ref(selected) + t('/it','/en')}>
          <ListChecks /> {t('Decisioni', 'Decisions')}
        </a>
        {selected.kind === 'hypothesis' && (
          <a className="hmBtn" href={labLink(ref(selected), t('it', 'en'))}>
            <FlaskConical /> {t('Apri nel Lab', 'Open in Lab')}
          </a>
        )}
        <button type="button" className={selected.kind === 'hypothesis' ? 'hmBtn' : 'hmBtn bxPrimary'} onClick={() => download(selected)}>
          <Download />
          {t('Esporta JSON', 'Export JSON')}
        </button>
        {selected.kind === 'hypothesis' && !hidden && (
          <a className="hmBtn bxPrimary" href={'#home/gpqa/test-' + ref(selected) + t('/it','/en')}>
            {t('Prepara test GPQA','Prepare GPQA test')} <ArrowUpRight />
          </a>
        )}
        {selected.kind === 'hypothesis' && (
          <button type="button" className="hmBtn" onClick={() => toggleVisibility(!hidden)}>
            {hidden ? t('Mostra in GPQA', 'Show in GPQA') : t('Nascondi da GPQA', 'Hide from GPQA')}
          </button>
        )}
        {!hasLater && selected.kind==='hypothesis' && <a className="hmBtn" href={'#home/gpqa/create-'+ref(selected)+t('/it','/en')}>
          {selected.formula?t('Nuova revisione','New revision'):t('Definisci formula GPQA','Define GPQA formula')} <ArrowUpRight/>
        </a>}
        {!hasLater && !selected.formula && (
          <button type="button" className="hmBtn" onClick={() => navigate(selected, selected.kind)}>
            <GitBranch />
            {t('Nuova revisione', 'New revision')}
          </button>
        )}
      </div>
      <dl>
        {topics(selected.kind === 'benchmark', t).map(([field, name]) => (
          <div key={field}>
            <dt>{name}</dt>
            <dd>{selected[field]}</dd>
          </div>
        ))}
        <div>
          <dt>{t('Riferimento', 'Baseline')}</dt>
          <dd>
            <Related id={selected.reference} t={t} items={items} navigate={navigate} />
          </dd>
        </div>
        {!!selected.parents.length && (
          <div>
            <dt>{t('Deriva da', 'Based on')}</dt>
            <dd className="qiLineage">
              {selected.parents.map((id) => (
                <Related key={id} id={id} t={t} items={items} navigate={navigate} />
              ))}
            </dd>
          </div>
        )}
        {selected.source && (
          <div>
            <dt>
              {selected.kind === 'benchmark'
                ? t('Fonte dei dati', 'Data source')
                : t('Riferimento scientifico', 'Research reference')}
            </dt>
            <dd>
              <Citation value={selected.source} />
            </dd>
          </div>
        )}
      </dl>
    </>
  )
}

export default function Intake({ lang, seed, revision }) {
  const { t } = lang
  const [library, setLibrary] = useState(load)
  const [selected, select] = useState(() => library.items.find((item) => ref(item) === revision) ?? null)
  const [origin, derive] = useState(seed)
  const [kind, edit] = useState(seed ? 'hypothesis' : null)
  const [error, setError] = useState('')
  const [query, search] = useState('')
  const [copies, updateCopies] = useState(drafts)
  const file = useRef(null)
  const top = useRef(null)
  useEffect(() => {
    const refresh = () => setLibrary(load())
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  useEffect(() => {
    top.current?.closest('.bxBody')?.scrollTo({ top: 0 })
    if (kind) top.current?.querySelector('[name=en]')?.focus({ preventScroll: true })
  }, [selected, kind])

  function navigate(item, mode = null, source = null) {
    setError('')
    select(item)
    edit(mode)
    derive(source)
    updateCopies(drafts())
  }
  function discard(key) {
    try {
      sessionStorage.removeItem(key)
      updateCopies(drafts())
    } catch {
      setError('storage')
    }
  }
  function toggleVisibility(hidden) {
    try {
      setScreeningHidden(selected, hidden)
      setLibrary(load())
      setError('')
    } catch {
      setError('storage')
    }
  }
  function save(factory, key) {
    try {
      const item = factory()
      addProposal(item)
      if (key) discard(key)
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
      [
        ref(item),
        item.title.en,
        item.title.it,
        label(item.kind),
        item.source,
        item.reference,
        ...item.parents,
        item.mechanism,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.id.localeCompare(b.id) || b.revision - a.revision)
  return (
    <section className="qi" ref={top} aria-label={t('Proposte', 'Proposals')}>
      {(selected || kind) && (
        <div className="qiBar">
          <button type="button" className="hmBtn" onClick={() => navigate(kind ? selected : null)}>
            <ArrowLeft />
            {kind && selected ? t('Revisione', 'Revision') : t('Proposte', 'Proposals')}
          </button>
          <strong>{label(kind || selected.kind)}</strong>
        </div>
      )}
      <p className="qiIntro">
        <strong>{t('Solo in questo browser.', 'Local to this browser.')}</strong>{' '}
        {(kind || selected?.kind) === 'hypothesis'
          ? t(
              'Dopo il salvataggio puoi definire una formula originale o scegliere una variante per GPQA.',
              'After saving, define an original formula or choose a variant for GPQA.',
            )
          : t(
              'Salva l’idea per la revisione. Il piano e le esecuzioni restano invariati.',
              'Save the idea for review. The plan and runs stay unchanged.',
            )}
      </p>
      {unavailable && <p role="alert">{message('storage', t)}</p>}
      {!!invalid && (
        <p role="alert">
          {t('Revisioni locali non leggibili', 'Unreadable local revisions')} · {invalid}
        </p>
      )}
      {kind ? (
        <Editor kind={kind} base={selected} seed={origin} onSave={save} t={t} error={error} />
      ) : selected ? (
        <>
          {error && <p role="alert">{message(error, t)}</p>}
          <Details selected={selected} items={items} navigate={navigate} t={t}
            hidden={library.hidden?.has(ref(selected))} toggleVisibility={toggleVisibility} />
        </>
      ) : (
        <>
          <a className="hmBtn bxPrimary" href={'#home/gpqa/create'+t('/it','/en')}>
            <FlaskConical /> {t('Definisci una formula GPQA','Design a GPQA formula')} <ArrowUpRight />
          </a>
          <div className="qiPair">
            <button
              type="button"
              className="hmBtn"
              disabled={unavailable}
              onClick={() => navigate(null, 'hypothesis')}
            >
              <FlaskConical />
              <span>
                {t('Nuova ipotesi', 'New hypothesis')}
                <small>{t('Una modifica e la sua previsione', 'A change and its prediction')}</small>
              </span>
            </button>
            <button
              type="button"
              className="hmBtn"
              disabled={unavailable}
              onClick={() => navigate(null, 'benchmark')}
            >
              <ListChecks />
              <span>
                {t('Nuovo benchmark', 'New benchmark')}
                <small>{t('Prove, dati e valutazione', 'Tasks, data and scoring')}</small>
              </span>
            </button>
          </div>
          {copies.length > 0 && <strong>{t('Bozze in questa scheda', 'Drafts in this tab')}</strong>}
          {copies.map((copy) => {
            const previous = items.find((item) => ref(item) === copy.origin)
            const fromRevision = copy.origin.startsWith('P-local-')
            const fromSeed = copy.origin !== 'new' && !fromRevision
            return (
              <div key={copy.key} className="qiDraft">
                <button
                  type="button"
                  className="qiItem"
                  disabled={!previous && fromRevision}
                  onClick={() => navigate(previous ?? null, copy.kind, fromSeed ? { id: copy.origin } : null)}
                >
                  <span>
                    <small>
                      {label(copy.kind)}
                      {copy.origin !== 'new' ? ' · ' + copy.origin : ''}
                    </small>
                    <strong>
                      {t(copy.values.it, copy.values.en) ||
                        copy.values.en ||
                        copy.values.it ||
                        t('Riprendi bozza', 'Resume draft')}
                    </strong>
                  </span>
                  <ChevronRight />
                </button>
                <button
                  type="button"
                  className="hmBtn"
                  onClick={() => {
                    if (window.confirm(t('Eliminare questa bozza?', 'Discard this draft?'))) discard(copy.key)
                  }}
                >
                  {t('Elimina', 'Discard')}
                </button>
              </div>
            )
          })}
          <div className="qiBar">
            <strong>
              {t('Revisioni locali', 'Local revisions')} · {items.length}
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
          {error && <p role="alert">{message(error, t)}</p>}
          {items.length > 0 && (
            <input
              className="qiSearch"
              type="search"
              aria-label={t('Cerca proposte', 'Search proposals')}
              placeholder={t('ID, nome, idea o fonte', 'ID, name, idea or source')}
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
                    'Scegli un tipo di proposta e prova l’esempio, oppure importa una revisione JSON.',
                    'Choose a proposal type to try an example, or import a JSON revision.',
                  )}
            </p>
          )}
        </>
      )}
    </section>
  )
}
