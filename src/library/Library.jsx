import Index from './Index.jsx'
import Details from './Details.jsx'
import { link } from './Labels.js'
import './library.css'
import { useEffect, useState } from 'react'

export default function Library({ id, lang }) {
  const t = (it, en) => (lang === 'en' ? en : it)
  const [data, setData] = useState(null)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const abort = new AbortController()
    fail(false)
    fetch('/docs/catalog.json', { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw Error('Catalog missing')
        return r.json()
      })
      .then((d) => {
        if (d.version !== 1 || !d.records?.length) throw Error('Unknown catalog')
        setData(d)
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true)
      })
    return () => abort.abort()
  }, [attempt])
  if (failed)
    return (
      <div role="alert">
        {t('Catalogo non disponibile.', 'Catalog unavailable.')}{' '}
        <button className="outline" onClick={() => retry((a) => a + 1)}>
          {t('Riprova', 'Try again')}
        </button>{' '}
        <a className="outline" href="/docs/README.md">
          Markdown
        </a>
      </div>
    )
  if (!data) return <p role="status">{t('Caricamento…', 'Loading…')}</p>
  return <Catalog {...{ data, id, lang, t }} />
}

function Catalog({ data, id, lang, t }) {
  const [filter, setFilter] = useState({ q: '', kind: 'all', page: 0, status: '' })
  const r = data.records.find((x) => x.id.toLowerCase() === id?.toLowerCase())
  useEffect(() => {
    document.title = (r ? r.id + ' · ' + r.title[lang] : t('Ipotesi', 'Hypotheses')) + ' · Qwentum'
    document.querySelector('.ql h1')?.focus({ preventScroll: true })
  }, [r, lang, id])
  return (
    <div className="ql">
      {!id ? (
        <Index {...{ data, t, lang, filter, setFilter }} />
      ) : r ? (
        <Details key={r.id} {...{ r, t, lang, data }} />
      ) : (
        <div className="ql-empty">
          <h1 tabIndex={-1}>
            {t('Codice sconosciuto', 'Unknown ID')} · {id}
          </h1>
          <a href={link('', lang)}>{t('Torna al catalogo', 'Back to catalog')}</a>
        </div>
      )}
    </div>
  )
}
