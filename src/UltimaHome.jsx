import { withFinal } from './finalGpqa.js'
import { withFocus } from './gpqaFocus.js'
import { temporalView } from './temporalGpqa.js'
import { lazy, Suspense, useEffect, useState } from 'react'
import { localRead, withCharge } from './unifiedView.js'
import UnifiedBoard from './UnifiedBoard'
import { locale } from './Confirmation'
import UltimaTips from './UltimaTips.jsx'
import ResourceStrip from './ResourceStrip'
import useReport from './useReport'
import { withDecoders } from './h33Lane.js'
import { withLong } from './longExtension.js'
import catalog from '../benchmark/unified-catalog.json'
import extensionPlan from '../benchmark/short-extension-v1.json'
import couplingPlan from '../benchmark/short-extension-v2.json'
import { combineShort, compatibleShort, extendedShort, queuedShort } from './shortExtension.js'

const Theory = lazy(() => import('./Ultima'))
const Home = lazy(() => import('./home/Home'))
const Hypotheses = lazy(() => import('./LabGallery'))
const Diagnostics = lazy(() => import('./UltimaDiagnostics.jsx'))

function HomePage({ section, lang, ...props }) {
  const { t } = lang
  return (
    <div lang={t('it', 'en')}>
      <UltimaTips key={section} />
      <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
        <Home section={section} lang={lang} {...props} />
      </Suspense>
    </div>
  )
}

// Only load the GPQA reports when opening a GPQA or screening view.
export default function UltimaHome({ section, english }) {
  const [area, page, lane] = section.split('/')
  const legacyPilot = area === 'ultima' && page === 'pilot'
  if (legacyPilot || (area === 'home' && ['live', 'terminal', 'deepswe', 'nl2repo'].includes(page))) {
    const lang = locale(english)
    return <HomePage section={legacyPilot ? 'home/' + (lane || 'live') : section}
      lang={lang} transfer resources={<ResourceStrip lang={lang} />} />
  }
  return <GpqaHome section={section} english={english} />
}

function GpqaHome({ section, english }) {
  const [, page, lane] = section.split('/')
  const lang = locale(english)
  const { t } = lang
  const [report, failed] = useReport('/dimension-unified.json', 0)
  const [focus, focusFailed] = useReport('/dimension-gpqa-focus-v1.json', 5000)
  const base =
    report?.plan === catalog.plan && report.panels?.length === Object.keys(catalog.lanes).length
      ? report
      : null
  const [long, longError] = useReport(
    '/dimension-long-extension-v1.json',
    base?.panels[1].status === 'complete' || base?.stage === 'long-priority' ? 5000 : 0,
  )
  const joined = withLong(base, long)
  const source = joined ?? base
  const [snapshot, offline] = useReport('/dimension-short-extension-v1.json', 5000)
  const first = compatibleShort(source, snapshot, extensionPlan) ? snapshot : null
  const [coupling, unavailable] = useReport(
    '/dimension-short-extension-v2.json',
    first?.status === 'complete' ? 5000 : 0,
  )
  const second = compatibleShort(source, coupling, couplingPlan) ? coupling : null
  const [queue, queueError] = useReport(
    '/dimension-short-queue.json',
    source?.panels[0].status === 'complete' ? 5000 : 0,
  )
  const scheduled = queuedShort(source, queue)
  const prior = combineShort(combineShort(first, second), second && scheduled)
  const [report33, missing33] = useReport('/dimension-h33-v1.json', 0)
  const matched = withDecoders(joined, prior, report33)
  const [last, missingFinal] = useReport('/dimension-gpqa-final-v1.json', 0)
  const complete = withFinal(matched, last)
  const focused = withFocus(complete?.data, focus)
  const [charge, setCharge] = useState(null)
  useEffect(() => {
    if (!import.meta.env.DEV || !focus || focus.stage === 'selection') return
    const request = new AbortController()
    localRead('charge', request.signal)
      .then(setCharge)
      .catch(() => {
        if (!request.signal.aborted) setCharge(null)
      })
    return () => request.abort()
  }, [focus])
  const data = withCharge(focused, charge, Date.now())
  const extra = complete?.extra ?? matched?.extra ?? prior
  const [supplement, supplementFailed] = useReport(
    '/dimension-gpqa-temporal-v1.json',
    focus?.stage === 'selection' ? 5000 : 0,
  )
  const [followup, followupFailed] = useReport(
    '/dimension-gpqa-temporal-v2.json',
    supplement?.status === 'complete' ? 5000 : 0,
  )
  const [interference, interferenceFailed] = useReport(
    '/dimension-gpqa-temporal-v3.json',
    followup?.status === 'complete' ? 5000 : 0,
  )
  const shortPanel = extra && data ? extendedShort(data.panels[0], extra) : data?.panels[0]
  const temporal = temporalView(
    supplement, data, shortPanel, supplementFailed, followup, followupFailed, interference, interferenceFailed,
  )
  const postLong = data?.stage === 'selection' && temporal?.current
  const extensionError =
    focusFailed || (!!complete && !!focus && !focused) ||
    missingFinal ||
    (!!matched && !!last && !complete) ||
    missing33 ||
    (!!joined && !!scheduled && !!report33 && !matched) ||
    longError ||
    (!!base && !!long && !joined) ||
    offline ||
    unavailable ||
    queueError ||
    (!!data && ((!!snapshot && !first) || (!!coupling && !second) || (!!queue && !scheduled)))
  const resources = (
    <ResourceStrip
      lang={lang}
      data={postLong || (extra?.status === 'running' ? extra : data)}
    />
  )
  const to = (id) => '#ultima/' + id + t('/it', '/en')
  if (section.startsWith('home/')) return (
    <HomePage section={section} lang={lang} data={data} short={shortPanel} temporal={temporal}
      resources={resources} failed={failed || extensionError} />
  )
  return (
    <div lang={t('it', 'en')}>
      <UltimaTips key={section} />
      <div className="researchNav" role="navigation" aria-label="Ultima">
        {[
          ['live', t('Piano e live', 'Plan and live')],
          ['tests', t('Test', 'Tests')],
          ['pilot', t('Pilot dei budget', 'Budget pilot')],
          ['hypotheses', t('Ipotesi', 'Hypotheses')],
          ['theory', t('Analisi', 'Analysis')],
          ['diagnostics', t('Diagnostica', 'Diagnostics')],
        ].map(([id, title]) => (
          <a key={id} href={to(id)} aria-current={page === id ? 'page' : undefined}>
            {title}
          </a>
        ))}
      </div>
      <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
        {page === 'diagnostics' ? (
          <Diagnostics lang={lang} data={failed ? null : data} resources={resources} />
        ) : page === 'theory' ? (
          <Theory english={english} resources={resources} />
        ) : page === 'hypotheses' ? (
          <Hypotheses
            english={english}
            resources={resources}
            focus={lane}
            longPanel={data?.panels[1]}
            panel={shortPanel}
            temporal={temporal}
            stale={failed || extensionError}
          />
        ) : (
          <UnifiedBoard
            temporal={temporal}
            data={data}
            extra={extra}
            extensionError={extensionError}
            error={failed || focusFailed || (!!complete && !!focus && !data)}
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
