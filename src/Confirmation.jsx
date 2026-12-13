import { hint } from './UltimaTips.jsx'
import H5Probe from './H5Probe'
import { useRef, useEffect, useLayoutEffect } from 'react'
import { orders, blockSize, start } from '../benchmark/confirmation-plan.json'
import { ChevronDown, ChartNoAxesColumn, Grid2X2 } from 'lucide-react'
import useReport from './useReport'
import { compareQuestions, differs, phaseSelection } from './confirmationStats'
import useTabPreference from './useTabPreference'
import './confirmation.css'
import './ultima-cases.css'

const codes = ['correct', 'wrong', 'unfinished', 'invalid', 'pending']
const marks = ['✓', '×', '…', '!', '·']

export function locale(en, blend) {
  const t = (it, eng) => (en ? eng : it)
  const fmt = (v, d = 0) =>
    v.toLocaleString(t('it-IT', 'en-US'), { minimumFractionDigits: d, maximumFractionDigits: d })
  const names = [t('Originale', 'Original'), ...(blend ? ['H3'] : ['H1', 'H2'])]
  const labels = [
    t('Corretta', 'Correct'),
    t('Errata', 'Wrong'),
    t('Limite', 'Limit'),
    t('Formato', 'Format'),
    t('In attesa', 'Pending'),
  ]
  return { t, fmt, names, labels }
}

