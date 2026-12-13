import {
  Search,
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  Braces,
  ChevronRight,
  ChevronLeft,
  X,
  Layers3,
  Microscope,
  Lightbulb,
} from 'lucide-react'
import { label, link, stamp } from './Labels.js'

const kinds = ['all', 'method', 'study', 'proposal']
const icons = { method: Layers3, study: Microscope, proposal: Lightbulb }
const fold = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
const limit = 18

function Covers({ t, lang, data }) {
  const prompts = [
    [
      'H37',
      t('Quante risposte ha davvero corretto?', 'How many mistakes did it fix?'),
      t('Confronta due modelli sulle stesse domande.', 'Compare two methods on the same questions.'),
    ],
    [
      'R104',
      t('Meno passaggi, meno tempo?', 'Do fewer steps save time?'),
      t('Distingui i turni simulati dal tempo misurato.', 'Separate simulated rounds from measured time.'),
    ],
    [
      'P001',
      t('Conviene fare questo test?', 'Is this test worth running?'),
      t('Verifica il limite teorico di una proposta.', 'Inspect the best case for a proposal.'),
    ],
  ]
  return (
    <div className="ql-covers">
      {prompts.map(([id, prompt, sub]) => {
        const item = data.records.find((r) => r.id === id)
        if (!item) return null
        const Icon = icons[item.kind]
        return (
          <a key={id} className={'ql-cover ' + item.kind} href={link(id, lang)}>
            <span className="ql-code">
              <Icon />
              <b>{id}</b> <span> / </span>
              {label(item.kind, lang)}
              <ArrowUpRight />
            </span>
            <strong>{prompt}</strong>
            <span>{sub}</span>
          </a>
        )
      })}
    </div>
  )
}

