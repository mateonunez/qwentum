import transfer from '../benchmark/transfer-v1.json'
import { pilotTasks, transferCount, transferGroups, transferNames } from './transfer.js'
import FinalPanel from './FinalPanel.jsx'
import TemporalPanel from './TemporalPanel.jsx'
import { useState, useEffect } from 'react'
import { ListChecks, BookOpen, ArrowUpRight, ChevronDown } from 'lucide-react'
import plan from '../benchmark/unified-plan.json'
import catalog from '../benchmark/unified-catalog.json'
import { laneLabels, questionPrefix, localRead } from './unifiedView'
import { longOrder } from './longExtension.js'
import FocusPlan from './FocusPlan.jsx'
import { families } from './unifiedGroups'
import { executionOrder, extendedShort, extensionMethods } from './shortExtension.js'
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

export function Prompt({ item, id, t, expected = catalog.plan }) {
  const [text, setText] = useState(item.prompt)
  const [error, setError] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (item.prompt || !import.meta.env.DEV) return
    const request = new AbortController()
    localRead('prompt/' + id, request.signal)
      .then((result) => {
        if (result.plan !== expected || !result.prompt) throw Error()
        if (!request.signal.aborted) setText(result.prompt)
      })
      .catch(() => {
        if (!request.signal.aborted) setError(true)
      })
    return () => request.abort()
  }, [id, item, attempt, expected])
  if (!text)
    return error || !import.meta.env.DEV ? (
      <div className="uAbsent">
        <p>
          {t(
            'Il testo è disponibile solo sul Mac con la copia locale del dataset.',
            'The prompt requires this Mac’s local dataset.',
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

function TransferCatalog({ lang, lane }) {
  const { t, fmt } = lang
  const groups = transferGroups[lane]
  const [group, choose] = useTabPreference('transfer.' + lane, groups[0], (v) => groups.includes(v))
  const { panels, independent, context } = transfer
  const bank = panels[group]
  const math = group === 'terminal'
  const repo = group === 'nl2repo'
  const titles = {
    terminal: t('Dimostrazioni formali', 'Formal proofs'),
    deepswe: t('Modifiche a progetti Python', 'Python repository changes'),
    nl2repo: t('Librerie Python da zero', 'Python libraries from scratch'),
  }
  const descriptions = {
    terminal: t(
      'Le 2 prove classificate Math su 66. Il verificatore controlla la dimostrazione in Coq o Lean.',
      'The 2 tasks tagged Math out of 66. A separate verifier checks the Coq or Lean proof.',
    ),
    deepswe: t(
      'Le 34 prove Python su 113. Il modello modifica un progetto esistente. I test valutano la modifica in un ambiente pulito.',
      'The 34 Python tasks out of 113. The model edits an existing project. Tests grade the patch in a clean environment.',
    ),
    nl2repo: t(
      '104 librerie da costruire a partire dalle specifiche. Misuriamo la quota di test superati per progetto e quanti progetti li superano tutti.',
      'Build 104 libraries from specifications. Measure the pass rate per project and how many pass every test.',
    ),
  }
  const requirements = {
    terminal: t(
      'Richiede Harbor e ambienti separati per agent e verifica.',
      'Requires Harbor and separate agent and verifier environments.',
    ),
    deepswe: t(
      'Richiede Pier > 0.3.0 e un ambiente di verifica separato.',
      'Requires Pier > 0.3.0 and a separate verifier.',
    ),
    nl2repo: t(
      'Richiede OpenHands e immagini di test Linux amd64.',
      'Requires OpenHands and Linux amd64 test images.',
    ),
  }
  return (
    <section className="panel uTestBoard uTransfer">
      <div className="row">
        <h2>
          <BookOpen />
          {titles[group]}
        </h2>
        <a className="uLink" href={'#ultima/pilot/' + group + t('/it', '/en')}>
          {t('Pilot Originale', 'Original pilot')} · {pilotTasks[group].length} {t('prove', 'tasks')}{' '}
          <ArrowUpRight />
        </a>
      </div>
      <div className="uTransferSets">
        {groups.map((key) => (
          <button
            type="button"
            disabled={groups.length === 1}
            key={key}
            aria-pressed={key === group}
            onClick={() => choose(key)}
          >
            {transferNames[key]} <b>{panels[key].tasks.length}</b>
          </button>
        ))}
        <a className="uLink" href={bank.source} target="_blank" rel="noreferrer">
          {t('Fonte dei test', 'Task source')} <ArrowUpRight />
        </a>
      </div>
      <p>{descriptions[group]}</p>
      <div className="uTransferNote">
        {requirements[group]}{' '}
        {repo
          ? t(
              'Con un contesto di 6.144 token nessuna specifica lascia spazio a 4.096 token di risposta. Serve una lettura a sezioni.',
              'In a 6,144-token context no specification leaves room for 4,096 output tokens. The agent needs to read in sections.',
            )
          : t(
              'Il primo prompt entra nel contesto locale. Restano da verificare strumenti e memoria.',
              'The first prompt fits locally. Tool use and memory still need validation.',
            )}
      </div>
      <TransferBrowser key={group} group={group} lang={lang} />
      <p className="uSource">
        <a href={transfer.qwen} target="_blank" rel="noreferrer">
          Qwen4-35B-A3B
        </a>{' '}
        ·{' '}
        <a href={transfer.chart} target="_blank" rel="noreferrer">
          {t('Grafico ufficiale', 'Official chart')}
        </a>{' '}
        ·{' '}
        {t(
          'I risultati di Compact saranno locali e separati per benchmark.',
          'Compact results will be local and reported separately for each benchmark.',
        )}
      </p>
      <details>
        <summary>{t('Come confronteremo le versioni', 'How we will compare versions')}</summary>
        <p>
          {t(
            'Stessi compiti e strumenti per ogni versione e Originale. Contiamo successi, regressioni, limiti raggiunti, token di ragionamento e totali, tempo attivo e tempo complessivo. Un errore di ambiente resta da verificare.',
            'Each version and Original get the same tasks and tools. Track solves, regressions, timeouts, reasoning and total tokens, active and elapsed time. Infrastructure failures remain unresolved.',
          )}
        </p>
      </details>
      {math && (
        <details>
          <summary>{t('Diagnostica separata · SmallMath', 'Separate diagnostic · SmallMath')}</summary>
          <p>
            {t(
              'MathArena ha valutato Qwen4 a sforzo basso. Questo controllo indipendente resta fuori dalla lane ufficiale.',
              'MathArena evaluated Qwen4 at low effort. This independent check stays outside the official suite.',
            )}{' '}
            {independent.counts.length} × 100 · High · {fmt(independent.output)}{' '}
            {t('token di risposta', 'output tokens')} · {fmt(context)} {t('di contesto', 'context')}
          </p>
          <p className="uSource">
            <a href="https://matharena.ai/smallmath/">MathArena</a> ·{' '}
            <a href={independent.source}>SmallMath · CC BY-NC-SA 4.0</a>
          </p>
        </details>
      )}
    </section>
  )
}

export function TransferBrowser({ group, lang, pilot = false, selectedId, onSelect }) {
  const { t, fmt } = lang
  const tasks = pilot ? pilotTasks[group] : transfer.panels[group].tasks
  const [query, search] = useState('')
  const [saved, save] = useTabPreference(
    (pilot ? 'pilot.task.' : 'transfer.task.') + group,
    tasks[0].id,
    (id) => tasks.some((task) => task.id === id),
  )
  const selected = selectedId ?? saved
  const select = onSelect ?? save
  const visible = tasks.filter((task) =>
    [task.id, task.title].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const item = visible.find((task) => task.id === selected) ?? visible[0]
  const label = t('Cerca una prova', 'Search tasks')
  return (
    <div className="uBrowser">
      <div className="uQuestions">
        {tasks.length > 2 && !pilot && (
          <input
            type="search"
            aria-label={label}
            placeholder={label}
            value={query}
            onChange={(event) => search(event.target.value)}
          />
        )}
        {visible.map((task) => (
          <button key={task.id} aria-pressed={task === item} onClick={() => select(task.id)}>
            {group === 'terminal' ? task.title : task.id}
            <small>{fmt(task.input)} tok</small>
          </button>
        ))}
      </div>
      <div className="uPreview">
        {item ? (
          <>
            <h3>{group === 'deepswe' ? item.title : item.id}</h3>
            <p>
              {t('Input iniziale', 'Initial input')} · {fmt(item.input)} {t('token', 'tokens')} ·{' '}
              {item.tests
                ? fmt(item.tests) + t(' test', ' tests')
                : item.ramMiB / 1024 +
                  ' GiB RAM · ' +
                  item.diskMiB / 1024 +
                  ' GiB ' +
                  t('disco', 'disk') +
                  ' · ' +
                  item.seconds / 3600 +
                  ' h max'}
            </p>
            <Prompt
              key={item.id}
              id={group + '-' + item.id}
              item={item}
              t={t}
              expected={transfer.promptDigest}
            />
          </>
        ) : (
          <p role="status">{t('Nessuna prova trovata.', 'No matching tasks.')}</p>
        )}
      </div>
    </div>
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
            {done ?? '—'}/{panel?.arms.length ?? arms.length} {t('versioni', 'versions')}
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

function Protocol({ lang, lane, h4, data, longChange }) {
  const { t, fmt } = lang
  const descriptions = Object.fromEntries(families(t).flatMap((g) => g.items))
  const names = data?.arms.map((a) => a.name) ?? arms
  const schedule = longOrder(longChange)
  const order = data?.focus ? data.focus.order.map(n => names.indexOf(n)) :
    lane.name === 'long'
      ? [...schedule.filter((i) => i < names.length), ...names.map((_, i) => i).slice(schedule.length)]
      : executionOrder(lane.order, names)
  if (names.length > arms.length) Object.assign(descriptions, extensionMethods(t))
  return (
    <section className="panel uProtocol">
      <h2>
        <ListChecks />
        {t('Protocollo', 'Protocol')}
      </h2>
      <FinalPanel panel={data} t={t} fmt={fmt} />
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
            {names.length} {t('versioni', 'versions')}
          </small>
        </summary>
        <p>
          {data?.focus ? t(
            'Le prime 22 versioni sono complete. Seguono le sette modifiche statiche, le cinque strategie H33 con replay condiviso e H36.',
            'The first 22 versions are complete. Seven static edits follow, then the five H33 policies with a shared replay and H36.',
          ) : t(
            'Ogni versione affronta tutte le domande nell’ordine indicato. Le cinque regole H33 condividono un replay per domanda, prima del gruppo finale H34.1, H36 e H37.',
            'Each version answers all listed questions in order. The five H33 policies share a replay per question before the last group of H34.1, H36 and H37.',
          )}
        </p>
        <ol key={lane.name}>
          {order.map((i) => (
            <li key={i}>
              <b>{i === 0 ? lang.names[0] : names[i]}</b>
              <span>{descriptions[names[i]]}</span>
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

export default function TestCatalog({ lang, index, data, h4, extra, temporal }) {
  const { t, fmt } = lang
  const lane = lanes[index]
  const panel = extra && index === 0 ? extendedShort(data.panels[0], extra) : data?.panels[index]
  const versions = panel?.arms.length ?? arms.length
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
            {title[i]} <span>{i < 2 ? l.ids.length : transferCount(l.name)}</span>
          </a>
        ))}
        <a href={'#ultima/live' + t('/it', '/en')}>
          {t('Torna al live', 'Back to live')} <ArrowUpRight />
        </a>
      </div>
      {index > 1 ? (
        <TransferCatalog key={lane.name} lang={lang} lane={lane.name} />
      ) : (
        <>
          <section className="panel uTestBoard">
            <div className="row">
              <h2>
                <BookOpen />
                {title[index]}
              </h2>
              <span>
                {fmt(lane.budget)} token{t('', 's')} · {lane.ids.length} × {versions} ={' '}
                {lane.ids.length * versions} {t('generazioni', 'generations')}
              </span>
            </div>
            <p>{about[index]}</p>
            <FocusPlan panel={panel} t={t} fmt={fmt} />
            {versions > arms.length && !panel?.focus && (
              <p>
                {t(
                  'Breve conserva tutte le 59 versioni. Il confronto con Esteso usa le 35 in comune su domande diverse.',
                  'Short retains all 59 versions. The comparison with Long uses the 35 shared versions on disjoint questions.',
                )}
              </p>
            )}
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
          <TemporalPanel temporal={temporal} lang={lang} index={index} tests />
          <Protocol lang={lang} data={panel} lane={lane} h4={h4} longChange={data?.longOrderChange} />
        </>
      )}
    </>
  )
}
