import { useState } from 'react'
import { ArrowUpRight, ArrowLeft, Link2, Download, Copy, Check } from 'lucide-react'
import { Evidence } from './Evidence.jsx'
import { label, link } from './Labels.js'

function CopyAction({ text, t, children, icon: Icon = Copy }) {
  const [state, set] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set('ok')
    } catch {
      set('error')
    }
  }
  return (
    <div>
      <button onClick={copy} className="ql-copy">
        {state === 'ok' ? <Check /> : <Icon />}
        {children}
      </button>
      <span role="status">
        {state === 'ok'
          ? t('Copiato', 'Copied')
          : state === 'error'
            ? t('Copia il testo qui sotto', 'Copy the text below')
            : ''}
      </span>
      {state === 'error' && <code>{text}</code>}
    </div>
  )
}
export default function Details({ data, r, t, lang }) {
  const related = data.records.filter(
    (x) =>
      x.id !== r.id &&
      (r.kind === 'method'
        ? r.group === x.group
        : r.kind === 'study'
          ? x.review?.action === r.review.action &&
            Math.abs(Number(r.id.slice(1)) - Number(x.id.slice(1))) <= 12
          : x.topic.en === r.topic.en),
  )
  const command = 'node scripts/docs.mjs show ' + r.id
  const url = new URL(link(r.id, lang), location.href).href
  const lab = r.kind === 'proposal' ? 'screen' : encodeURIComponent(r.id)
  return (
    <>
      <div className="ql-detailtop">
        <a href={link('', lang)}>
          <ArrowLeft />
          {t('Catalogo', 'Catalog')}
        </a>
        <CopyAction key={url} text={url} t={t} icon={Link2}>
          {t('Copia link', 'Copy link')}
        </CopyAction>
      </div>
      <div className={'ql-detail ' + r.kind}>
        <div className="ql-body">
          <div className="ql-lead">
            <div className="ql-code">
              {label(r.kind, lang)} {r.topic[lang] !== r.title[lang] && <span> / {r.topic[lang]}</span>}
              <span className="ql-status">{label(r.status, lang)}</span>
            </div>
            <h1 tabIndex={-1}>
              <span>{r.id}</span> {r.title[lang]}
            </h1>
            <p>{r.summary[lang]}</p>
            {r.rule && <code className="ql-rule">{r.rule}</code>}
          </div>
          <Evidence {...{ r, t, lang, data }} />
        </div>
        <div className="ql-side">
          <div className="ql-box">
            <h2>{t('Approfondisci', 'Explore further')}</h2>
            <a className="ql-action" href={'#ultima/hypotheses/' + lab + '/' + lang}>
              {r.kind === 'proposal'
                ? t('Esplora le proposte', 'Explore proposals')
                : t('Apri in Ultima', 'Open in Ultima')}{' '}
              <ArrowUpRight />
            </a>
            <a href={'/docs/' + r.markdown} download>
              <Download />
              {t('Scheda Markdown (EN)', 'Markdown card')}
            </a>
            <a href="/docs/catalog.json" download>
              <Download />
              {t('Catalogo JSON', 'JSON catalog')}
            </a>
            <a href="/docs/schema.json" download>
              <Download />
              JSON Schema
            </a>
            <h3>{t('Fonte nel repository', 'Repository source')}</h3>
            <code>{r.source}</code>
            <h3>{t('Consulta da terminale', 'Read from the CLI')}</h3>
            <code>{command}</code>
            <CopyAction text={command} t={t}>
              {t('Copia comando', 'Copy command')}
            </CopyAction>
          </div>
          {related.length > 0 && (
            <div className="ql-box">
              <h2>
                {r.kind === 'study'
                  ? t('Stessa decisione', 'Same decision')
                  : t('Voci correlate', 'Related entries')}
              </h2>
              {related.slice(0, 8).map((x) => (
                <a key={x.id} href={link(x.id, lang)}>
                  <span className="ql-code">{x.id}</span>
                  {x.title[lang]}
                </a>
              ))}
            </div>
          )}
          {r.kind === 'method' && (
            <details className="ql-box">
              <summary>{t('Termini e simboli', 'Terms and symbols')}</summary>
              <p>
                {t(
                  'C e O indicano le righe per fine e inizio ragionamento. Δ indica la modifica dei pesi. Q8 indica una rappresentazione a 8 bit.',
                  'C and O are the output rows for closing and opening reasoning. Δ denotes a weight edit. Q8 is an 8-bit representation.',
                )}
              </p>
              {r.id === 'H16.3' && (
                <p>
                  {t(
                    'E e L sono gli stati medi iniziali e finali. Δ₀ è la modifica di H16.',
                    'E and L are the early and late mean states. Δ₀ is the H16 edit.',
                  )}
                </p>
              )}
              {r.id === 'H5-3D' && (
                <p>{t('E è la riga di fine messaggio.', 'E is the end-of-message row.')}</p>
              )}
              {r.group === 'H24' && (
                <p>
                  {t(
                    'z è il logit di chiusura prima del primo token. I misura l’interazione dei due segni. Il caso −− è H23.',
                    'z is the stop logit before the first token. I measures interaction between the two signs. H23 supplies the −− case.',
                  )}
                </p>
              )}
              <p>
                {t(
                  'Una chiusura forzata misura la scelta a un passo imposto. La risposta naturale è quella prodotta liberamente dal metodo.',
                  'A forced stop probes a choice at a specified step. A natural answer is the response produced by the method itself.',
                )}
              </p>
            </details>
          )}
        </div>
      </div>
    </>
  )
}
