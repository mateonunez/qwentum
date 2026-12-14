import { useState, useLayoutEffect, useRef } from 'react'
import { AudioLines, ChevronDown, ChevronUp, Radio } from 'lucide-react'
import { Dial } from '../ReasoningLive'
import { transferNames } from '../transfer.js'
import { duration } from '../unifiedView.js'
import { attempt } from './budgetResults'
import useLocal from './useLocal'

function Turns({ row, stored, lang: { t, fmt } }) {
  const [index, select] = useState(null)
  const live = row.phase === 'generating'
  const data = stored?.data
  const turns =
    Array.isArray(data) &&
    data.length === row.turns &&
    data.reduce((n, r) => n + r.emitted, 0) === row.generated
      ? data
      : null
  const actions = {
    run: t('Strumento', 'Tool call'),
    submit: t('Consegna', 'Submission'),
    invalid: t('Formato errato', 'Invalid action'),
    limit: t('Limite token', 'Token limit'),
  }
  const label = (r, i) =>
    [
      t('Turno ', 'Turn ') + (i + 1),
      r.active ? t('In corso', 'In progress') : actions[r.action],
      fmt(r.emitted) + ' tok',
      r.reasoning != null && fmt(r.reasoning) + t(' di ragionamento', ' reasoning'),
    ]
      .filter(Boolean)
      .join(' · ')
  const selected = index ?? turns?.length - 1
  const chart = useRef(null)
  useLayoutEffect(() => {
    if (chart.current && index === null) chart.current.scrollLeft = chart.current.scrollWidth
  }, [index, turns?.length])
  const max = turns && Math.max(1, ...turns.map((r) => r.emitted))
  return (
    <div className="bpTurns">
      <div className="bpTurnStats">
        <span>
          {t('Ragionamento', 'Reasoning')}{' '}
          <b>
            {row.reasoning != null
              ? fmt(row.reasoning) + ' tok'
              : t('a fine generazione', 'after generation')}
          </b>
        </span>
        <span>
          {t('Turni', 'Turns')} <b>{row.turns ?? '—'}</b>
        </span>
        <span>
          {t('Attivo', 'Active')} <b>{duration(row.active)}</b>
        </span>
        <span>
          <b>{row.active > 0 && Number.isFinite(row.generated) ? fmt(row.generated / row.active, 1) : '—'}</b>{' '}
          tok/s
        </span>
        {Number.isFinite(row.wall) && (
          <span>
            {t('Totale', 'Elapsed')} <b>{duration(row.wall)}</b>
          </span>
        )}
      </div>
      {turns?.length ? (
        <>
          <div
            ref={chart}
            className="bpTrace"
            role="group"
            aria-label={t('Token generati per turno', 'Generated tokens by turn')}
          >
            {turns.map((r, i) => {
              const description = label(r, i)
              return (
                <button
                  key={i}
                  aria-pressed={i === selected}
                  aria-label={description}
                  data-u-preview=""
                  data-u-tip={t('Turno ', 'Turn ') + (i + 1)}
                  aria-description={description.split(' · ').slice(1).join(' · ')}
                  onClick={() => select(index === i || i === turns.length - 1 ? null : i)}
                >
                  <span
                    style={{ height: (r.emitted ? Math.max(4, (100 * r.emitted) / max) : 0) + '%' }}
                    className={r.active ? 'bpEmitting' : ''}
                  >
                    {r.reasoning != null && (
                      <span
                        className="bpThought"
                        style={{ height: (100 * r.reasoning) / (r.emitted || 1) + '%' }}
                      />
                    )}
                  </span>
                  <small>{i + 1}</small>
                </button>
              )
            })}
          </div>
          <div className="bpTurnCaption">
            <b>{turns[selected] && label(turns[selected], selected)}</b>
            <span>
              {live
                ? t('Token generati per turno', 'Generated tokens per turn')
                : t('Viola · Ragionamento', 'Purple · Reasoning')}
            </span>
          </div>
        </>
      ) : (
        <span>
          {row.turns && stored
            ? t('Dettaglio turni non disponibile', 'Turn details unavailable')
            : t('In attesa dei dati per turno…', 'Waiting for turn data…')}
        </span>
      )}
      <small>
        {live &&
          t(
            'I contatori avanzano ogni 128 token e a inizio turno. ',
            'Counters update every 128 tokens and at the start of each turn. ',
          )}
        {t('Il pilot non salva il testo del ragionamento.', 'This pilot does not save reasoning text.')}
      </small>
    </div>
  )
}

export default function PilotReasoning({ feed, lang, selected, follow, pinned, labels, open, toggle }) {
  const { t, fmt } = lang
  const { row: report, state, reason } = attempt(feed, selected)
  const live = state === 'running'
  const { id, cap, suite } = selected
  const archived = reason === 'infrastructure'
  const history = useLocal(
    open && !live && (report?.turns > 0 || archived) ? ['original-turns', suite, id, cap].join('/') : null,
    [state, report?.phase, report?.turns, report?.generated].join('/'),
  )
  const stored = live ? { data: report.turnData } : history
  const saved = archived && Array.isArray(stored?.data) && stored.data.length > 0 ? stored.data : null
  const row =
    report ??
    (saved && {
      turns: saved.length,
      generated: saved.reduce((n, r) => n + r.emitted, 0),
      reasoning: saved.reduce((n, r) => n + r.reasoning, 0),
    })
  const emitted = t('Token generati', 'Generated tokens')
  return (
    <section className="qLive bpReasoning">
      <header>
        <h2>
          <AudioLines />
          {live ? t('Ragionamento live', 'Live reasoning') : t('Ragionamento', 'Reasoning')}
        </h2>
        <span className={'qlStatus' + (live ? ' on' : '')}>
          <i />
          {live
            ? (labels[row.phase] ?? labels.running)
            : archived
              ? labels.held
              : row
                ? t('Storico', 'History')
                : labels[state]}
        </span>
        <div className="qlContext">
          <span>{t('Originale', 'Original')}</span>
          <b>
            {transferNames[suite]} · {id}
          </b>
          <span>{fmt(cap)} tok</span>
        </div>
        <div className="qlTools">
          {pinned && (
            <button className="qlResume" onClick={follow}>
              <Radio />
              {t('Segui live', 'Follow live')}
            </button>
          )}
          <button
            onClick={() => toggle(!open)}
            aria-expanded={open}
            aria-label={t('Mostra o nascondi il ragionamento', 'Toggle reasoning')}
          >
            {open ? <ChevronUp /> : <ChevronDown />}
          </button>
        </div>
      </header>
      {open && (
        <div className="qlBody">
          <div className="qlMeter">
            <Dial
              lang={lang}
              frame={row?.generated != null ? { count: row.generated, budget: cap } : null}
              label={emitted}
            />
            <span>{emitted}</span>
          </div>
          {row ? (
            <Turns stored={stored} key={[suite, id, cap].join('/')} row={row} lang={lang} />
          ) : (
            <div className="bpTurns">
              {labels[reason] ??
                (feed
                  ? t('In attesa della generazione.', 'Waiting for generation.')
                  : t('Servono i dati locali per consultare i turni.', 'Turn history requires local data.'))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
