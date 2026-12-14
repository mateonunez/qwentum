import { useState, useEffect } from 'react'

// Load the public edition on demand. A live refresh must never replace a source
// record being used to inspect an idea or draft a new proposal.
export default function CatalogData({ t, children }) {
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
        if (
          d?.version !== 1 ||
          !Array.isArray(d.records) ||
          !d.records.length ||
          d.records.some(
            (r) =>
              !r?.id ||
              typeof r.id !== 'string' ||
              !['it', 'en'].every(
                (l) => typeof r.title?.[l] === 'string' && typeof r.summary?.[l] === 'string',
              ),
          )
        )
          throw Error('Unknown catalog')
        if (!abort.signal.aborted) setData(d)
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
  return data ? children(data) : <p role="status">{t('Caricamento…', 'Loading…')}</p>
}
