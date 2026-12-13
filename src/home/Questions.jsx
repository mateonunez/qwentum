import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, Check, Copy, Grid2X2, History, Maximize2, Search, X } from 'lucide-react'
import catalog from '../../benchmark/unified-catalog.json'
import { Prompt } from '../TestCatalog'
import { hint } from '../UltimaTips'
import { localRead } from '../unifiedView.js'
import { grade, marks, letter, rate, liveArm, active, countRows } from './model.js'

function useLocal(path, revision) {
  const [record, set] = useState(null)
  useEffect(() => {
    if (!path || !import.meta.env.DEV) return
    const req = new AbortController()
    localRead(path, req.signal)
      .then((data) => {
        if (!req.signal.aborted) set({ path, data })
      })
      .catch(() => {
        if (!req.signal.aborted) set({ path, error: true })
      })
    return () => req.abort()
  }, [path, revision])
  return record?.path === path ? record : null
}

function useAnswerKey(panel, q) {
  const answers = useLocal('answer-key')?.data
  const key = answers?.plan === catalog.plan ? answers.lanes[panel.name] : null
  return key?.budget === panel.budget ? key.choices[q] : '—'
}

function useTrace(panel, q, source, recorded) {
  const stored = useLocal(
    source?.sequence ? 'history/' + panel.name + '/' + q + '/' + source.sequence : null,
    recorded,
  )
  const frame = stored?.data
  const valid =
    frame?.done && frame.budget === panel.budget && frame.question === q && frame.lane === panel.name
  return { stored, frame: valid ? frame : null }
}

