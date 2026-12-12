import { lazy, Suspense } from 'react'
import UnifiedBoard from './UnifiedBoard'
import { locale } from './Confirmation'
import ResourceStrip from './ResourceStrip'
import useReport from './useReport'
import catalog from '../benchmark/unified-catalog.json'

const Theory = lazy(() => import('./Ultima'))
const Hypotheses = lazy(() => import('./LabGallery'))

export default function UltimaHome({ section, english }) {
  const [, page, lane] = section.split('/')
  const lang = locale(english)
  const { t } = lang
  const [report, failed] = useReport('/dimension-unified.json', 5000, true)
  const data =
    report?.plan === catalog.plan && report.panels?.length === Object.keys(catalog.lanes).length
      ? report
      : null
  const resources = <ResourceStrip lang={lang} data={data} />
  const to = (id) => '#ultima/' + id + t('/it', '/en')
  return (
    <div lang={t('it', 'en')}>
      <div className="researchNav" role="navigation" aria-label="Ultima">
        {[
          ['live', t('Piano e live', 'Plan and live')],
          ['tests', t('Test', 'Tests')],
          ['hypotheses', t('Ipotesi', 'Hypotheses')],
          ['theory', t('Analisi', 'Analysis')],
        ].map(([id, title]) => (
          <a key={id} href={to(id)} aria-current={page === id ? 'page' : undefined}>
            {title}
          </a>
        ))}
      </div>
      <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
        {page === 'theory' ? (
          <Theory english={english} resources={resources} />
        ) : page === 'hypotheses' ? (
          <Hypotheses english={english} resources={resources} />
        ) : (
          <UnifiedBoard
            data={data}
            error={failed || (!!report && !data)}
            lang={lang}
            resources={resources}
            tests={page === 'tests'}
            lane={lane}
          />
        )}
      </Suspense>
    </div>
  )
}
