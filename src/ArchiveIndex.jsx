import { ArrowRight, BookOpen, ChartColumn, FlaskConical, Search, Waves } from 'lucide-react'
import useTabPreference from './useTabPreference'
import census from '../benchmark/gpqa-archive-v1.json' with { type: 'json' }
import dayZero from '../benchmark/ud-day-zero-v1.json' with { type: 'json' }
import './archive-index.css'

function reportGroups(t) {
  return [
    {
      title: 'Qwen4 · Unsloth UD-IQ3_XXS',
      Icon: ChartColumn,
      entries: [
        ['home/ud-round-short/r' + dayZero.revision + '/ranking', t('GPQA · Breve · Giorno zero', 'GPQA · Short · Day Zero'), t('Metal 37/42 · risultati locali','Metal 37/42 · local results')],
        ['home/ud-round-long/r' + dayZero.revision + '/ranking', t('GPQA · Esteso · Giorno zero', 'GPQA · Long · Day Zero'), t('Metal 37/42 · risultati locali','Metal 37/42 · local results')],
        ['home/ud-round-short/r1', t('GPQA · Breve r1', 'GPQA · Short r1'), 'Metal 31/42 · Original · H16.1 · H16.5'],
        ['home/ud-round-long/r1', t('GPQA · Esteso r1', 'GPQA · Long r1'), t('Metal 31/42 · 9 versioni', 'Metal 31/42 · 9 versions')],
        ['home/decisions/gpqa', t('GPQA · Analisi precedenti', 'GPQA · Prior analyses'), t('Esiti abbinati e varianti storiche', 'Paired outcomes and historical variants')],
        ['home/ud-future-short', 'GPQA · Future', 'P112 / H39 · H39.1 · P119'],
        ['home/ud-gpqa', t('GPQA · Originale', 'GPQA · Original'), t('11 brevi e 20 estese · dati locali', '11 short and 20 long · local records')],
        ['home/ud-study', 'GPQA · H1 / H2 / H3', t('Primo confronto · 31 domande', 'First comparison · 31 questions')],
        ['home/ud-all', t('GPQA · Selezione di 7 varianti', 'GPQA · Seven selected variants'), 'H1–H3 · H16.2 · H16.3 · H29 · H37'],
        ['home/ud-tasks', t('Pilot · Matematica e coding', 'Pilot · Math and coding'), 'Terminal-Bench 4.1 · DeepSWE 1.1 · NL2Repo'],
        ['home/ud-tasks-128', 'Coq · Terminal-Bench 4.1', t('Budget 128K · contesto 16K', '128K budget · 16K context')],
      ],
    },
    {
      title: t('Ultima · Campagne precedenti', 'Ultima · Past campaigns'),
      Icon: ChartColumn,
      entries: [
        [
          'ultima/pilot',
          t('Pilota Originale · Interrotto', 'Original pilot · Stopped'),
          'Terminal-Bench 4.1 · DeepSWE 1.1 · NL2Repo · 4–16K',
        ],
        [
          'home/short',
          t('GPQA · Breve', 'GPQA · Short'),
          t('Risposte, ragionamento e classifica', 'Answers, reasoning and ranking'),
        ],
        [
          'home/long',
          t('GPQA · Esteso', 'GPQA · Long'),
          t('Risposte, ragionamento e classifica', 'Answers, reasoning and ranking'),
        ],
        ['home/screen', 'Screening', t('Criteri di ammissione', 'Admission criteria')],
        [
          'home/review',
          t('Selezione', 'Qualification'),
          t('Confronto storico GPQA', 'Historical GPQA comparison'),
        ],
      ],
    },
    {
      title: t('GPQA · Supplementi', 'GPQA · Supplements'),
      Icon: FlaskConical,
      entries: [
        ...[
          ['v1', 'H16.4 / H16.5'],
          ['v2', 'H31.2–H31.4'],
          ['v3', 'H38'],
        ].flatMap(([v, group]) =>
          ['short', 'long'].map((lane) => [
            'home/' + v + '-' + lane,
            group + ' · ' + (lane === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long')),
            t('Supplemento GPQA', 'GPQA supplement') + ' ' + v,
          ]),
        ),
      ],
    },
    {
      title: t('Confronti e piloti', 'Comparisons and pilots'),
      Icon: ChartColumn,
      entries: [
        [
          'ultima',
          'Ultima · GPQA',
          t('Breve, Esteso, supplementi e strumenti', 'Short, Long, supplements and tools'),
        ],
        [
          'pilot',
          t('H10 · Pilota', 'H10 · Pilot'),
          t('Matematica e Python · 80 generazioni', 'Math and Python · 80 generations'),
        ],
        [
          'h5-history',
          t('H5.2 e H5.3 · Confronto', 'H5.2 and H5.3 · Comparison'),
          t('Risposte GPQA e simulazione Q8', 'GPQA answers and Q8 simulation'),
        ],
        [
          'h52',
          t('H5.2 · Domanda per domanda', 'H5.2 · Question by question'),
          t('Previsioni e risposte · 6 versioni', 'Predictions and answers · 6 versions'),
        ],
        [
          'confirmation',
          t('H1, H2 e H3 · Conferma', 'H1, H2 and H3 · Confirmation'),
          t('GPQA Extended · 84 domande iniziali', 'GPQA Extended · 84 initial questions'),
        ],
      ],
    },
    {
      title: t('Calibrazioni e proiezioni', 'Calibration and projections'),
      Icon: Waves,
      entries: [
        [
          'dimensions',
          t('H5.1 · Terza direzione', 'H5.1 · Third direction'),
          t('Diamond 66 · 6 periodi', 'Diamond 66 · 6 periods'),
        ],
        [
          'spectral',
          t('H4 · Frequenze', 'H4 · Frequencies'),
          t('4 basi spettrali · 216 misure', '4 spectral bases · 216 observations'),
        ],
        [
          'selective',
          t('Interferenza selettiva', 'Selective interference'),
          t('Apertura e chiusura del ragionamento', 'Opening and closing the reasoning trace'),
        ],
        [
          'trajectories',
          t('Traiettorie del margine', 'Margin trajectories'),
          t('GPQA · Previsione su 360 fasi', 'GPQA · Forecast across 360 phases'),
        ],
      ],
    },
    {
      title: t('Test di riferimento', 'Reference tests'),
      Icon: FlaskConical,
      entries: [
        [
          'efficiency',
          t('Efficienza', 'Efficiency'),
          t('Qualità e costo · 1.024 token', 'Quality and cost · 1,024 tokens'),
        ],
        ['high', 'Reasoning · High', t('GPQA · 6 domande mirate', 'GPQA · 6 targeted questions')],
        [
          'margins',
          t('Margini su GPQA', 'GPQA margins'),
          t('Correzioni e regressioni', 'Corrections and regressions'),
        ],
        ['gpqa', 'GPQA Diamond', t('198 domande · Primo token', '198 questions · First token')],
        [
          'local',
          t('Test locale a 347°', 'Local test at 347°'),
          t('48 domande · Italiano e inglese', '48 questions · Italian and English'),
        ],
      ],
    },
  ]
}

const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim()

function Census({ ids, t }) {
  const short = t('Breve','Short'), long = t('Esteso','Long')
  const version = t('Versione','Version')
  const name = id => id === 'Original' ? t('Originale','Original') : id
  const pilot = census.placementComparison.filter(row => ids.includes(row.id))
  return <details className="archiveCensus panel">
    <summary>GPQA · {t('Prima del Giorno zero','Before Day Zero')} · {ids.length} {ids.length === 1 ? t('versione','version') : t('versioni','versions')}</summary>
    <p>{t('Risposte valutate al','Graded answers through')} {census.asOf}. {t(
      'Le ripetizioni contano solo se generate di nuovo. Il trattino indica una misura assente. Cerca un codice per filtrare.',
      'Only freshly generated repeats count. A dash means no measurement. Search by ID to filter.')}</p>
    {pilot.length > 0 && <>
      <div role="region" tabIndex={0} aria-label={t('Confronto Metal','Metal comparison')}>
        <table>
          <caption>{t('Esteso · 20 domande comuni a 31 e 37 strati','Long · 20 shared questions at 31 and 37 layers')}</caption>
          <thead><tr>{[version,'Metal',t('Corrette','Correct'),t('Errate','Wrong'),t('Invalide','Invalid'),t('Incomplete','Unfinished')]
            .map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{pilot.map(row => <tr key={row.id + row.layers}>
            <th scope="row">{name(row.id)}</th><td>{row.layers}/42</td><td>{row.correct}</td>
            <td>{row.wrong}</td><td>{row.invalid}</td><td>{row.unfinished}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p>{t('Il pilot a 37 strati resta separato. Nessun risultato entra nel nuovo giro.',
        'The 37-layer pilot stays separate. No previous results count toward the new round.')}</p>
    </>}
    <div role="region" tabIndex={0} aria-label={t('Copertura GPQA','GPQA coverage')}>
      <table>
        <caption>{t('Copertura per modello e profilo','Coverage by model and profile')}</caption>
        <thead><tr>{[version,'UD 31 · '+long,'UD 37 · '+long,'UD 31 · '+short,'Compact · '+short,'Compact · '+long]
          .map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{ids.map(id => <tr key={id}><th scope="row">{name(id)}</th>
          {['ud31Long','ud37Long','ud31Short','compactShort','compactLong'].map(key =>
            <td key={key}>{census.coverage[id][key] ?? '—'}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </details>
}

export default function ArchiveIndex({ english, children }) {
  const t = (it, en) => (english ? en : it)
  const [library, choose] = useTabPreference('archive.library', false, (v) => typeof v === 'boolean')
  const [query, search] = useTabPreference('archive.filter', '', (v) => typeof v === 'string')
  const groups = reportGroups(t)
  const total = groups.reduce((sum, group) => sum + group.entries.length, 0)
  const terms = normalize(query).split(/\s+/)
  const ids = Object.keys(census.coverage).filter(id =>
    terms.every(term => normalize('GPQA ' + id + (id === 'Original' ? ' Originale' : '')).includes(term)))
  const visible = groups
    .map(({ title, Icon, entries }) => ({
      title,
      Icon,
      entries: entries.filter((entry) => {
        const text = normalize([title, ...entry].join(' '))
        return terms.every((term) => text.includes(term))
      }),
    }))
    .filter((group) => group.entries.length)
  const placeholder = t('Cerca per ipotesi o test', 'Search by hypothesis or test')

  return (
    <div className="archiveIndex">
      <div className="headline">
        <h1>{t('Archivio', 'Archive')}</h1>
      </div>
      <div className="archiveBar">
        <div className="archiveSwitch" role="group" aria-label={t('Sezione archivio', 'Archive section')}>
          <button type="button" aria-pressed={!library} onClick={() => choose(false)}>
            <ChartColumn /> {t('Benchmark', 'Benchmarks')} <span>{total}</span>
          </button>
          <button type="button" aria-pressed={library} onClick={() => choose(true)}>
            <BookOpen /> {t('Voci del laboratorio', 'Lab entries')}
          </button>
        </div>
        {!library && (
          <label className="search">
            <Search />
            <input
              type="search"
              aria-label={placeholder}
              placeholder={placeholder}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        )}
      </div>
      {library ? (
        children
      ) : (
        <>
          <p className="archiveNote">
            {t(
              'Ogni campagna mantiene i propri risultati, separati dal piano in Home.',
              'Each campaign keeps its own results, separate from the plan in Home.',
            )}
          </p>
          {ids.length > 0 && <Census ids={ids} t={t} />}
          <div className="archiveGroups">
            {visible.map(({ title, Icon, entries }) => (
              <section key={title} className="panel">
                <h2>
                  <Icon />
                  {title}
                </h2>
                {entries.map(([id, name, description]) => (
                  <a
                    key={id}
                    href={
                      (id === 'ultima' ? '#ultima/live' : id.includes('/') ? '#' + id : '#archivio/' + id) +
                      t('/it', '/en')
                    }
                  >
                    <span>
                      {name}
                      <small>{description}</small>
                    </span>
                    <ArrowRight />
                  </a>
                ))}
              </section>
            ))}
          </div>
          {!visible.length && !ids.length && (
            <div className="archiveNone" role="status">
              {t('Nessun benchmark trovato.', 'No matching benchmarks.')}
              <button onClick={() => search('')}>{t('Mostra tutti', 'Show all')}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