export default function Index({ data, t, lang, filter, setFilter }) {
  const { kind, q, status, page } = filter
  const set = (part) => setFilter({ ...filter, page: 0, ...part })
  const reset = () => set({ q: '', kind: 'all', status: '' })
  const query = fold(q.trim())
  const pool = data.records.filter((r) => kind === 'all' || r.kind === kind)
  const states = [...new Set(pool.map((r) => r.status))]
  const matches = pool.filter(
    (r) =>
      (!status || status === r.status) &&
      (!query ||
        fold(
          [
            r.id,
            r.group,
            ...Object.values(r.title),
            ...Object.values(r.topic),
            ...Object.values(r.summary),
            r.rule,
            label(r.status, lang),
            r.review?.action,
          ].join(' '),
        ).includes(query)),
  )
  if (query) matches.sort((a, b) => Number(fold(b.id) === query) - Number(fold(a.id) === query))
  const pages = Math.ceil(matches.length / limit)
  const gotoPage = (n) => {
    set({ page: n })
    document.getElementById('ql-search')?.focus({ preventScroll: true })
    document.getElementById('ql-tools')?.scrollIntoView({ block: 'start' })
  }
  const methods = data.records.filter((r) => r.kind === 'method')
  const families = new Set(methods.filter((r) => r.group !== 'Ref').map((r) => r.group)).size
  const measured = methods.filter((r) => r.status === 'measured').length
  const badges = matches.slice(page * limit, (page + 1) * limit)
  return (
    <>
      <div className="ql-top">
        <div>
          <h1 tabIndex={-1}>{t('Ipotesi', 'Hypotheses')}</h1>
          <p>
            {t(
              'Esplora le idee, i test e i limiti degli esperimenti su Qwen4 Compact.',
              'Explore the ideas, tests and limits of experiments on Qwen4 Compact.',
            )}
          </p>
        </div>
        <div className="ql-links">
          <a href={'#ultima/hypotheses/' + lang}>
            <BookOpen />
            {t('Esperimenti Ultima', 'Ultima experiments')} <ArrowUpRight />
          </a>
          <a href="/docs/catalog.json" download>
            <Braces /> JSON
          </a>
        </div>
      </div>
      <Covers {...{ data, t, lang }} />
      <details className="ql-primer">
        <summary>{t('Come leggere le schede', 'How to read the cards')}</summary>
        <p>
          {t(
            'Un metodo è misurato se ha almeno un gruppo completo. Breve ed Esteso usano domande diverse. Leggi i confronti entro lo stesso gruppo e controlla insieme correzioni, risposte perse e costo.',
            'A measured method has at least one complete panel. Short and Long use different questions. Compare within a panel and check corrections, lost answers and cost together.',
          )}
        </p>
        <p>
          {t(
            'Gli studi R separano il risultato dalla decisione di ricerca. Le proposte P dichiarano un test e le ipotesi sul costo. Un limite teorico non dimostra un risparmio reale.',
            'R studies separate results from review decisions. P proposals state a test and cost assumptions. A theoretical ceiling cannot establish actual savings.',
          )}
        </p>
        <p>
          {t(
            'Per citare una misura usa codice, data, gruppo e riferimento. Per i risultati successivi alla fotografia vai a',
            'Cite the ID, snapshot date, panel and reference. For results after the snapshot, see',
          )}{' '}
          <a href={'#home/live/' + lang}>Home ↗</a>
        </p>
      </details>
      <div className="ql-section">
        <div>
          <h2>{t('Catalogo', 'Catalog')}</h2>
          <p>
            {t(
              families +
                ' famiglie H · ' +
                measured +
                ' metodi e controlli con almeno un gruppo GPQA completo.',
              families +
                ' H families · ' +
                measured +
                ' methods and controls with at least one complete GPQA panel.',
            )}
          </p>
        </div>
        <span className="ql-stamp">
          {t('Dati GPQA', 'GPQA snapshot')} · {stamp(data, lang)}
        </span>
      </div>
      <div className="ql-tools" id="ql-tools">
        <div role="group" aria-label={t('Tipo', 'Type')} className="ql-tabs">
          {kinds.map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={kind === k}
              onClick={() => set({ kind: k, status: '' })}
            >
              {label(k, lang)} <span>{data.records.filter((r) => k === 'all' || r.kind === k).length}</span>
            </button>
          ))}
        </div>
        <div className="ql-search">
          <Search />
          <input
            id="ql-search"
            type="search"
            aria-label={t('Cerca nel catalogo', 'Search catalog')}
            placeholder={t('ID, titolo o concetto…', 'ID, title or concept…')}
            value={q}
            onChange={(e) => set({ q: e.target.value })}
          />
          {q && (
            <button aria-label={t('Cancella', 'Clear')} onClick={() => set({ q: '' })}>
              <X />
            </button>
          )}
        </div>
        <select
          aria-label={t('Filtra per stato', 'Filter by status')}
          value={status}
          onChange={(e) => set({ status: e.target.value })}
        >
          <option value="">{t('Tutti gli stati', 'All statuses')}</option>
          {states.map((k) => (
            <option key={k} value={k}>
              {label(k, lang)}
            </option>
          ))}
        </select>
      </div>
      <div className="ql-pagination">
        <span aria-live="polite">
          {matches.length
            ? page * limit +
              1 +
              '–' +
              (page * limit + badges.length) +
              ' ' +
              t('di', 'of') +
              ' ' +
              matches.length
            : t('Nessuna voce', 'No entries')}
        </span>
        {(kind !== 'all' || q || status) && (
          <button onClick={reset}>{t('Azzera filtri', 'Reset filters')}</button>
        )}
        {pages > 1 && (
          <div>
            <button
              disabled={page === 0}
              onClick={() => gotoPage(page - 1)}
              aria-label={t('Precedente', 'Previous page')}
            >
              <ChevronLeft />
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button
              disabled={page === pages - 1}
              onClick={() => gotoPage(page + 1)}
              aria-label={t('Successiva', 'Next page')}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="ql-results">
        {!matches.length ? (
          <div className="ql-empty">
            <Search />
            <h2>{t('Non ho trovato corrispondenze', 'No matches found')}</h2>
            <p>
              {t(
                'Cerca per codice, ad esempio H16.3, o rimuovi i filtri.',
                'Try an ID such as H16.3 or clear your filters.',
              )}
            </p>
            <button className="outline" onClick={reset}>
              {t('Mostra tutto', 'Show all')}
            </button>
          </div>
        ) : (
          badges.map((r) => (
            <a key={r.id} href={link(r.id, lang)} className={'ql-line ' + r.kind}>
              <span className="ql-code">{r.id}</span>
              <span className="ql-name">
                <strong>{r.title[lang]}</strong>
                <span>{r.title[lang] === r.topic[lang] ? label(r.kind, lang) : r.topic[lang]}</span>
              </span>
              <span className="ql-summary">{r.summary[lang]}</span>
              <span className="ql-status">{label(r.status, lang)}</span>
              <ArrowRight />
            </a>
          ))
        )}
      </div>
      {pages > 1 && (
        <div className="ql-bottom">
          <button className="outline" disabled={page === 0} onClick={() => gotoPage(page - 1)}>
            <ChevronLeft />
            {t('Precedente', 'Previous')}
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button className="outline" disabled={page === pages - 1} onClick={() => gotoPage(page + 1)}>
            {t('Successiva', 'Next')}
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  )
}
