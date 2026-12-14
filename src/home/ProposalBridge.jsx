import Intake from './Intake.jsx'
import CatalogData from '../science/CatalogData.jsx'
import { proposalSeed, paperSeed } from '../science/research.js'

export default function ProposalBridge({ lang, id }) {
  const { t } = lang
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
