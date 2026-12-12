import { useState, useEffect } from 'react'
import { ListChecks, BookOpen, ArrowUpRight, ChevronDown } from 'lucide-react'
import plan from '../benchmark/unified-plan.json'
import catalog from '../benchmark/unified-catalog.json'
import { laneLabels, questionPrefix, localRead } from './unifiedView'
import { families } from './unifiedGroups'
import useTabPreference from './useTabPreference'
import './test-catalog.css'

const { arms, lanes, criteria } = plan
const it = {
  'Quantum Mechanics': 'Meccanica quantistica',
  'Molecular Biology': 'Biologia molecolare',
  'Relativistic Mechanics': 'Meccanica relativistica',
  'Chemistry (general)': 'Chimica generale',
  'Physics (general)': 'Fisica generale',
  Genetics: 'Genetica',
  'High-energy particle physics': 'Fisica delle particelle',
  'Organic Chemistry': 'Chimica organica',
  Astrophysics: 'Astrofisica',
}
const topics = (t) => ({
  math: [
    t('Stringhe binarie', 'Binary strings'),
    t('Congruenze', 'Congruences'),
    t('Estrazioni senza reinserimento', 'Sampling without replacement'),
    t('Divisibilità', 'Divisibility'),
    t('Probabilità su coppie', 'Pair probabilities'),
    t('Percorsi su griglia', 'Grid paths'),
    t('Minimo di una quadratica', 'Quadratic minimum'),
    t('Aritmetica modulare', 'Modular arithmetic'),
  ],
  python: [
    t('Slicing di range', 'Range slicing'),
    t('Riferimenti condivisi', 'Shared references'),
    t('Generatori annidati', 'Nested generators'),
    t('Lambda e valori predefiniti', 'Lambda defaults'),
    t('Assegnazione a una slice', 'Slice assignment'),
    t('Iteratore condiviso', 'Shared iterator'),
    t('Valori mutabili nei dizionari', 'Mutable dictionary values'),
    t('Insiemi e residui', 'Sets and residues'),
  ],
})

function Prompt({ item, id, t }) {
  const [text, setText] = useState(item.prompt)
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (item.prompt || !import.meta.env.DEV) return
    const request = new AbortController()
    localRead('prompt/' + id, request.signal)
      .then((result) => {
        if (result.plan !== catalog.plan || !result.prompt) throw Error()
        if (!request.signal.aborted) setText(result.prompt)
      })
      .catch(() => {
        if (!request.signal.aborted) setError(true)
      })
    return () => request.abort()
  }, [id, item, attempt])
  if (!text)
    return error || !import.meta.env.DEV ? (
      <div className="uAbsent">
        <p>
          {t(
            'Il testo GPQA è disponibile solo sul Mac con la copia locale del dataset.',
            'GPQA text requires this Mac’s local dataset.',
          )}
        </p>
        {import.meta.env.DEV && (
          <button
            className="uLink"
            onClick={() => {
              setError(false)
              retry(attempt + 1)
            }}
          >
            {t('Riprova', 'Retry')}
          </button>
        )}
      </div>
    ) : (
      <p role="status">{t('Caricamento…', 'Loading…')}</p>
    )
  return (
    <pre lang="en" className="uPrompt">
      {text}
    </pre>
  )
}

function QuestionBrowser({ lang, index, panel }) {
  const { t, fmt } = lang
  const lane = lanes[index]
  const [selected, select] = useTabPreference(
    'test.' + lane.name,
    0,
    (i) => Number.isInteger(i) && i >= 0 && i < lane.ids.length,
  )
  const items = catalog.lanes[lane.name]
  const topic = (item) =>
    item.subject ? t(it[item.subject] ?? item.subject, item.subject) : topics(t)[lane.name][item.id - 1]
  const item = items[selected]
  const id = questionPrefix[index] + item.id
  const done = panel?.arms.filter((a) => a.rows[selected]).length
  return (
    <div className="uBrowser">
      <div className="uQuestions" role="group" aria-label={t('Domande previste', 'Scheduled questions')}>
        {items.map((q, i) => (
          <button key={q.id} aria-pressed={i === selected} onClick={() => select(i)}>
            <b>
              {questionPrefix[index]}
              {q.id}
            </b>
            <span>{topic(q)}</span>
            <small>{fmt(q.inputTokens)}</small>
          </button>
        ))}
      </div>
      <div className="uPreview">
        <div className="row">
          <h3>
            <span>{id}</span> {topic(item)}
          </h3>
          <span>
            {done ?? '—'}/{arms.length} {t('versioni', 'versions')}
          </span>
        </div>
        <p>
          {fmt(item.inputTokens)} token {t('di input', 'input')} · {fmt(lane.budget)}{' '}
          {t('massimi in uscita', 'max output')} · EN {item.subject && t('· Solo in locale', '· Local only')}
        </p>
        <Prompt key={id} id={id} item={item} t={t} />
      </div>
    </div>
  )
}

