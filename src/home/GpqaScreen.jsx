import { useState, useMemo, useRef, useEffect } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Plus,
  Search,
  ArrowLeft,
  Bookmark,
  Activity,
  BarChart3,
  ShieldCheck,
} from 'lucide-react'
import { labLink } from '../lab/contract.js'
import CatalogData from '../science/CatalogData.jsx'
import { arm } from './benchWorkspace.js'
import { eligibility, gpqaOnly } from './variants.js'
import {
  archiveUrl,
  compare,
  cohortKey,
  filterRows,
  limit,
  minFixes,
  localCandidates,
  panels,
  readSelection,
  screenRows,
  size,
  checkFresh,
} from './gpqa.js'
import Campaign from './CampaignReview'
import GpqaSelection from './GpqaSelection'
import './pipeline.css'
import './gpqa.css'
import GpqaCreate from './GpqaCreate.jsx'
import { formulaText } from './weightFormula.js'
import GpqaLocal from './GpqaLocal.jsx'
import GpqaRuns from './GpqaRuns.jsx'
import { nativeKind } from './gpqaRun.js'
import { route } from './GpqaLaunch.jsx'

const paper = 'https://arxiv.org/html/2611.36676v1'
const signed = (n, fmt, unit = '') => (n == null ? '—' : (n > 0 ? '+' : '') + fmt(n, unit ? 1 : 0) + unit)
const title = (r, t) =>
  r.kind === 'local'
    ? t('Proposta locale', 'Local proposal')
    : r.kind === 'proposal'
      ? t('Proposta', 'Proposal')
      : eligibility(r.id, t)
const name = (id, t) => arm(id, t)

function Score({ report }) {
  if (!report) return <span className="gsMissing">—</span>
  return (
    <span className="gsScore">
      <span>
        <b>{report.correct}</b>/{report.n}
      </span>
      <span className="gsBar" aria-hidden="true">
        <i style={{ width: (100 * report.correct) / report.n + '%' }} />
      </span>
    </span>
  )
}

