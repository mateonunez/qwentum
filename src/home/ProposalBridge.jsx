import Intake from './Intake.jsx'
import CatalogData from '../science/CatalogData.jsx'
import { proposalSeed, paperSeed } from '../science/research.js'
import { useState, useEffect } from 'react'
import { agentSeed } from './intake.js'
import { localRead } from '../unifiedView.js'

function AgentProposal({ id, lang }) {
  const [seed, setSeed] = useState()
  const { t } = lang
  const language = t('it','en')
  useEffect(() => {
    const request = new AbortController()
    localRead('bench/research-inbox',request.signal)
      .then(({items}) => agentSeed(items.find(note => 'P-agent-'+note.id === id),language))
      .catch(() => null)
      .then(value => { if (!request.signal.aborted) setSeed(value) })
    return () => request.abort()
  },[id,language])
  if (seed === undefined) return <p role="status">…</p>
  if (!seed) return <p role="alert">{t('Serve una proposta locale approvata per lo sviluppo.',
    'A local note reviewed for development is required.')}</p>
  return <Intake lang={lang} seed={seed}/>
}

export default function ProposalBridge({ lang, id }) {
  const { t } = lang
  if (import.meta.env.DEV && id?.startsWith('P-agent-')) return <AgentProposal key={id} id={id} lang={lang}/>
  if (!id) return <Intake lang={lang} />
  if (/^P-local-[a-f0-9]{8}\.v[1-9]\d{0,5}$/.test(id)) return <Intake lang={lang} key={id} revision={id} />
  const paper = paperSeed(id)
  if (paper) return <Intake lang={lang} key={id} seed={paper} />
  const language = t('it', 'en')
  return (
    <CatalogData t={t}>
      {({ records }) => {
        const record = records.find((r) => r.id.toLowerCase() === id.toLowerCase())
        const seed = proposalSeed(record, language)
        if (!seed)
          return (
            <div role="alert">
              <p>{t('Nessuna scheda H, R o P per questo codice.', 'No H, R or P record for this ID.')}</p>
              <a className="hmBtn" href={'#hypotheses/' + language}>
                {t('Cerca nel catalogo', 'Search catalog')}
              </a>{' '}
              <a className="hmBtn" href={'#home/propose/' + language}>
                {t('Nuova proposta', 'New proposal')}
              </a>
            </div>
          )
        return <Intake lang={lang} key={seed.id} seed={seed} />
      }}
    </CatalogData>
  )
}
