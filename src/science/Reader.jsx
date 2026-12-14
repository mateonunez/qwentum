import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowUpRight, Copy, Search, Download } from 'lucide-react'
import CatalogData from './CatalogData.jsx'
import { sources } from './sources.js'
import { citation, researchPath, searchPapers, readingList } from './research.js'
import './research.css'

function Note({ paper, lang, t }) {
  const [copied, mark] = useState(null)
  const ref = citation(paper)
  useEffect(() => {
    mark(null)
  }, [paper.id])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ref)
      mark(true)
    } catch {
      mark(false)
    }
  }
  return (
    <article aria-labelledby="qrTitle">
      <small>arXiv · {paper.year}</small>
      <h2 id="qrTitle" lang="en">
        {paper.title}
      </h2>
      <p className="qrAuthors">{paper.authors}</p>
      <div className="qrActions">
        <a href={paper.url} target="_blank" rel="noreferrer">
          {t('Leggi lo studio', 'Read paper')} <ArrowUpRight />
        </a>
        <button onClick={copy}>
          <Copy />
          <span role="status">
            {copied ? t('Citazione copiata', 'Citation copied') : t('Copia citazione', 'Copy citation')}
          </span>
        </button>
      </div>
      {copied === false && (
        <p role="status" className="qrNotice">
          {ref}
        </p>
      )}
      <h3>{t('Cosa studia', 'What the paper studies')}</h3>
      <p>{paper.supports[lang]}</p>
      <div className="qrNote">
        <h3>{t('Cosa resta da verificare in Qwentum', 'What Qwentum still needs to test')}</h3>
        <p>{paper.limit[lang]}</p>
      </div>
      <h3>{t('Schede collegate', 'Related records')}</h3>
      <CatalogData t={t}>
        {({ records }) => (
          <div className="qrTags">
            {paper.ids.map((id) => (
              <a key={id} href={'#hypotheses/' + encodeURIComponent(id) + '/' + lang}>
                <b>{id}</b> {records.find((r) => r.id === id)?.title[lang]}
                <ArrowUpRight />
              </a>
            ))}
          </div>
        )}
      </CatalogData>
    </article>
  )
}

export default function Reader({ id, lang }) {
  const t = (it, en) => (lang === 'it' ? it : en)
  const [filter, type] = useState('')
  const list = useRef(null)
  useEffect(() => {
    document.title = t('Ricerca e fonti', 'Research and sources') + ' · Qwentum'
  }, [lang])
  const result = searchPapers(filter)
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([readingList(result, lang)], { type: 'text/markdown;charset=utf-8' }),
    )
    link.download = 'qwentum-research-' + lang + '.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const selected = result.find((s) => s.id === id) || result[0]
  const missing = id && !sources.some((p) => p.id === id)
  const hint = t('Titolo, autore, H37, R104…', 'Title, author, H37, R104…')
  useEffect(() => {
    const box = list.current
    const a = box?.querySelector('[aria-current]')
    if (!a) return
    if (
      a.getBoundingClientRect().top < box.getBoundingClientRect().top ||
      a.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom
    )
      box.scrollTop += a.getBoundingClientRect().top - box.getBoundingClientRect().top
  }, [selected?.id, filter])
  return (
    <div className="qrReader">
      <div className="qrBar">
        <a href={'#hypotheses/' + lang}>
          <ArrowLeft />
          {t('Catalogo ipotesi', 'Hypothesis catalog')}
        </a>
        {selected && (
          <a href={'#home/propose/paper-' + selected.id + '/' + lang}>
            {t('Proposta da questa fonte', 'Draft from this source')} <ArrowUpRight />
          </a>
        )}
      </div>
      <h1>{t('Ricerca e fonti', 'Research and sources')}</h1>
      <p>
        {t(
          'Parti da uno studio, esplora le idee collegate e apri la scheda per vedere le prove locali.',
          'Start with a paper, explore a related idea and open its record for local evidence.',
        )}
      </p>
      {missing && (
        <p role="alert" className="qrNotice">
          {t('Studio non trovato. Mostro la raccolta.', 'Paper unavailable. Showing the collection.')}
        </p>
      )}
      <div className="qrGrid">
        <div className="qrShelf">
          <label>
            <Search />
            <input
              type="search"
              value={filter}
              placeholder={hint}
              aria-label={t('Cerca nelle fonti', 'Search sources')}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <div className="qrBar">
            <p className="qrCount" role="status">
              {result.length} / {sources.length} {t('studi', 'papers')}
            </p>
            {result.length > 0 && (
              <button className="qrDownload" onClick={download}>
                <Download />
                {t('Esporta elenco', 'Export list')}
              </button>
            )}
          </div>
          <div className="qrResults" ref={list}>
            {result.map((p) => (
              <a
                key={p.id}
                href={researchPath(lang, p.id)}
                aria-current={p === selected ? 'true' : undefined}
              >
                <small>
                  {p.year} · {p.ids.slice(0, 3).join(' · ')}
                  {p.ids.length > 3 ? ' +' + (p.ids.length - 3) : ''}
                </small>
                <span lang="en">{p.title}</span>
              </a>
            ))}
          </div>
        </div>
        {selected ? (
          <Note paper={selected} lang={lang} t={t} />
        ) : (
          <div className="qrNotice">
            <p>
              {t(
                'Nessuno studio collegato in questa selezione. Prova un altro codice o cerca nel catalogo completo.',
                'No linked paper in this selection. Try another ID or search the full catalog.',
              )}
            </p>
            <button onClick={() => type('')}>{t('Mostra tutti gli studi', 'Show all papers')}</button>
          </div>
        )}
      </div>
    </div>
  )
}