function Comparison({ lang, stats, count, audit }) {
  const { t, fmt, names } = lang
  const change = (v) => (
    <span className={v > 0 ? 'gain' : v < 0 ? 'decline' : ''}>
      {v > 0 ? '−' : v < 0 ? '+' : ''}
      {fmt(Math.abs(v), 1)}%
    </span>
  )
  const value = (label, fn, style = '') => (
    <tr className={style}>
      <th scope="row">{label}</th>
      {stats.map((s, i) => (
        <td key={i}>{count ? fn(s, i) : '—'}</td>
      ))}
    </tr>
  )
  return (
    <table className="cfCompare">
      <thead>
        <tr>
          <th scope="col">{t('Versione', 'Version')}</th>
          {names.map((name, i) => (
            <th key={name} scope="col">
              {name}
              <small>
                {
                  [
                    t('Invariata', 'Unchanged'),
                    name === 'H3' ? t('Miscela', 'Blend') : t('Interferenza', 'Interference'),
                    t('Amplificazione', 'Scaling'),
                  ][i]
                }
              </small>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {value(
          t('Corrette', 'Correct'),
          (s) => (
            <>
              {s.correct}
              <small> / {count}</small>
              <span className="cfStack">
                {codes.slice(0, 4).map((code) => (
                  <i key={code} className={code} style={{ width: (s[code] / count) * 100 + '%' }} />
                ))}
              </span>
            </>
          ),
          'cfScore',
        )}
        {value(t('Errate', 'Wrong'), (s) => (
          <span className={s.wrong ? 'decline' : ''}>{s.wrong}</span>
        ))}
        {value(t('Limite raggiunto', 'Token limit'), (s) => s.unfinished)}
        {value(t('Formato errato', 'Invalid format'), (s) => s.invalid)}
        {value(t('Errori corretti', 'Errors fixed'), (s, i) => (i ? s.fixes : '—'), 'cfRule')}
        {value(t('Nuove corrette¹', 'New correct¹'), (s, i) => (i ? s.deliveries : '—'))}
        {value(t('Corrette perse', 'Correct lost'), (s, i) =>
          i ? <span className={s.losses ? 'decline' : 'gain'}>{s.losses}</span> : '—',
        )}
        {value(
          t('Token medi totali', 'Total tokens per case'),
          (s, i) => (
            <>
              {fmt(s.tokens / count)}
              {i > 0 && change(s.tokenSavings)}
            </>
          ),
          'cfRule cfCost',
        )}
        {value(
          t('Di cui ragionamento', 'Of which reasoning'),
          (s, i) => (
            <>
              {fmt(s.reasoning / count)}
              {i > 0 && s.reasoningSavings != null && change(s.reasoningSavings)}
            </>
          ),
          'cfCost',
        )}
        {value(
          t('Tempo medio', 'Time per case'),
          (s, i) => (
            <>
              {fmt(s.ms / count / 1000, 1)} s{i > 0 && change(s.timeSavings)}
            </>
          ),
          'cfCost',
        )}
        {audit &&
          value(
            t('Soglie', 'Criteria'),
            (_, i) =>
              i ? (
                audit.arms[i].passed ? (
                  <span className="gain">{t('Superate', 'Met')}</span>
                ) : (
                  t('Fallite', 'Missed')
                )
              ) : (
                '—'
              ),
            'cfRule',
          )}
      </tbody>
    </table>
  )
}

function BlockOrder({ data, lang, selected, onLocate }) {
  const { t, names } = lang
  const live = data.active != null && data.status !== 'interrupted'
  const index = Math.floor((live ? data.item : (selected ?? start) - start) / blockSize)
  const first = index * blockSize + start
  return (
    <div className="cfOrder">
      <strong>
        {t('Blocco', 'Block')} {index + 1}/{orders.length} · E{first}–E{first + blockSize - 1}
      </strong>
      <div>
        {orders[index].split('').map((arm, i) => (
          <span key={arm}>
            {i > 0 && ' → '}
            <b className={live && Number(arm) === data.active ? 'gain' : ''}>{names[arm]}</b>
          </span>
        ))}
      </div>
      <span>{t('L’ordine ruota per bilanciare i tempi.', 'Order rotates to balance timing effects.')}</span>
      {live && (
        <button onClick={() => onLocate(data.ids[data.item])}>
          {t('Vai a', 'Go to')} E{data.ids[data.item]} ↗
        </button>
      )}
    </div>
  )
}

function QuestionDetail({ focus, prefix, lang, describe, inspector }) {
  const explain = (key, label) => (inspector ? hint(lang.t, key, label) : {})
  const { t, fmt, names } = lang
  const longest = Math.max(1, ...focus.rows.map((r) => r?.reasoning ?? 0))
  const signed = (n, d = 0) => (n < 0 ? '−' : n > 0 ? '+' : '') + fmt(Math.abs(n), d)
  const label = t('Token di ragionamento', 'Reasoning tokens')
  const deltaLabel = t('Δ vs originale', 'Δ vs original')
  return (
    <div className="cfInspect" aria-live="polite">
      <div className="cfLine cfLabels">
        <strong>
          {prefix}
          {focus.id}
        </strong>
        <span {...explain('answer', t('Risposta', 'Answer'))}>{t('Risposta', 'Answer')}</span>
        <span {...explain('reasoning', label)}>{label}</span>
        <span {...explain('delta', deltaLabel)}>{deltaLabel}</span>
        <span {...explain('tokens', t('Token totali', 'Total tokens'))}>
          {t('Token totali', 'Total tokens')}
        </span>
        <span {...explain('ms', t('Tempo', 'Time'))}>{t('Tempo', 'Time')}</span>
      </div>
      {focus.rows.map((r, i) => {
        const delta = focus.deltas[i]
        return (
          <div className="cfLine cfEntry" key={names[i]}>
            <strong {...explain(i ? names[i] : 'Original', names[i])}>{names[i]}</strong>
            <span className={'cfAnswer ' + (r?.status ?? 'pending')} title={describe(r)}>
              {describe(r)}
            </span>
            <div className="cfReason">
              <small {...explain('reasoning', label)}>{label}</small>
              <span className="cfTrack">
                <span style={{ width: (100 * (r?.reasoning ?? 0)) / longest + '%' }} />
              </span>
              {r ? fmt(r.reasoning) : '—'}
            </div>
            <div className="cfDelta">
              <small {...explain('delta', deltaLabel)}>{deltaLabel}</small>
              {delta ? (
                <span
                  className={
                    r.status === 'correct' && delta.tokens < 0
                      ? 'gain'
                      : focus.rows[0]?.status === 'correct' && r.status !== 'correct'
                        ? 'decline'
                        : ''
                  }
                >
                  {signed(delta.tokens)}
                  {delta.percent != null && <span> ({signed(delta.percent, 1)}%)</span>}
                </span>
              ) : (
                '—'
              )}
            </div>
            <span className="cfEmitted">
              {r ? fmt(r.emitted) : '—'}
              <small {...explain('tokens', t('Token totali', 'Total tokens'))}> {t('totali', 'total')}</small>
            </span>
            <span className="cfElapsed">{r ? fmt(r.ms / 1000, 1) + ' s' : '—'}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Cases({
  cases,
  lang,
  prefix,
  primary,
  scope,
  followId,
  latestId,
  renderExtra,
  calibration = [],
  inspector,
}) {
  const { t, fmt, names, labels } = lang
  const [filter, setFilter] = useTabPreference(scope + '.filter', 'all', (key) =>
    ['all', 'different', 'changedReasoning', 'gain', 'loss'].includes(key),
  )
  const [pinned, setId] = useTabPreference(scope + '.question', null, Number.isInteger)
  const id = pinned ?? (filter === 'all' ? followId : null)
  const grid = useRef(null)
  const pair = useRef(null)
  const following = pinned == null && filter === 'all' && followId != null
  const active = following ? inspector?.active : null
  useLayoutEffect(() => {
    // Keep the live version in view without scrolling the page or fighting manual exploration.
    const surface = pair.current
    if (!surface || active == null || active < 0) return
    const label = surface.querySelector('.cfNames')?.children[active]
    if (!label) return
    function reveal(scroller, target) {
      const row = target.getBoundingClientRect()
      const frame = scroller.getBoundingClientRect()
      if (row.bottom > frame.bottom || row.top < frame.top + 34)
        scroller.scrollTop += row.top - frame.top - frame.height / 2
    }
    if (surface.scrollHeight > surface.clientHeight) reveal(surface, label)
    else {
      reveal(label.closest('.cfGrid'), label)
      const details = surface.querySelector('.cfInspect')
      if (details) reveal(details, details.children[active + 1])
    }
  }, [active, inspector?.activeName])
  useLayoutEffect(() => {
    const rail = inspector ? grid.current?.closest('.cfGrid') : grid.current
    if (!rail) return
    if (!id) {
      rail.scrollLeft = 0
      return
    }
    const selected = rail.querySelector('[aria-pressed=true]')
    if (!selected) return
    const box = selected.getBoundingClientRect()
    const frame = rail.getBoundingClientRect()
    const inset = rail.querySelector('.cfNames')?.clientWidth ?? 0
    if (box.left < frame.left + inset || box.right > frame.right)
      rail.scrollLeft += box.left - frame.left - frame.width / 2 + box.width / 2
  }, [filter, id])
  function locate(target) {
    setFilter('all')
    setId(target)
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector('[aria-pressed=true]')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' }),
    )
  }
  const list = cases.filter((q) => filter === 'all' || q[filter])
  const focus =
    list.find((q) => q.id === id) ??
    (filter === 'changedReasoning' ? list[0] : list.find((q) => q.different)) ??
    list.find((q) => q.rows.some(Boolean)) ??
    (inspector ? list[0] : null)
  const status = (r) => codes.indexOf(r?.status ?? 'pending')
  const describe = (r) =>
    labels[status(r)] +
    (r?.choice != null
      ? ' · ' + 'ABCD'[r.choice]
      : r?.closeCount > 1
        ? ' · ' + r.closeCount + t(' chiusure', ' closes')
        : '')
  return (
    <section className={'panel cfMatrix' + (inspector ? ' ucPanel' : '')}>
      <div className="row">
        <h2>
          <Grid2X2 />
          {t('Domanda per domanda', 'Question by question')}
        </h2>
        <div className="categories">
          {Object.entries({
            all: t('Tutte', 'All'),
            different: t('Esiti diversi', 'Answer changes'),
            changedReasoning: t('Δ ragionamento', 'Δ reasoning'),
            gain: t('Guadagni', 'Gains'),
            loss: t('Perdite', 'Losses'),
          }).map(([key, title]) => (
            <button
              key={key}
              {...(inspector && hint(t, key, title, false))}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key)
                setId(null)
              }}
            >
              {title} {key === 'all' ? cases.length : cases.filter((q) => q[key]).length}
            </button>
          ))}
        </div>
      </div>
      {inspector ? (
        <p className="ucHint">
          {t(
            'Seleziona una colonna per confrontare i token di ragionamento con l’originale.',
            'Select a column to compare reasoning tokens with Original.',
          )}
        </p>
      ) : (
        <p>
          {t(
            'Seleziona una colonna. Δ ragionamento indica quanti token in più o in meno precedono la risposta.',
            'Select a question column. Δ reasoning shows how many more or fewer tokens came before the answer.',
          )}
        </p>
      )}
      <div className={inspector ? 'ucTools' : undefined}>
        {followId != null && (
          <div className="categories h52Links">
            <button
              aria-pressed={pinned == null && filter === 'all'}
              onClick={() => {
                setFilter('all')
                setId(null)
              }}
            >
              {t('Segui', 'Follow')} {prefix}
              {followId}
            </button>
            {latestId != null && (
              <button aria-pressed={pinned === latestId} onClick={() => locate(latestId)}>
                {t('Ultima previsione', 'Latest forecast')} {prefix}
                {latestId}
              </button>
            )}
          </div>
        )}
        {primary && <BlockOrder data={primary} lang={lang} selected={focus?.id} onLocate={locate} />}
        <div className="cfKey">
          {codes.map((code, i) => (
            <span key={code} {...(inspector && hint(t, code, labels[i]))}>
              <b className={code}>{marks[i]}</b>
              {labels[i]}
            </span>
          ))}
        </div>
        {inspector?.toggle}
      </div>
      {list.length ? (
        <div ref={pair} className={inspector ? 'ucPair' : undefined} data-wide={list.length > 12}>
          <div className="cfGrid">
            <div className="cfNames" data-label={t('Versione', 'Version')}>
              {names.map((name, i) => (
                <span
                  key={name}
                  {...(inspector && hint(t, i ? name : 'Original', name))}
                  className={inspector?.active === i ? 'ucActive' : undefined}
                >
                  {name}
                </span>
              ))}
            </div>
            <div className="cfScroll" ref={grid}>
              {list.map((q) => (
                <button
                  key={q.id}
                  className={
                    primary && filter === 'all' && q.id > start && (q.id - start) % blockSize === 0
                      ? 'cfDivider'
                      : ''
                  }
                  aria-pressed={focus?.id === q.id}
                  onClick={() => setId(q.id)}
                  title={
                    prefix + q.id + (calibration.includes(q.id) ? t(' · Calibrazione', ' · Calibration') : '')
                  }
                  aria-label={
                    prefix + q.id + ' · ' + q.rows.map((r, i) => names[i] + ' ' + describe(r)).join(', ')
                  }
                >
                  {q.rows.map((r, i) => (
                    <b
                      key={i}
                      className={codes[status(r)]}
                      title={inspector ? prefix + q.id + ' · ' + names[i] + ' · ' + describe(r) : undefined}
                    >
                      {marks[status(r)]}
                    </b>
                  ))}
                  <small>
                    {q.id}
                    {calibration.includes(q.id) ? '*' : ''}
                  </small>
                </button>
              ))}
            </div>
          </div>
          {inspector && focus && (
            <QuestionDetail
              inspector={inspector}
              focus={focus}
              prefix={prefix}
              lang={lang}
              describe={describe}
            />
          )}
        </div>
      ) : (
        <p>{t('Nessuna domanda in questo gruppo.', 'No questions in this group.')}</p>
      )}
      {focus && calibration.includes(focus.id) && (
        <p className="rNote">
          {t(
            'Calibrazione H7.1 · Esclusa dai punteggi per tutte le versioni.',
            'H7.1 calibration · Excluded from scores for all versions.',
          )}
        </p>
      )}
      {!inspector && focus && (
        <QuestionDetail focus={focus} prefix={prefix} lang={lang} describe={describe} />
      )}
      {focus && renderExtra?.(focus)}
    </section>
  )
}

function Criteria({ lang, audit, primary }) {
  const { t, fmt, names } = lang
  return (
    <details className="panel protocol cfCriteria">
      <summary>
        {t('Come valutiamo il risultato', 'How we judge the result')}
        <ChevronDown />
      </summary>
      {primary && (
        <p>
          {t(
            'Per superare il test servono almeno il 15% di token e il 10% di tempo in meno, conservando tutte le risposte corrette. Il limite inferiore dell’intervallo al 95% sul risparmio di token deve superare lo zero.',
            'Passing requires at least 15% fewer tokens and 10% less time, retaining every correct answer. The lower bound of the 95% interval for token savings must exceed zero.',
          )}
        </p>
      )}
      {audit && (
        <p>
          {t(
            'Risparmio di token · intervallo al 95% su 20.000 ricampionamenti delle stesse domande',
            'Token savings · 95% interval over 20,000 paired resamples',
          )}
          {audit.arms.slice(1).map((a, i) => (
            <strong key={i}>
              {' '}
              · {names[i + 1]} {a.tokenCI.map((v) => fmt(v, 1) + '%').join(' → ')}
            </strong>
          ))}
        </p>
      )}
      <p>
        {t(
          'Cambiamo solo i pesi che segnalano la fine del ragionamento. H1 combina chiusura e apertura. H2 amplifica la sola chiusura fino alla stessa norma.',
          'Only the weights that signal the end of reasoning change. H1 mixes closing and opening. H2 scales closing alone to the same norm.',
        )}
      </p>
      <p>
        {t(
          'Stesso prompt inglese, scelta del token più probabile. Conta solo una lettera A–D dopo la chiusura, con fine naturale del messaggio. Il tempo include lettura e generazione, escluso l’avvio.',
          'Identical English prompts, greedy decoding. Only one A–D letter after reasoning ends with a natural message end counts. Time includes prompt processing and generation, excluding startup.',
        )}
      </p>
    </details>
  )
}
function Board({ data, lang, stage, audit }) {
  const { t, fmt, names } = lang
  const { cases, stats, count, done } = compareQuestions(data)
  const total = data.n * names.length
  const complete = data.status === 'complete'
  const prefix = stage === 2 ? 'T' : 'E'
  const winners = audit?.arms.flatMap((a, i) => (a.passed ? [names[i]] : []))
  const repeated = cases.filter((q) => q.ready && q.rows[2]?.closeCount > 1).length
  const blend = stage === 3
  const verdict = winners?.length
    ? winners.join(' + ') + t(' · Soglie superate', ' · Criteria met')
    : audit
      ? blend
        ? t('H3 non supera tutte le soglie', 'H3 misses at least one criterion')
        : t('Nessuna versione supera tutte le soglie', 'Neither edit meets all criteria')
      : complete
        ? t('Confronto completato', 'Comparison complete')
        : !count
          ? t('In attesa del primo confronto', 'Waiting for the first match')
          : t('Risultati parziali', 'Partial results')
  if (!total) return <p>{t('Le risposte coincidono su tutte le domande.', 'All answers agree.')}</p>
  return (
    <>
      <section className="panel cfBoard">
        <div className="row">
          <div>
            <div className="cfKicker">
              {stage === 2 ? t('Test locale', 'Local test') : 'GPQA Extended'} · EN · High ·{' '}
              {fmt(data.budget)} token{t('', 's')}
            </div>
            <h2>{verdict}</h2>
          </div>
          <div className="cfLive">
            <strong>
              {count} / {data.n}
            </strong>{' '}
            {t('domande confrontate', 'matched questions')}
            <progress value={done} max={total} aria-label={t('Generazioni', 'Generations')} />
            <small>
              {done}/{total} {t('generazioni', 'generations')}
              {data.status === 'interrupted'
                ? t(' · Interrotto', ' · Interrupted')
                : data.active != null
                  ? ' · ' +
                    names[data.active] +
                    ' · ' +
                    prefix +
                    data.ids[data.item] +
                    ' · ' +
                    fmt(data.generated) +
                    ' token' +
                    t('', 's')
                  : ''}
            </small>
          </div>
        </div>
        <p className="cfGuide">
          {stage === 0
            ? complete
              ? t(
                  `H1 e H2 danno lo stesso esito su ${cases.filter((q) => !differs(q.rows.slice(1))).length} domande su ${count}. Con H2 le errate passano da ${stats[0].wrong} a ${stats[2].wrong}.`,
                  `H1 and H2 agree on ${cases.filter((q) => !differs(q.rows.slice(1))).length} of ${count} questions. With H2, wrong answers rise from ${stats[0].wrong} to ${stats[2].wrong}.`,
                )
              : t(
                  'Confrontiamo solo le domande completate da tutte e tre le versioni.',
                  'Only questions completed by all three versions enter the comparison.',
                )
            : stage === 1
              ? complete && stats[2].invalid
                ? t(
                    `Solo i ${count} casi discordanti. In ${repeated} dei ${stats[2].invalid} errori di formato di H2 il modello chiude il ragionamento più volte.`,
                    `Only the ${count} disagreements. H2 closes reasoning multiple times in ${repeated} of its ${stats[2].invalid} format failures.`,
                  )
                : t(
                    'Solo le domande con esiti diversi nel primo test. Il limite è quattro volte più alto.',
                    'Only questions with differing outcomes in the first test. The token limit is four times higher.',
                  )
              : stage === 2
                ? t(
                    'Esercizi locali di matematica e programmazione. Test esplorativo separato.',
                    'Local math and programming exercises. Separate exploratory test.',
                  )
                : t(
                    'Prova esplorativa su E69–E96. H3 combina metà H1 e metà H2. Richiediamo anche zero errori di formato.',
                    'Exploratory test on E69–E96. H3 blends equal parts H1 and H2. We also require zero format failures.',
                  )}
        </p>
        <Comparison lang={lang} count={count} stats={stats} audit={audit} />
        <div className="cfNotes">
          <p>{t('¹ Prima senza una risposta valida.', '¹ Previously without a valid answer.')}</p>
          <p>
            {t(
              'Le percentuali indicano la variazione rispetto all’originale.',
              'Percentages show change from the original.',
            )}
          </p>
        </div>
      </section>
      <Cases scope={stage} cases={cases} lang={lang} prefix={prefix} primary={stage === 0 ? data : null} />
      <Criteria lang={lang} audit={audit} primary={stage === 0 || blend} />
    </>
  )
}

export default function Confirmation({ english }) {
  const validStage = (v) => Number.isInteger(v) && v >= 0 && v < 4
  const [pinned, pin] = useTabPreference('pinned', null, validStage)
  const [last, remember] = useTabPreference('last', 0, validStage)
  const reports = [
    useReport('/confirmation.json', 5000),
    useReport('/confirmation-long.json', 5000),
    useReport('/confirmation-transfer.json', 5000),
    useReport('/confirmation-blend.json', 5000),
  ]
  const statuses = reports.map(([report]) => report?.status)
  const { stage, running } = phaseSelection(statuses, pinned, last)
  const lang = locale(english, stage === 3)
  const { t } = lang
  useEffect(() => {
    if (running >= 0 && last !== running) remember(running)
  }, [running, last, remember])
  const [data, failed] = reports[stage]
  const primaryAudit = useReport('/confirmation-audit.json', 5000)
  const blendAudit = useReport('/confirmation-blend-audit.json', 5000)
  const [audit, auditFailed] = stage === 3 ? blendAudit : primaryAudit
  const ready = data?.arms.length > 0
  const verified =
    (stage === 0 || stage === 3) &&
    data?.status === 'complete' &&
    audit?.status === 'complete' &&
    audit.plan === data.plan
      ? audit
      : null
  const titles = [
    t('01 · Conferma', '01 · Confirmation'),
    t('02 · Più tempo', '02 · Longer reasoning'),
    t('03 · Altri compiti', '03 · Other tasks'),
    t('04 · Miscela H3', '04 · H3 blend'),
  ]
  return (
    <div className="benchmark confirmation">
      <div className="headline">
        <div>
          <h1>
            {t(
              'Qwen4 può rispondere prima senza perdere risposte corrette?',
              'Can Qwen4 answer faster without losing correct answers?',
            )}
          </h1>
          <p>
            {t(
              'Qwen4-35B-A3B Compact · Obiettivo −15% di token, −10% di tempo e zero risposte corrette perse.',
              'Qwen4-35B-A3B Compact · Target 15% fewer tokens, 10% less time and no correct answers lost.',
            )}
          </p>
        </div>
      </div>
      <div className="categories cfPhases">
        <button
          aria-pressed={pinned === null}
          onClick={() => pin(null)}
          title={t('Seleziona automaticamente la fase in corso', 'Automatically select the running stage')}
        >
          {t('Segui live', 'Follow live')}
        </button>
        {titles.map((title, i) => (
          <button key={i} aria-pressed={i === stage} onClick={() => pin(i)}>
            {title}
            {statuses[i] === 'paused' && <small>{t('Pausa', 'Paused')}</small>}
            {running === i && <i aria-label={t('In corso', 'Running')} />}
          </button>
        ))}
        <a className="link cfSide" href={'#archivio/spectral' + (english ? '/en' : '/it')}>
          {t('H4 · Spettro', 'H4 · Spectrum')} ↗
        </a>
        <a className="link cfProjection" href={'#archivio/dimensions' + (english ? '/en' : '/it')}>
          {t('H5 · Dimensioni', 'H5 · Dimensions')} ↗
        </a>
        <a className="link cfProjection" href={'#archivio/selective' + (english ? '/en' : '/it')}>
          {t('Ipotesi · Interferenza selettiva', 'Hypothesis · Selective interference')} ↗
        </a>
      </div>
      <H5Probe lang={lang} compact />
      {(failed || ((stage === 0 || stage === 3) && auditFailed)) && (
        <p role="alert">
          {t(
            'Aggiornamento non disponibile. Riprovo tra 5 secondi.',
            'Update unavailable. Retrying in 5 seconds.',
          )}
        </p>
      )}
      {ready ? (
        <Board key={stage} data={data} stage={stage} lang={lang} audit={verified} />
      ) : (
        <section className="panel">
          <h2>
            <ChartNoAxesColumn />
            {!data
              ? t('Caricamento…', 'Loading…')
              : data.status === 'paused'
                ? t('In pausa · Nessuna generazione', 'Paused · No generations')
                : t('In coda', 'Queued')}
          </h2>
          <p className="cfGuide">
            {stage === 1
              ? t(
                  'Ripetiamo le domande con esiti diversi fino a 4.096 token per capire se il vantaggio resiste.',
                  'We retest disagreements with up to 4,096 tokens to see if gains persist.',
                )
              : stage === 2
                ? t(
                    'Proviamo gli stessi pesi su nuovi esercizi di matematica e programmazione in inglese.',
                    'We test the same weights on new math and programming tasks in English.',
                  )
                : stage === 3
                  ? t(
                      'H3 combina in parti uguali H1 e H2. Ripetiamo anche l’originale sulle 28 domande finali.',
                      'H3 blends equal parts H1 and H2. We also rerun the original on the final 28 questions.',
                    )
                  : ''}
          </p>
        </section>
      )}
    </div>
  )
}