function Detail({ row, baseline, lang, included, chosen, toggle, back, review }) {
  const { t, fmt } = lang
  const language = t('it', 'en')
  const { id, short, long, template } = row
  const same = baseline === id
  const panel = long ?? short
  const firstChange = panel && [...panel.moves.fixes, ...panel.moves.lost, ...panel.moves.recovered][0]
  const lab = labLink(
    id,
    language,
    firstChange ? [long ? 'long' : 'short', baseline, 'reasoning', firstChange] : [],
  )
  const link = (route) => '#' + route + '/' + language
  const metric = (label, render, tone = '') => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {[short, long].map((s, i) => (
        <td className={s ? tone : ''} key={i}>
          {s ? render(s) : '—'}
        </td>
      ))}
    </tr>
  )
  const action = chosen
    ? t('Rimuovi dalla selezione', 'Remove from selection')
    : t('Seleziona per GPQA', 'Select for GPQA')
  const events = {
    C: t('Corretta', 'Correct'),
    W: t('Errata', 'Wrong'),
    U: t('Incompleta', 'Unfinished'),
    I: t('Formato', 'Invalid'),
  }
  return (
    <section className="hmPanel gsDetail">
      <button className="gsBack" onClick={back}>
        <ArrowLeft />
        {t('Torna alla lista', 'Back to list')}
      </button>
      <div className="gsId">
        <span>{name(id, t)}</span>
        <small>{title(row, t)}</small>
        <a href={lab}>
          Lab <ArrowUpRight />
        </a>
        {row.kind !== 'local' && (
          <a href={link('hypotheses/' + id)}>
            {t('Scheda', 'Details')} <ArrowUpRight />
          </a>
        )}
      </div>
      <h2>{row.title[language]}</h2>
      <div className="gsActions">
        {nativeKind(id) !== 'unsupported' && (
          <a className="hmBtn bxPrimary" href={route(t, 'test-' + id)}>
            {t('Prova su GPQA', 'Test on GPQA')} <ArrowUpRight />
          </a>
        )}
        {id !== 'Original' && (
          <button className="hmBtn" aria-pressed={chosen} onClick={toggle}>
            {chosen ? <Check /> : <Plus />}
            {action}
          </button>
        )}
        {row.registered && (
          <a className="hmBtn" href={link(included ? 'home/plans' : 'home/compare/' + id)}>
            {included ? t('Nel piano di trasferimento', 'In transfer plan') : t('Aggiungi al trasferimento', 'Add to transfer')}
            <ArrowUpRight />
          </a>
        )}
        {row.kind === 'local' ? (
          <a
            className="gsRefine"
            href={link((row.origin === 'screen' ? 'home/screen/' : 'home/propose/') + id)}
          >
            {t('Vedi proposta', 'View proposal')} <ArrowUpRight />
          </a>
        ) : (
          <a className="gsRefine" href={link('home/propose/' + id)}>
            {t('Raffina', 'Refine')} <ArrowUpRight />
          </a>
        )}
        {chosen && (
          <button className="gsRefine" onClick={review}>
            {t('Vedi selezione', 'Review selection')} →
          </button>
        )}
      </div>
      <p className="gsCopy">{row.summary[language]}</p>
      {template?.formula && <code className="glFormula">{formulaText(template.formula)}</code>}
      {template && (
        <dl className="gsProposal">
          {[
            [t('Previsione', 'Prediction'), template.criterion],
            [t('Controllo', 'Control'), template.control],
            [t('Falsificazione', 'Falsifier'), template.falsifier],
            [t('Origine', 'Lineage'), template.parents.join(' · ')],
            [t('Fonte', 'Source'), template.source],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      )}
      {!row.measured && (
        <p className="gsNotice">
          {t(
            'Da implementare o verificare prima della misura. Nessun risultato GPQA disponibile.',
            'Implementation or verification required before measurement. No GPQA results available.',
          )}
        </p>
      )}
      {row.measured && (
        <>
          <table className="gsMetrics">
            <thead>
              <tr>
                <th scope="col">{same ? t('Riferimento', 'Baseline') : 'vs ' + name(baseline, t)}</th>
                {['short', 'long'].map((l, i) => (
                  <th scope="col" key={l}>
                    {i ? t('Esteso', 'Long') : t('Breve', 'Short')}
                    <small>{fmt(panels[l].budget)} tok</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metric(t('Corrette', 'Correct'), (r) => (
                <strong>
                  {r.correct}/{r.n}{' '}
                  {!same && (
                    <span className={r.delta < 0 ? 'gsLoss' : r.delta ? 'gsGain' : ''}>
                      ({signed(r.delta, fmt)})
                    </span>
                  )}
                </strong>
              ))}
              {!same && (
                <>
                  {metric(t('Errori corretti', 'Wrong → correct'), (r) =>
                    r.priorWrong ? r.moves.fixes.length + '/' + r.priorWrong : '—',
                  )}
                  {metric(t('Recuperi¹', 'Recoveries¹'), (r) =>
                    r.priorIncomplete ? r.moves.recovered.length + '/' + r.priorIncomplete : '—',
                  )}
                  {metric(t('Corrette perse', 'Lost correct'), (r) => (
                    <span className={r.moves.lost.length ? 'gsLoss' : ''}>{r.moves.lost.length}</span>
                  ))}
                  {metric(t('Nuove errate', 'New wrong'), (r) => (
                    <span className={r.moves.newWrong.length ? 'gsLoss' : ''}>{r.moves.newWrong.length}</span>
                  ))}
                </>
              )}
              {metric(t('Token generati', 'Generated tokens'), (r) => (
                <>
                  {fmt(r.emitted)}
                  {!same && <small>{signed(r.tokens, fmt, '%')}</small>}
                </>
              ))}
              {metric(t('Tempo attivo', 'Active time'), (r) => (
                <>
                  {fmt(r.activeMs / 1000, 1)} s{!same && <small>{signed(r.time, fmt, '%')}</small>}
                </>
              ))}
            </tbody>
          </table>
          {!same && (
            <p className="gsFoot">
              {t(
                '¹ Recuperi su risposte prima incomplete o con formato non valido.',
                '¹ Recoveries out of previously unfinished or invalid answers.',
              )}
            </p>
          )}
          <details className="gsExtra">
            <summary>
              {t('Altre misure', 'More metrics')}
              <ChevronDown />
            </summary>
            <table className="gsMetrics">
              <tbody>
                {metric(t('Errate', 'Wrong'), (r) => r.wrong)}
                {metric(t('Formato', 'Invalid'), (r) => r.invalid)}
                {metric(t('Incomplete', 'Unfinished'), (r) => r.unfinished)}
                {!same &&
                  metric(t('Nuovi errori di formato', 'New invalid'), (r) => r.moves.newInvalid.length)}
                {!same &&
                  metric(t('Nuove incomplete', 'New unfinished'), (r) => r.moves.newUnfinished.length)}
                {metric(t('Token di ragionamento', 'Reasoning tokens'), (r) => fmt(r.reasoning))}
                {!same && metric(t('Divario colmato', 'Gap closed'), (r) => signed(r.headroom, fmt, '%'))}
              </tbody>
            </table>
            <p className="gsFoot">
              {t(
                'Il divario colmato divide il saldo di corrette per le domande irrisolte del riferimento. È negativo se peggiora. Con un riferimento perfetto resta indefinito.',
                'Gap closed divides the net gain by the questions the baseline missed. Regressions are negative. A perfect baseline leaves it undefined.',
              )}
            </p>
          </details>
          <div className="gsAnswers">
            {[short, long].map((r, i) => (
              <div key={i}>
                <b>{i ? t('Esteso', 'Long') : t('Breve', 'Short')}</b>
                {r ? (
                  <div>
                    {r.ids.map((q, j) => {
                      const event = r.moves.fixes.includes(q)
                        ? t('Errore corretto', 'Mistake fixed')
                        : r.moves.recovered.includes(q)
                          ? t('Recupero', 'Recovery')
                          : r.moves.lost.includes(q)
                            ? t('Corretta persa', 'Lost correct')
                            : null
                      const label = [q, events[r.outcomes[j]], event].filter(Boolean).join(' · ')
                      return (
                        <a
                          key={q}
                          className={'gsMark gs' + r.outcomes[j] + (event ? ' gsChange' : '')}
                          href={archiveUrl(id, r, q, language)}
                          aria-label={label}
                          title={label}
                        >
                          {q.slice(1)}
                          <small>{{ C: '✓', W: '×', I: '!', U: '…' }[r.outcomes[j]]}</small>
                        </a>
                      )
                    })}
                  </div>
                ) : (
                  <small>{t('Nessuna misura', 'No measurements')}</small>
                )}
              </div>
            ))}
            <p className="gsFoot">
              {t(
                'Il bordo evidenzia guadagni e perdite. Apri un numero per i dettagli in archivio.',
                'Outlines show gains and losses. Open a number for details in the archive.',
              )}
            </p>
          </div>
        </>
      )}
      {id === 'H33.1' && <p className="gsNotice">{gpqaOnly(t)}</p>}
    </section>
  )
}

function Workspace({ lang, records, seed, plan }) {
  const { t } = lang,
    language = t('it', 'en')
  const [local] = useState(() => localCandidates(undefined, seed?.startsWith('create-') ? seed.slice(7) : null))
  const [saved] = useState(() => readSelection())
  const [baseline, setBase] = useState(saved?.baseline ?? 'Original')
  const [goal, choose] = useState(saved?.goal ?? 'quality')
  const long = compare(baseline, 'long')
  const rows = useMemo(() => screenRows(records, local.items, baseline), [records, local, baseline])
  const [chosen, setChosen] = useState(() => saved?.ids ?? [])
  const [storageError, warn] = useState(!saved)
  const [filter, setFilter] = useState(() =>
    seed && rows.find((r) => r.id === seed && !r.measured) ? 'ideas' : 'measured',
  )
  const [term, search] = useState('')
  const composing = seed === 'create' || seed?.startsWith('create-')
  const page = composing || seed === 'new' || seed === 'test' || seed?.startsWith('test-')
    ? 'selection'
    : seed === 'runs' || /^runs-[a-f0-9]{64}$/.test(seed)
      ? 'runs'
      : seed === 'validate'
        ? 'validation'
        : 'results'
  function show(next) {
    if (next === page && !composing) return
    location.hash = route(t, { results: '', selection: 'test', validation: 'validate', runs: 'runs' }[next])
  }
  const [focused, focus] = useState(seed ?? 'H37')
  const list = useRef(null),
    detail = useRef(null)
  const filtered = filterRows(rows, filter, term, chosen)
  const active = filtered.find((r) => r.id === focused) ?? filtered[0]
  const selected = chosen.map((id) => rows.find((r) => r.id === id)).filter(Boolean)
  function save(ids, base = baseline, target = goal) {
    setChosen(ids)
    setBase(base)
    choose(target)
    try {
      localStorage.setItem(cohortKey, JSON.stringify({ ids, baseline: base, goal: target }))
      warn(false)
    } catch {
      warn(true)
    }
  }
  function toggle(id) {
    if (chosen.includes(id)) save(chosen.filter((k) => k !== id))
    else if (chosen.length < limit) save([...chosen, id])
  }
  function select(id) {
    focus(id)
    if (getComputedStyle(detail.current.querySelector('.gsBack')).display !== 'none') {
      detail.current.focus({ preventScroll: true })
      detail.current.scrollIntoView({ block: 'start' })
    }
  }
  useEffect(() => {
    // Keep bookmarked and restored rows visible without moving the whole page.
    const node = list.current?.querySelector('.current')
    if (!node || page !== 'results') return
    const box = node.parentElement
    const offset = node.getBoundingClientRect().top - box.getBoundingClientRect().top
    const head = box.firstElementChild.offsetHeight
    if (offset < head || offset + node.offsetHeight > box.clientHeight) box.scrollTop += offset - head
  }, [page, active?.id, filter, term])
  const missing = seed && !rows.some((r) => r.id === seed)
  const buttons = [
    ['results', t('Confronta', 'Compare'), BarChart3],
    ['selection', t('Prepara', 'Prepare') + (chosen.length ? ' · ' + chosen.length : ''), Bookmark],
    ['runs', 'Live', Activity],
    ['validation', t('Conferma', 'Validate'), ShieldCheck],
  ]
  const categories = [
    ['measured', t('Misurate', 'Measured')],
    ['both', t('Entrambi i gruppi', 'Both panels')],
    ['missing', t('Solo Breve', 'Short only')],
    ['fixes', t('Con correzioni', 'Any fixes')],
    ['recoveries', t('Con recuperi', 'Any recoveries')],
    ['preserved', t('Guadagni senza perdite', 'Gains without losses')],
    ['registry', t('Nel registro', 'Registered')],
    ['ideas', t('Da misurare', 'Unmeasured')],
    ['picked', t('Selezionate', 'Selected')],
  ]
  return (
    <>
      <div className="gsHead">
        <div>
          <h1>{t('Screening GPQA', 'GPQA screening')}</h1>
          <p>
            {page === 'selection'
              ? t('Qwen4 Compact · High · esecuzione locale', 'Qwen4 Compact · High · local execution')
              : page === 'runs'
                ? t('Risultati e ragionamento su questo Mac', 'Results and reasoning on this Mac')
                : page === 'validation'
                  ? t('Verifica indipendente su nuove domande', 'Independent validation on new questions')
                  : t('Esplora i risultati di Ultima o avvia una nuova prova locale.', 'Explore Ultima results or prepare a local run.')}
          </p>
        </div>
        <div className="gsActions">
          <a className="hmBtn" href={'#home/propose/' + language}>
            {t('Nuova proposta', 'New proposal')}
          </a>
          {(page === 'results'||composing) && (
            <a className="hmBtn" href={route(t, 'new')}>
              {t('Nuova variante', 'New variant')}
            </a>
          )}
          {!composing && <a className="hmBtn bxPrimary" href={route(t,'create')}>
            <Plus /> {t('Nuova ipotesi','New hypothesis')}
          </a>}
        </div>
      </div>
      <div className="gsSteps">
        {buttons.map(([p, label, Icon]) => (
          <button key={p} aria-pressed={p === page} onClick={() => show(p)}>
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {storageError && (
        <p role="alert">
          {t(
            'Memoria del browser non disponibile. Le selezioni andranno perse cambiando pagina.',
            'Browser storage unavailable. Selections will be lost on navigation.',
          )}
        </p>
      )}
      {local.invalid > 0 && (
        <p role="alert">
          {t('Alcune proposte locali non sono leggibili.', 'Some local proposals could not be read.')}
        </p>
      )}
      {chosen.length >= limit && (
        <p role="status">
          {t(
            'Raggiunto il limite di 300. Rimuovi una voce prima di aggiungerne altre.',
            '300 selected. Remove a candidate before adding another.',
          )}
        </p>
      )}
      {page === 'results' && (
        <>
          {missing && (
            <p role="alert">
              {t(
                'Codice assente in questo browser. Mostro il catalogo.',
                'Unknown ID in this browser. Showing catalog.',
              )}
            </p>
          )}
          <div className="gsWorkspace">
            <div className="gsMaster" ref={list}>
              <div className="gsTools">
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label={t('Cerca in tutto il catalogo', 'Search all candidates')}
                    value={term}
                    onChange={(e) => search(e.target.value)}
                    placeholder={t('Cerca H, P o nome…', 'Find H, P or name…')}
                  />
                </label>
                <select
                  aria-label={t('Gruppo', 'Group')}
                  value={term.trim() ? 'all' : filter}
                  onChange={(e) => {
                    search('')
                    setFilter(e.target.value)
                  }}
                >
                  {term.trim() && <option value="all">{t('Tutte', 'All')}</option>}
                  {categories.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label} · {filterRows(rows, k, '', chosen).length}
                    </option>
                  ))}
                </select>
              </div>
              <div className="gsList" key={term + filter}>
                <div className="gsColumns gsListHead">
                  <span>
                    {t('Ipotesi', 'Hypothesis')} · {filtered.length}
                  </span>
                  <span>
                    {t('Breve', 'Short')}
                    <small>
                      {size('short')} {t('versioni', 'versions')}
                    </small>
                  </span>
                  <span>
                    {t('Esteso', 'Long')}
                    <small>
                      {size('long')} {t('versioni', 'versions')}
                    </small>
                  </span>
                </div>
                {filtered.map((r) => (
                  <div key={r.id} className={'gsItem' + (r.id === active.id ? ' current' : '')}>
                    {r.id === 'Original' ? (
                      <span />
                    ) : (
                      <input
                        type="checkbox"
                        checked={chosen.includes(r.id)}
                        onChange={() => toggle(r.id)}
                        aria-label={t('Seleziona ', 'Select ') + r.id}
                      />
                    )}
                    <button
                      className="gsColumns"
                      onClick={() => select(r.id)}
                      aria-pressed={r.id === active.id}
                    >
                      <span>
                        <b>{name(r.id, t)}</b>
                        <small>{r.title[language]}</small>
                      </span>
                      <Score report={r.short} />
                      <Score report={r.long} />
                    </button>
                  </div>
                ))}
                {!filtered.length && (
                  <div className="gsNoRows">
                    <p>
                      {!term && filter === 'fixes'
                        ? t(
                            'Nessuna errata corretta. Cambia riferimento o esamina i recuperi.',
                            'No mistakes fixed. Switch baseline or inspect recoveries.',
                          )
                        : t('Nessuna corrispondenza.', 'No matches.')}
                    </p>
                    <button
                      className="hmBtn"
                      onClick={() => {
                        search('')
                        setFilter('measured')
                      }}
                    >
                      {t('Mostra misurate', 'Show measured')}
                    </button>
                  </div>
                )}
              </div>
              {long && long.wrong < minFixes && active?.measured && (
                <p className="gsFoot gsCaution">
                  {name(baseline, t)} · {t('Esteso', 'Long')} · {t('Errate', 'Wrong')} {long.wrong} ·{' '}
                  {t('Incomplete', 'Unfinished')} {long.unfinished}.{' '}
                  {t('Il criterio qualità richiede almeno', 'The quality rule requires at least')} {minFixes}{' '}
                  {t('correzioni. Prova un altro riferimento.', 'fixes. Try another baseline.')}
                </p>
              )}
              <div className="gsSmallPrint">
                {t(
                  'Corrette sul totale · — dati mancanti. Ordine per copertura e corrette su Esteso, poi Breve.',
                  'Correct out of total · — missing. Sorted by coverage, then Long and Short correct.',
                )}
              </div>
            </div>
            <div ref={detail} className="gsInspector" tabIndex={-1}>
              <label className="gsBase">
                {t('Confronta con', 'Compare with')}
                <select value={baseline} onChange={(e) => save(chosen, e.target.value)}>
                  {['Original', 'H16.3'].map((id) => (
                    <option key={id} value={id}>
                      {name(id, t)}
                    </option>
                  ))}
                </select>
              </label>
              {active && (
                <>
                  <Detail
                    key={active.id}
                    row={active}
                    lang={lang}
                    baseline={baseline}
                    chosen={chosen.includes(active.id)}
                    included={plan.variants.includes(active.id)}
                    toggle={() => toggle(active.id)}
                    review={() => show('selection')}
                    back={() => {
                      list.current.querySelector('.current button')?.focus()
                      list.current.scrollIntoView()
                    }}
                  />
                </>
              )}
            </div>
          </div>
        </>
      )}
      {page === 'runs' && <GpqaRuns lang={lang} seed={seed} />}
      {composing && <GpqaCreate lang={lang} catalog={rows} origin={seed.slice(7)} setGoal={value=>save(chosen,baseline,value)}/>}
      {page === 'selection' && !composing && <>
        <GpqaLocal seed={seed} lang={lang} catalog={rows} chosen={chosen} goal={goal}
          setGoal={(value) => save(chosen, baseline, value)} baseline={baseline} />
        <details className="gsMethod">
        <summary>{t('Avanzate · selezione salvata e test esterni', 'Advanced · saved selection and external tests')}</summary>
        <GpqaSelection
          lang={lang}
          goal={goal}
          choose={(value) => save(chosen, baseline, value)}
          baseline={baseline}
          setBase={(value) => save(chosen, value)}
          rows={selected}
          ids={chosen}
          remove={toggle}
          back={() => show('results')}
          next={() => show('validation')}
        />
        </details>
      </>}
      <div hidden={page !== 'validation'}>
        <Campaign t={t} guard={checkFresh} />
      </div>
      <details className="gsMethod">
        <summary>
          {t('Come decidiamo · OpenWSP e criteri locali', 'How we decide · OpenWSP and local criteria')}
        </summary>
        <p>
          {t(
            'Una modifica può anticipare l’uscita senza correggere un errore. Verifica prima cosa cambia e quali risposte perde. Poi ripeti su nuove domande e misura i costi sul compito finale.',
            'An edit can finish sooner without correcting a mistake. Check what changed and which answers were lost. Repeat on new questions, then measure cost on the target task.',
          )}
        </p>
        <p>
          {t(
            'Qui usiamo i principi di OpenWSP su dati GPQA locali. Le 96 domande E1–E96 sono già esposte. Le proposte e il registro indicano disponibilità. Per la conferma servono nuovi dati.',
            'We adapt OpenWSP principles to local GPQA data. E1–E96 are already exposed. Proposals and registration describe availability. Validation needs fresh evidence.',
          )}
        </p>
        <a href={paper} target="_blank" rel="noreferrer">
          OpenWSP ↗
        </a>{' '}
        · <a href={'#home/screen/' + language}>{t('Screening precedente', 'Previous screening')}</a> ·{' '}
        <a href={'#home/review/' + language}>{t('Revisioni precedenti', 'Previous reviews')}</a>
      </details>
    </>
  )
}

export default function GpqaScreen(props) {
  return (
    <div className="gsScreen">
      <CatalogData t={props.lang.t}>
        {({ records }) => <Workspace key={props.seed} {...props} records={records} />}
      </CatalogData>
    </div>
  )
}
