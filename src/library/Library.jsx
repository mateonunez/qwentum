import CatalogData from '../science/CatalogData.jsx'
import Index from './Index.jsx'
import Details from './Details.jsx'
import { link } from './Labels.js'
import './library.css'
import { filmForPage } from '../films/films.js'
import { lazy, Suspense, useEffect, useState } from 'react'

const Watch = lazy(() => import('../films/Watch.jsx'))

export default function Library({ id, lang }) {
  const t = (it, en) => (lang === 'en' ? en : it)
  return <CatalogData t={t}>{(data) => <Catalog {...{ data, id, lang, t }} />}</CatalogData>
}

function Catalog({ data, id, lang, t }) {
  const [filter, setFilter] = useState({ q: '', kind: 'all', page: 0, status: '' })
  const film = filmForPage(id)
  const r = data.records.find((x) => x.id.toLowerCase() === id?.toLowerCase())
  useEffect(() => {
    const title = film ? t(...film.title) : r ? r.id + ' · ' + r.title[lang] : t('Ipotesi', 'Hypotheses')
    // Let the shell update its section title first when switching languages.
    const tick = requestAnimationFrame(() => {
      document.title = title + ' · Qwentum'
      document.querySelector('.ql h1')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(tick)
  }, [r, lang, id, film])
  return (
    <div className="ql">
      {!id ? (
        <Index {...{ data, t, lang, filter, setFilter }} />
      ) : film ? (
        <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
          <Watch key={film.slug} {...{ film, lang, t }} />
        </Suspense>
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
