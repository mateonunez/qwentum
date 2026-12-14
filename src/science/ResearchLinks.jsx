import { ArrowUpRight, BookOpen, ChevronDown } from 'lucide-react'
import { researchPath, papersFor } from './research.js'
import './research.css'

export function ResearchLinks({ id, lang, newTab = false }) {
  const follow = newTab ? { target: '_blank', rel: 'noreferrer' } : {}
  const papers = papersFor(id)
  if (!papers.length) return null
  const t = (it, en) => (lang === 'it' ? it : en)
  return (
    <section className="qrLinks" aria-label={t('Letture collegate', 'Related reading')}>
      <div className="qrBar">
        <strong>
          <BookOpen size={16} /> {t('Ricerca collegata', 'Related research')}
        </strong>
        <a href={researchPath(lang)} {...follow}>
          {t('Tutte le fonti', 'All sources')} <ArrowUpRight size={14} />
        </a>
      </div>
      {papers.map((p) => (
        <details key={p.id} className="qrRef">
          <summary>
            <span>{p.year}</span>
            <b lang="en">{p.title}</b>
            <ChevronDown size={16} />
          </summary>
          <div>
            <p>
              <strong>{t('Lavoro originale', 'Original study')}</strong> {p.supports[lang]}
            </p>
            <p>
              <strong>{t('Limite', 'Limit')}</strong> {p.limit[lang]}
            </p>
            <div className="qrBar">
              <a href={p.url} target="_blank" rel="noreferrer">
                {p.authors} <ArrowUpRight size={14} />
              </a>
              <a href={researchPath(lang, p.id)} {...follow}>
                {t('Vedi collegamenti', 'Related ideas')} →
              </a>
            </div>
          </div>
        </details>
      ))}
    </section>
  )
}