export function Verification({ decoder, panel, lang: { t, fmt, labels }, pick }) {
  const index = panel.item
  const q = panel.ids[index]
  const source = decoder.anchor.rows[index]
  const correct = useAnswerKey(panel, q)
  const { frame, stored } = useTrace(panel, q, source)
  const [open, toggle] = useState(true)
  const last = panel.ids.findLastIndex((_, i) => decoder.members.every((a) => a.rows[i]))
  return (
    <section className="hmPanel hmVerify">
      <div className="hmLine">
        <h2>
          <History />
          {t('Ragionamento di base', 'Baseline reasoning')} · H16.3 · E{q}
        </h2>
        <span>
          {labels[grade(source)]} {letter(source)} · {t('Corretta', 'Correct')} {correct} ·{' '}
          {fmt(source.reasoning)} tok
        </span>
        <button className="hmBtn" aria-expanded={open} onClick={() => toggle(!open)}>
          {open ? t('Riduci', 'Collapse') : t('Mostra', 'Show')}
        </button>
      </div>
      {open && (
        <div className="hmText" key={q} tabIndex={0}>
          {frame ? (
            <pre lang="en">{frame.text || t('Chiusura immediata.', 'Immediate stop.')}</pre>
          ) : !stored && import.meta.env.DEV ? (
            <p>{t('Cerco la sequenza…', 'Checking sequence…')}</p>
          ) : (
            <p>
              {t(
                'Traccia di base non registrata su questo dispositivo.',
                'Baseline trace unavailable on this device.',
              )}
            </p>
          )}
        </div>
      )}
      {last >= 0 && (
        <div className="hmDecisions">
          <span>
            {t('Ultimi esiti', 'Last graded')} · E{panel.ids[last]}
          </span>
          {decoder.members.map((a) => {
            const row = a.rows[last]
            return (
              <button key={a.name} className={'g' + grade(row)} onClick={() => pick(a.name, panel.ids[last])}>
                {a.name} · {letter({ choice: row.baseChoice })} → {letter(row)} {marks[grade(row)]}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

function Reader({
  panel,
  row,
  name,
  q,
  names,
  lang: { t, fmt, labels },
  board,
  pin,
  phase,
  baseline,
  phaseLabel,
  recorded,
}) {
  const [tab, setTab] = useState('trace')
  const [copied, copy] = useState(false)
  const modal = useRef()
  const [expanded, expand] = useState(false)
  const correct = useAnswerKey(panel, q)
  const item = catalog.lanes[panel.name]?.find((i) => i.id === q)
  const source = row ?? (phase === 'checking' || phase === 'replayed' ? baseline : null)
  const { frame, stored } = useTrace(panel, q, source, recorded)
  const base = panel.arms[0].rows[panel.ids.indexOf(q)]
  const delta = row && base && name !== 'Original' ? row.reasoning - base.reasoning : null
  const time = (ms) => (ms == null ? '—' : fmt(ms / 1000, 2) + ' s')
  const stats = [
    [t('Ragionamento', 'Reasoning'), row?.reasoning, 'reasoning'],
    [t('Token totali', 'Total tokens'), row?.emitted, 'tokens'],
    [t('Tempo totale', 'Elapsed'), time(row?.wallMs), 'elapsed'],
    [t('Tempo attivo', 'Active'), time(row?.ms), 'ms'],
    [t('Token/s', 'Tokens/s'), rate(row) == null ? '—' : fmt(rate(row), 1), 'throughput'],
    [t('Primo token', 'First token'), time(row?.firstMs), 'ttft'],
  ]
  const title = 'E' + q + ' · ' + name + ' · ' + names[name]
  const trace =
    tab === 'question' && item ? (
      <Prompt key={q} id={'E' + q} item={item} t={t} />
    ) : !source ? (
      <p>
        {phase
          ? t('La verifica segue la riproduzione di H16.3.', 'Verification follows H16.3 replay.')
          : t(
              'Il testo sarà disponibile dopo la generazione se acquisito in locale.',
              'A locally captured trace appears here once the answer is graded.',
            )}
      </p>
    ) : frame ? (
      <>
        {!row && (
          <small>
            {t('Riproduzione di H16.3 · esito H33 da verificare', 'H16.3 replay · H33 decision pending')}
          </small>
        )}
        {row && frame.arm !== name && (
          <small>
            {t('Stessa sequenza acquisita con', 'Identical sequence captured with')} {frame.arm}.
          </small>
        )}
        {row?.baseStatus && (
          <small>
            {t(
              'Solo generazione di base. Le verifiche aggiuntive sono incluse nelle metriche.',
              'Base generation only. Metrics include additional checks.',
            )}
          </small>
        )}
        <pre lang="en" key={source.sequence}>
          {frame.text || t('Chiusura immediata.', 'Immediate stop.')}
        </pre>
      </>
    ) : (
      <p>
        {!import.meta.env.DEV || stored?.error
          ? t('Storico disponibile solo sul server locale.', 'History requires the local dashboard server.')
          : !stored
            ? t('Cerco la sequenza…', 'Checking sequence…')
            : t(
                'Testo non registrato. Questa prova conserva metriche e impronta dei token.',
                'Text was not recorded. This run retains metrics and a token fingerprint.',
              )}
      </p>
    )
  async function share() {
    const url = new URL(location.href)
    url.hash = ['home', board, 'E' + q, name, t('it', 'en')].join('/')
    try {
      await navigator.clipboard.writeText(url.href)
      copy(true)
      setTimeout(() => copy(false), 1600)
    } catch {
      window.prompt(t('Copia collegamento', 'Copy link'), url.href)
    }
  }
  return (
    <section className="hmReader">
      <div className="hmLine">
        <strong>
          E{q} <span>· {item?.subject}</span>
        </strong>
        <button
          className="hmIcon"
          onClick={share}
          aria-label={t('Copia link alla risposta', 'Copy answer link')}
        >
          {copied ? <Check /> : <Copy />}
        </button>
      </div>
      <div className="hmName">
        <b {...hint(t, name, name)}>{name}</b>{' '}
        <a className="hmMethod" href={'#hypotheses/' + encodeURIComponent(name) + t('/it', '/en')}>
          {names[name]} <ArrowUpRight />
        </a>
      </div>
      <div className={'hmGrade g' + grade(row)}>
        <b>{phaseLabel || labels[grade(row)]}</b>
        <span>
          {t('Modello', 'Model')} <strong>{letter(row)}</strong>
        </span>
        <span>
          {t('Corretta', 'Correct')} <strong>{correct ?? '—'}</strong>
        </span>
      </div>
      {phase && (
        <div className="hmAnchor">
          {t('Base H16.3', 'H16.3 baseline')} · {labels[grade(baseline)]} {letter(baseline)} ·{' '}
          {fmt(baseline.reasoning)} tok
        </div>
      )}
      {row?.baseStatus && (
        <div className="hmAnchor">
          {t('Base', 'Base')} {letter({ choice: row.baseChoice })} → {name} {letter(row)} · {row.requests}{' '}
          {t('richieste extra', 'extra requests')} · +{fmt(row.extraTokens)} tok
        </div>
      )}
      <div className="hmStats">
        {stats.map(([label, value, key]) => (
          <div key={key}>
            <span {...hint(t, key, label)}>{label}</span>
            <strong>{typeof value === 'number' ? fmt(value) : (value ?? '—')}</strong>
          </div>
        ))}
      </div>
      {delta != null && (
        <div className="hmDelta">
          Δ {t('ragionamento vs Originale', 'reasoning vs Original')}{' '}
          <b>
            {delta > 0 ? '+' : ''}
            {fmt(delta)} {base.reasoning ? '(' + fmt((100 * delta) / base.reasoning, 1) + '%)' : ''}
          </b>
        </div>
      )}
      <div className="hmReadTabs">
        <button aria-pressed={tab === 'trace'} onClick={() => setTab('trace')}>
          <History />
          {t('Ragionamento', 'Reasoning')}
        </button>
        <button aria-pressed={tab === 'question'} onClick={() => setTab('question')}>
          <BookOpen />
          {t('Domanda', 'Question')}
        </button>
        <button
          className="hmIcon"
          aria-label={t('Espandi', 'Expand')}
          onClick={() => {
            pin()
            expand(true)
            modal.current.showModal()
          }}
        >
          <Maximize2 />
        </button>
      </div>
      <div className="hmText" key={title + tab} tabIndex={0}>
        {trace}
      </div>
      <dialog className="hmModal" ref={modal} onClose={() => expand(false)} aria-label={title}>
        <div className="hmLine">
          <strong>{title}</strong>
          <button className="hmIcon" aria-label={t('Chiudi', 'Close')} onClick={() => modal.current.close()}>
            <X />
          </button>
        </div>
        {expanded && <div className="hmText">{trace}</div>}
      </dialog>
    </section>
  )
}

export default function Questions({ lang, names, board, panel, selection, pick, follow, decoder }) {
  const { t, fmt, labels } = lang
  const [filter, filterBy] = useState('all')
  const [query, search] = useState('')
  const [showPending, toggle] = useState(false)
  const grid = useRef()
  const { name, q } = selection
  const pos = panel.ids.indexOf(q)
  const phaseNames = {
    playing: t('In riproduzione', 'Replaying'),
    checking: t('In verifica', 'Verifying'),
    replayed: t('Riprodotta', 'Replayed'),
    queued: t('In coda', 'Queued'),
  }
  const phase = decoder?.state(name, pos)
  useEffect(() => {
    if (selection.origin === 'ranking') {
      search('')
      filterBy('all')
    }
  }, [selection.origin, name, q])
  const selected = panel.arms.find((a) => a.name === name)
  const needle = query.trim().toLowerCase()
  const target = needle.match(/^[ei]?(\d+)$/)?.[1]
  const live = active(panel) ? liveArm(panel) : null
  const archive = useLocal('history/' + panel.name, countRows(panel) + '-' + (decoder?.replayed ?? 0))
  const keys = new Set(Array.isArray(archive?.data) ? archive.data : [])
  const saved = (a, i) => keys.has(panel.ids[i] + '-' + a?.rows[i]?.sequence)
  const matches = (a, i) => {
    if (filter === 'saved') return saved(a, i)
    const row = a.rows[i],
      base = panel.arms[0].rows[i]
    if (filter === 'all') return true
    if (!row || !base) return false
    if (filter === 'changed') return row.status !== base.status || row.choice !== base.choice
    if (filter === 'reason') return row.reasoning !== base.reasoning
    if (filter === 'gain') return row.status === 'correct' && base.status !== 'correct'
    if (filter === 'loss') return row.status !== 'correct' && base.status === 'correct'
  }
  const candidates = panel.arms.filter(
    (a) =>
      (a.name === name ||
        a.name === live ||
        decoder?.state(a.name, 0) ||
        showPending ||
        a.rows.some(Boolean) ||
        !!needle) &&
      (target || [a.name, names[a.name]].some((x) => x?.toLowerCase().includes(needle))),
  )
  const rows =
    filter === 'saved'
      ? candidates.filter((a) =>
          a.rows.some((_, i) => saved(a, i) && (!target || panel.ids[i] === Number(target))),
        )
      : candidates
  function selectFilter(id) {
    filterBy(id)
    if (id !== 'saved') return
    const a = candidates.find((a) =>
      a.rows.some((_, i) => saved(a, i) && (!target || panel.ids[i] === Number(target))),
    )
    if (!a || (candidates.includes(selected) && saved(selected, pos) && (!target || Number(target) === q)))
      return
    const index = a.rows.findIndex((_, i) => saved(a, i) && (!target || panel.ids[i] === Number(target)))
    pick(a.name, panel.ids[index])
  }
  const choices = [
    ['all', t('Tutte', 'All')],
    ['changed', t('Esito', 'Outcome Δ')],
    ['reason', t('Δ Ragionamento', 'Reasoning Δ')],
    ['gain', t('Guadagni', 'Gains')],
    ['loss', t('Perdite', 'Losses')],
  ]
  if (keys.size) choices.push(['saved', t('Salvati', 'Saved')])
  const columns = panel.ids
    .map((id, i) => ({ id, i }))
    .filter(({ id, i }) => (!target || Number(target) === id) && rows.some((a) => matches(a, i)))
  useEffect(() => {
    const sc = grid.current
    if (!sc) return
    function reveal() {
      const el = sc.querySelector('[aria-pressed=true]')
      if (!el) return
      const r = el.getBoundingClientRect(),
        box = sc.getBoundingClientRect()
      const tr = el.closest('tr')
      const rowHeight = tr.offsetHeight
      const header = sc.querySelector('thead').offsetHeight
      const sticky = tr.querySelector('th').offsetWidth
      if (r.top < box.top + header || r.bottom > box.bottom) {
        const half = Math.floor((sc.clientHeight - header) / (2 * rowHeight))
        sc.scrollTop = Math.max(0, tr.sectionRowIndex - half) * rowHeight
      }
      if (r.left < box.left + sticky || r.right > box.right)
        sc.scrollLeft += r.left - box.left - (sc.clientWidth + sticky - r.width) / 2
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(sc)
    reveal()
    return () => observer.disconnect()
  }, [name, q, query, filter, showPending, rows.length, columns.length])
  function move(e, y, x) {
    const shift = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]
    if (!shift) return
    e.preventDefault()
    const to = grid.current.querySelector('[data-cell="' + (y + shift[0]) + '-' + (x + shift[1]) + '"]')
    if (to) {
      to.focus()
      to.click()
    }
  }
  return (
    <section className="hmPanel hmQuestions" id="home-questions">
      <div className="hmLine">
        <h2>
          <Grid2X2 />
          {t('Domanda per domanda', 'Question by question')}
        </h2>
        <div className="hmPills hmFilters">
          {choices.map(([id, text]) => (
            <button key={id} onClick={() => selectFilter(id)} aria-pressed={id === filter}>
              {text}
            </button>
          ))}
        </div>
      </div>
      {decoder && (
        <div className="hmPhaseLine">
          <span>
            ↻ {t('Base riprodotta', 'Base replayed')} {decoder.replayed}/{panel.n}
          </span>
          <span>
            {decoder.verifying
              ? '◉ ' + t('Verifica in corso', 'Active check')
              : '▶ ' + t('Riproduzione in corso', 'Replaying')}
          </span>
          <span>
            {t('Esiti H33 definitivi', 'Graded H33 decisions')} · {decoder.graded * decoder.members.length}/
            {panel.n * decoder.members.length}
          </span>
        </div>
      )}
      <div className="hmSplit">
        <div className="hmMatrix">
          <div className="hmMatrixTools">
            <label className="hmSearch">
              <Search />
              <input
                type="search"
                aria-label={t('Cerca domanda o versione', 'Search question or version')}
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder={t('E33, H8 o nome…', 'E33, H8 or name…')}
              />
            </label>
            {live && (
              <button
                className="hmBtn"
                aria-pressed={!selection.pinned}
                onClick={() => {
                  search('')
                  filterBy('all')
                  follow()
                }}
              >
                {selection.pinned ? t('Segui', 'Follow') : t('Live', 'Live')}{' '}
                {panel.ids[panel.item] ? 'E' + panel.ids[panel.item] : 'live'}
              </button>
            )}
            <label className="hmCheck">
              <input type="checkbox" checked={showPending} onChange={(e) => toggle(e.target.checked)} />
              {t('Mostra in attesa', 'Include pending')}
            </label>
          </div>
          <div className="hmLegend">
            {labels.map((l, i) => (
              <span key={l}>
                <b className={'g' + i}>{marks[i]}</b>
                {l}
              </span>
            ))}
            {keys.size > 0 && (
              <span>
                <b className="hmKey">▪</b>
                {t('Testo salvato', 'Saved text')}
              </span>
            )}
          </div>
          <div className="hmScroll" ref={grid}>
            {columns.length ? (
              <table className="hmCells">
                <thead>
                  <tr>
                    <th>{t('Versione', 'Version')}</th>
                    {columns.map(({ id }) => (
                      <th key={id} className={id === q ? 'on' : ''}>
                        <button
                          onClick={() =>
                            pick(
                              filter === 'saved' && !saved(selected, i)
                                ? rows.find((a) => saved(a, i)).name
                                : name,
                              id,
                            )
                          }
                          aria-label={'E' + id}
                        >
                          {id}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a, y) => (
                    <tr key={a.name} className={a.name === name ? 'on' : ''}>
                      <th>
                        <button
                          {...hint(t, a.name, a.name + ' · ' + names[a.name], false)}
                          onClick={() =>
                            pick(
                              a.name,
                              filter === 'saved' && !saved(a, pos)
                                ? columns.find((c) => saved(a, c.i)).id
                                : q,
                            )
                          }
                        >
                          {a.name}
                        </button>
                      </th>
                      {columns.map(({ id, i }, x) => {
                        const r = a.rows[i],
                          g = grade(r),
                          on = a.name === name && id === q
                        const tip = 'E' + id + ' · ' + a.name + ' · ' + names[a.name]
                        const step = decoder?.state(a.name, i)
                        const details = step
                          ? phaseNames[step] +
                            ' · ' +
                            t('Base H16.3', 'H16.3 baseline') +
                            ' · ' +
                            labels[grade(decoder.anchor.rows[i])] +
                            ' ' +
                            letter(decoder.anchor.rows[i])
                          : labels[g] +
                            (r
                              ? ' ' +
                                letter(r) +
                                ' · ' +
                                fmt(r.reasoning) +
                                ' ' +
                                t('ragionamento', 'reasoning') +
                                ' · ' +
                                fmt(r.emitted) +
                                ' ' +
                                t('totali', 'total') +
                                ' · ' +
                                fmt(r.wallMs / 1000, 1) +
                                ' s'
                              : '')
                        const metrics =
                          details + (saved(a, i) ? ' · ' + t('Testo salvato', 'Saved text') : '')
                        return (
                          <td key={id}>
                            <button
                              data-cell={y + '-' + x}
                              data-u-tip={tip}
                              aria-description={metrics}
                              aria-label={tip + ', ' + metrics}
                              tabIndex={
                                on ||
                                ((!rows.includes(selected) || !columns.some((c) => c.id === q)) && !x && !y)
                                  ? 0
                                  : -1
                              }
                              aria-pressed={on}
                              className={
                                'g' +
                                g +
                                (saved(a, i) ? ' saved' : '') +
                                (step && step !== 'queued' ? ' ' + step : '') +
                                (!matches(a, i) ? ' dim' : '') +
                                (live === a.name && panel.item === i && !r ? ' work' : '')
                              }
                              onKeyDown={(e) => move(e, y, x)}
                              onClick={() => pick(a.name, id)}
                            >
                              {step === 'replayed'
                                ? '↻'
                                : step === 'checking'
                                  ? '◉'
                                  : step === 'playing'
                                    ? '▶'
                                    : marks[g]}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="hmEmpty">{t('Nessuna corrispondenza', 'No matches')}</p>
            )}
          </div>
        </div>
        <Reader
          recorded={saved(selected, pos) || (!!phase && saved(decoder.anchor, pos))}
          pin={() => pick(name, q)}
          phase={phase}
          phaseLabel={phaseNames[phase]}
          baseline={decoder?.anchor.rows[pos]}
          board={board}
          row={selected?.rows[pos]}
          name={name}
          q={q}
          names={names}
          lang={lang}
          panel={panel}
        />
      </div>
    </section>
  )
}
