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
  LibraryBig,
} from 'lucide-react'
import { evidenceLabel, label, link, stamp } from './Labels.js'
import { FilmShelf } from '../films/Films.jsx'
import { filmsFor } from '../films/films.js'
import { searchRecords } from './records.js'

const kinds = ['all', 'method', 'study', 'proposal']
const icons = { method: Layers3, study: Microscope, proposal: Lightbulb }
const limit = 18

function Covers({ t, lang, data }) {
  const prompts = [
    ['H37', t('Corregge errori o completa più risposte?', 'Does it fix errors or finish more answers?')],
    [
      'H16.3',
      t('Meno token a parità di risposte corrette?', 'Can it keep correct answers with fewer tokens?'),
    ],
    ['R104', t('Meno passi simulati fanno risparmiare tempo?', 'Do fewer simulated steps save time?')],
    ['P001', t('Qual è il massimo risparmio possibile?', 'How much could it save in the best case?')],
  ]
  return (
    <div className="ql-covers">
      {prompts.map(([id, prompt]) => {
        const item = data.records.find((r) => r.id === id)
        if (!item) return null
        const Icon = icons[item.kind]
        return (
          <a key={id} className={'ql-cover ' + item.kind} href={link(id, lang)}>
            <span className="ql-code">
              <Icon />
              <b>{id}</b> <span> / </span>
              {item.kind === 'method' ? 'GPQA' : label(item.kind, lang)}
              <ArrowUpRight />
            </span>
            <strong>{item.title[lang]}</strong>
            <span>{prompt}</span>
          </a>
        )
      })}
    </div>
  )
}

function caption(r, t, lang) {
  if (r.kind === 'study') return t('Revisione', 'Review') + ' · ' + label(r.review.action, lang)
  if (r.status === 'measured')
    return (
      'GPQA · ' +
      Object.entries(r.panels)
        .filter(([, p]) => p.digest)
        .map(([k]) => label(k, lang))
        .join(' + ')
    )
  if (r.screen?.revision)
    return (
      r.screen.revision +
      ' · ' +
      (r.screen.verdict === 'drop' ? t('Scartata', 'Dropped') : t('Sospesa', 'On hold'))
    )
  return r.title[lang] === r.topic[lang] ? label(r.kind, lang) : r.topic[lang]
}

export default function Index({ data, t, lang, filter, setFilter }) {
  const { kind, q, status, page } = filter
  const set = (part) => setFilter({ ...filter, page: 0, ...part })
  const reset = () => set({ q: '', kind: 'all', status: '' })
  const results = searchRecords(data.records, q)
  const pool = results.filter((r) => kind === 'all' || r.kind === kind)
  const states = [
    ...new Set(data.records.filter((r) => kind === 'all' || r.kind === kind).map((r) => r.status)),
  ]
  const matches = status ? pool.filter((r) => r.status === status) : pool
  const query = q.trim().toLowerCase()
  const shortcut =
    query &&
    (matches.length === 1 ||
      matches[0]?.id.toLowerCase() === query ||
      matches[0]?.screen?.revision?.toLowerCase() === query)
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
              'Esplora un’idea, verifica i dati e prepara una proposta locale.',
              'Explore an idea, inspect the evidence and draft a local proposal.',
            )}
          </p>
        </div>
        <div className="ql-links">
          <a className="ql-research-link" href={'#hypotheses/research/' + lang}>
            <LibraryBig />
            {t('Fonti scientifiche', 'Research sources')} <ArrowUpRight />
          </a>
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
      <FilmShelf {...{ t, lang }} />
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
          <h2>{t('Catalogo', 'Catalog')} · Qwen4</h2>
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
          {t('Dati GPQA', 'GPQA snapshot')} · Compact · {stamp(data, lang)}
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
              {label(k, lang)} <span>{results.filter((r) => k === 'all' || r.kind === k).length}</span>
            </button>
          ))}
        </div>
        <div className="ql-search">
          <Search />
          <input
            id="ql-search"
            type="search"
            aria-label={t('Cerca nel catalogo', 'Search catalog')}
            placeholder={t('ID, idea, autore o articolo…', 'ID, idea, author or paper…')}
            value={q}
            onChange={(e) => set({ q: e.target.value })}
            onKeyDown={(e) => {
              if (shortcut && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                window.location.hash = link(matches[0].id, lang)
              }
            }}
          />
          {shortcut && (
            <a
              className="ql-shortcut"
              href={link(matches[0].id, lang)}
              aria-label={t('Apri ', 'Open ') + matches[0].id}
            >
              ↵ {matches[0].id}
            </a>
          )}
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
                <span>{caption(r, t, lang)}{filmsFor(r).length > 0 && ' · Video'}</span>
              </span>
              <span className="ql-summary">{r.summary[lang]}</span>
              <span className="ql-status">{evidenceLabel(r, lang)}</span>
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