function Protocol({ lang, lane, h4, data }) {
  const { t, fmt } = lang
  const descriptions = Object.fromEntries(families(t).flatMap((g) => g.items))
  return (
    <section className="panel uProtocol">
      <h2>
        <ListChecks />
        {t('Protocollo', 'Protocol')}
      </h2>
      <details>
        <summary>
          <ChevronDown />
          {t('Calibrazioni prima dei test', 'Calibration before scoring')}{' '}
          <small>H4 · {h4 ? h4.done + '/' + h4.total : '—'}</small>
        </summary>
        <p>
          {t(
            'H4 usa 216 misure su 6 traiettorie. Il piano prevede poi la verifica Q8, la raccolta di 3.078 stati e le chiusure forzate per H6, H7.2, H11 e H12.',
            'H4 uses 216 observations from 6 trajectories. Next come Q8 checks, 3,078 states and forced stops for H6, H7.2, H11 and H12.',
          )}
        </p>
        <p>
          {t(
            'H8 misura gli strati 38 e 39. H9 verifica un aggiornamento su E1–E4 e conserva l’originale se fallisce. Pesi e regole vengono fissati prima di GPQA.',
            'H8 probes layers 38 and 39. H9 checks one update on E1–E4 and keeps Original if it fails. Weights and rules are frozen before GPQA.',
          )}
        </p>
        <a className="link" href={'#archivio/spectral' + t('/it', '/en')}>
          {t('Calibrazione H4', 'H4 calibration')} <ArrowUpRight />
        </a>
      </details>
      <details>
        <summary>
          <ChevronDown />
          {t('Ordine di esecuzione', 'Run order')}{' '}
          <small>
            {arms.length} {t('versioni', 'versions')}
          </small>
        </summary>
        <p>
          {t(
            'Ogni versione affronta tutte le domande nell’ordine indicato. L’ordine delle versioni cambia tra le lane.',
            'Each version answers all listed questions in order. The order of versions varies across panels.',
          )}
        </p>
        <ol key={lane.name}>
          {lane.order.map((i) => (
            <li key={i}>
              <b>{i === 0 ? lang.names[0] : arms[i]}</b>
              <span>{descriptions[arms[i]]}</span>
              <small>
                {data ? data.arms[i].rows.filter(Boolean).length : '—'}/{lane.ids.length}
              </small>
            </li>
          ))}
        </ol>
      </details>
      <details>
        <summary>
          <ChevronDown />
          {t('Valutazione e criteri per lane', 'Grading and thresholds per panel')}
        </summary>
        <p>
          {t(
            'Serve una sola chiusura del ragionamento e una risposta finale A–D univoca. Limite raggiunto e formato errato si contano separatamente.',
            'A valid response closes reasoning once and ends with one unambiguous A–D answer. Token limits and format errors count separately.',
          )}
        </p>
        <p>
          {t(
            'Rispetto all’originale servono zero corrette perse, nessun aumento netto delle errate e risparmi minimi di',
            'Against Original, require zero lost correct answers, no net increase in wrong answers and minimum savings of',
          )}{' '}
          {fmt(criteria.minTokenSavings)}% {t('sui token totali e', 'on total tokens and')}{' '}
          {fmt(criteria.minTimeSavings)}% {t('sul tempo attivo.', 'on active time.')}
        </p>
        <p>
          {t(
            'H10 deve superare H1 e il controllo a 200 token. Le domande sono già note. Una conferma richiederà un campione indipendente.',
            'H10 must outperform H1 and the 200-token control. These questions have been seen before. Confirmation requires an independent sample.',
          )}
        </p>
      </details>
    </section>
  )
}

export default function TestCatalog({ lang, index, data, h4 }) {
  const { t, fmt } = lang
  const lane = lanes[index]
  const panel = data?.panels[index]
  const title = laneLabels(t)
  const about = [
    t(
      '11 domande GPQA Extended estratte con seed 74112. Sono esclusi E1–E26, E29 e tutti i casi del gruppo esteso.',
      '11 GPQA Extended questions sampled with seed 74112. Excludes E1–E26, E29 and every long-panel case.',
    ),
    t(
      '20 casi GPQA Extended con esiti discordanti nei test precedenti. Il budget più ampio serve a verificare se i risultati reggono.',
      '20 GPQA Extended cases with previous disagreements. This panel tests whether differences persist at a larger budget.',
    ),
    t(
      'Problemi di calcolo e probabilità con soluzioni verificate per via numerica.',
      'Arithmetic and probability problems with independently calculated answers.',
    ),
    t(
      'Previsione dell’output di programmi Python 3. Il modello sceglie una delle quattro opzioni.',
      'Predict the output of Python 3 programs. The model picks one of four options.',
    ),
  ]
  return (
    <>
      <div className="uTestsNav">
        {lanes.map((l, i) => (
          <a
            key={l.name}
            aria-current={i === index ? 'page' : undefined}
            href={'#ultima/tests/' + l.name + t('/it', '/en')}
          >
            {title[i]} <span>{l.ids.length}</span>
          </a>
        ))}
        <a href={'#ultima/live' + t('/it', '/en')}>
          {t('Torna al live', 'Back to live')} <ArrowUpRight />
        </a>
      </div>
      <section className="panel uTestBoard">
        <div className="row">
          <h2>
            <BookOpen />
            {title[index]}
          </h2>
          <span>
            {fmt(lane.budget)} token{t('', 's')} · {lane.ids.length} × {arms.length} ={' '}
            {lane.ids.length * arms.length} {t('generazioni', 'generations')}
          </span>
        </div>
        <p>{about[index]}</p>
        <QuestionBrowser key={lane.name} lang={lang} index={index} panel={panel} />
        {index < 2 && (
          <p className="uSource">
            GPQA · © Irving David Rein ·{' '}
            <a href="https://github.com/idavidrein/gpqa/tree/56686c06f5e19865c153de0fdb11be3890014df7">
              {t('Fonte', 'Source')}
            </a>{' '}
            · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> ·{' '}
            {t(
              'Ordine mescolato e istruzione finale aggiunta.',
              'Shuffled order and added answer instruction.',
            )}
          </p>
        )}
      </section>
      <Protocol lang={lang} data={panel} lane={lane} h4={h4} />
    </>
  )
}
