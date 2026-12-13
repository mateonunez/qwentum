import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AudioLines,
  BookOpen,
  CornerDownRight,
  ChevronDown,
  ChevronUp,
  History,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  X,
} from 'lucide-react'
import catalog from '../benchmark/unified-catalog.json'
import { Prompt } from './TestCatalog'
import { laneLabels, localRead, questionPrefix } from './unifiedView'
import { hint } from './UltimaTips'
import useTabPreference from './useTabPreference'
import { consumePreview, previewChoices, repeatedTail } from './previewFrames.js'
import './reasoning-live.css'

function usePreview(enabled) {
  const [feed, set] = useState({})
  useEffect(() => {
    if (!enabled) {
      set({})
      return
    }
    let request, retry, stale
    const disconnect = () => {
      clearTimeout(retry)
      clearTimeout(stale)
      request?.abort()
    }
    async function connect() {
      disconnect()
      if (document.hidden) return
      request = new AbortController()
      const { signal } = request
      try {
        const response = await fetch('/__ultima/reasoning', {
          headers: { 'X-Qwentum': 'dashboard' },
          cache: 'no-store',
          signal,
        })
        if (!response.ok || !response.headers.get('content-type')?.includes('ndjson')) throw Error()
        await consumePreview(response.body, (frame) => {
          if (signal.aborted) return
          if (frame.waiting) return set((old) => ({ ...old, state: 'waiting' }))
          clearTimeout(stale)
          stale = setTimeout(() => set((old) => ({ ...old, state: 'waiting' })), 6000)
          set((old) => ({
            state: frame.done ? 'done' : 'live',
            current: frame,
            previous: old.current?.done && old.current.started !== frame.started ? old.current : old.previous,
          }))
        })
      } catch {
        // The dashboard can reconnect independently of the benchmark.
      }
      if (!signal.aborted) {
        set((old) => ({ ...old, state: 'offline' }))
        retry = setTimeout(connect, 3000)
      }
    }
    connect()
    document.addEventListener('visibilitychange', connect)
    return () => {
      disconnect()
      document.removeEventListener('visibilitychange', connect)
    }
  }, [enabled])
  return feed
}

function Dial({ frame, lang }) {
  const { t, fmt } = lang
  const ratio = frame ? frame.count / frame.budget : 0
  return (
    <div
      className="qlDial"
      role="img"
      aria-label={
        frame
          ? t('Token di ragionamento', 'Reasoning tokens') + ' ' + frame.count + ' / ' + frame.budget
          : t('In attesa', 'Waiting')
      }
    >
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r="59" strokeDasharray="0.55 1.45" strokeWidth="5" pathLength="100" />
        <circle cx="64" cy="64" r="51" strokeWidth="3" />
        <circle
          cx="64"
          cy="64"
          r="51"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength="1"
          className="qlProgress"
          strokeDasharray={ratio + ' 1'}
        />
        {frame && (
          <circle
            cx="115"
            cy="64"
            r="3"
            className="qlMarker"
            transform={'rotate(' + ratio * 360 + ' 64 64)'}
          />
        )}
      </svg>
      <b>{frame ? fmt(frame.count) : '—'}</b>
      <small>{frame ? '/ ' + fmt(frame.budget) : t('Attesa', 'Waiting')}</small>
    </div>
  )
}

function Tool({ label, children, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}

function Choices({ frame, answerKey, t }) {
  const { model, correct, matches } = previewChoices(frame, answerKey, catalog.plan)
  return (
    <span className="qlChoices">
      <span>
        {t('Modello', 'Model')} <b data-match={matches}>{model ?? '—'}</b>
      </span>
      <span>
        {t('Corretta', 'Correct')} <b>{correct ?? '—'}</b>
      </span>
    </span>
  )
}

export default function ReasoningLive({ lang, titles, replay }) {
  const { t, fmt } = lang
  const [open, toggle] = useTabPreference('preview', true, (value) => typeof value === 'boolean')
  const [frozen, freeze] = useState(null)
  const [wide, expand] = useState(false)
  const [prompt, showPrompt] = useState(false)
  const [answerKey, setAnswerKey] = useState(null)
  const { current, previous, state } = usePreview(open)
  const frame = frozen || current
  const loop = open && repeatedTail(frame?.text)
  const live = !frozen && state === 'live'
  const output = useRef(null)
  const focus = useRef(null)
  const opener = useRef(null)
  const i = ['short', 'long', 'math', 'python'].indexOf(frame?.lane)
  const id = frame && questionPrefix[i] + frame.question
  const item = frame && catalog.lanes[frame.lane]?.find((row) => row.id === frame.question)

  useEffect(() => {
    if (!open || answerKey) return
    const request = new AbortController()
    localRead('answer-key', request.signal)
      .then(setAnswerKey)
      .catch(() => {})
    return () => request.abort()
  }, [open, answerKey])

  useLayoutEffect(() => {
    const el = output.current
    if (el && !frozen) el.scrollTop = el.scrollHeight
  }, [frame, frozen, wide, prompt])
  useEffect(() => {
    if (!wide) return
    const modal = focus.current
    modal.showModal()
    if (!output.current.scrollTop) output.current.scrollTop = output.current.scrollHeight
    return () => {
      modal.close()
      opener.current?.focus({ preventScroll: true })
    }
  }, [wide])
  const pause = () => freeze(frozen ? null : current)
  const stateLabel = frozen
    ? t('Vista in pausa', 'View paused')
    : state === 'offline'
      ? t('Riconnessione', 'Reconnecting')
      : live
        ? 'Live'
        : frame?.done
          ? t('Completata', 'Complete')
          : t('In attesa', 'Waiting')
  const content = (
    <>
      <header>
        <h2>
          <AudioLines />
          {t('Ragionamento live', 'Live reasoning')}
        </h2>
        {open && (
          <span className={'qlStatus' + (live ? ' on' : '')}>
            <i />
            {stateLabel}
          </span>
        )}
        {frame && open && (
          <div className="qlContext">
            <span>{laneLabels(t)[i]}</span>
            <b {...hint(t, replay && frame.arm==='H33.1'?'H16.3':frame.arm, replay && frame.arm==='H33.1'?'H16.3':frame.arm)}>{replay && frame.arm==='H33.1' ? 'H16.3 · '+t('Base di H33','H33 baseline') : frame.arm+(titles?.[frame.arm] ? ' · ' + titles[frame.arm] : '')}</b>
            <b>{id}</b>
            <Choices frame={frame} answerKey={answerKey} t={t} />
          </div>
        )}
        <div className="qlTools">
          {open && (
            <>
              <Tool
                disabled={!item}
                aria-pressed={prompt}
                onClick={() => showPrompt(!prompt)}
                label={t('Mostra domanda', 'Show question')}
              >
                <BookOpen />
                <span>{t('Domanda', 'Question')}</span>
              </Tool>
              <Tool
                disabled={!previous || previous === frozen}
                label={t('Generazione precedente', 'Previous generation')}
                onClick={() => freeze(previous)}
              >
                <History />
              </Tool>
              <Tool
                className={frozen ? 'qlResume' : ''}
                disabled={!frame}
                label={
                  frozen
                    ? t('Torna in diretta', 'Back to live')
                    : t('Ferma solo la vista', 'Pause display only')
                }
                onClick={pause}
              >
                {frozen ? (
                  <>
                    <Play />
                    {t('Riprendi', 'Resume')}
                  </>
                ) : (
                  <Pause />
                )}
              </Tool>
              <Tool
                ref={wide ? null : opener}
                label={wide ? t('Riduci', 'Exit focus view') : t('Espandi', 'Focus view')}
                onClick={() => expand(!wide)}
              >
                {wide ? <Minimize2 /> : <Maximize2 />}
              </Tool>
            </>
          )}
          {!wide && (
            <Tool
              aria-expanded={open}
              aria-controls="reasoningBody"
              onClick={() => {
                freeze(null)
                toggle(!open)
              }}
              label={open ? t('Comprimi', 'Collapse') : t('Apri', 'Expand')}
            >
              {open ? <ChevronUp /> : <ChevronDown />}
            </Tool>
          )}
        </div>
      </header>
      {open && (
        <div id="reasoningBody" className={'qlBody' + (prompt && item ? ' hasPrompt' : '')}>
          <div className="qlMeter">
            <Dial lang={lang} frame={frame} />
            <span {...hint(t, 'reasoning', t('Token ragionamento', 'Reasoning tokens'))}>
              {t('Token ragionamento', 'Reasoning tokens')}
            </span>
          </div>
          {prompt && item && (
            <aside>
              <div>
                <b>
                  {id} · {t('Domanda', 'Question')}
                </b>
                <Tool label={t('Chiudi domanda', 'Close question')} onClick={() => showPrompt(false)}>
                  <X />
                </Tool>
              </div>
              <Prompt key={id} id={id} item={item} t={t} />
            </aside>
          )}
          <div className="qlViewport">
            <div
              className="qlPaper"
              ref={output}
              tabIndex={0}
              role="region"
              aria-live="off"
              aria-label={t('Testo generato da Qwen4', 'Text generated by Qwen4')}
              onScroll={(e) => {
                const el = e.currentTarget
                if (live && el.scrollTop + el.clientHeight < el.scrollHeight - 14) freeze(frame)
              }}
              onWheel={(e) => {
                if (live && e.deltaY < 0 && e.currentTarget.scrollHeight > e.currentTarget.clientHeight)
                  freeze(frame)
              }}
            >
              {frame ? (
                <div lang="en" dir="auto">
                  {frame.text}
                  {live && !frame.closed && <i className="qlCaret" />}
                  {(frame.closed || frame.done) && (
                    <div className="qlResult" lang={t('it', 'en')}>
                      {frame.closed ? (
                        <>
                          <CornerDownRight />
                          {t('Chiusura al token', 'Closed at token')} {fmt(frame.count)}
                          {frame.closes > 1 && (
                            <span>
                              {frame.closes} {t('chiusure', 'closes')}
                            </span>
                          )}
                        </>
                      ) : (
                        t('Senza chiusura', 'No reasoning close')
                      )}
                      {frame.done && !frame.naturalEnd && (
                        <span>{t('Limite raggiunto', 'Token limit reached')}</span>
                      )}
                      {frame.answer && !previewChoices(frame, answerKey, catalog.plan).model && (
                        <strong lang="en">{frame.answer}</strong>
                      )}
                      <Choices frame={frame} answerKey={answerKey} t={t} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="qlEmpty">
                  <Radio />
                  {state === 'offline'
                    ? t('Connessione locale in corso…', 'Reconnecting to local preview…')
                    : t('In attesa dei prossimi token di Qwen4…', 'Waiting for the next Qwen4 tokens…')}
                </div>
              )}
            </div>
            <div className="qlMeta">
              <span>
                <LockKeyhole />
                {t('Solo in locale', 'Local only')}
              </span>
              {frame && (
                <span>
                  {fmt(frame.emitted)} {t('token totali', 'total tokens')}
                </span>
              )}
              {loop && (
                <span
                  className="qlLoop"
                  tabIndex={0}
                  data-u-tip={t('Ripetizione esatta', 'Exact repetition')}
                  aria-description={t(
                    'Lo stesso blocco di testo si ripete almeno tre volte in coda al ragionamento. Misura in caratteri eseguita nel browser. Il test continua.',
                    'The same text repeats at least three times at the end of reasoning. Measured in characters in this browser. The trial continues.',
                  )}
                >
                  {t('Ripetizione', 'Repeat')} ×{fmt(loop.copies)} · {fmt(loop.period)}{' '}
                  {t('caratteri', 'characters')}
                </span>
              )}
              {frame && (
                <span
                  tabIndex={0}
                  data-u-tip={t('Tempo di invio', 'Send time')}
                  aria-description={t(
                    'Tempo cumulativo di invio nel runner per questa domanda, fino al blocco precedente. Esclude il browser.',
                    'Cumulative runner time spent sending this question through the previous batch. Excludes the browser.',
                  )}
                >
                  {t('Invio', 'Send')}{' '}
                  {frame.sendMs.toLocaleString(t('it', 'en'), { maximumFractionDigits: 2 })} ms
                </span>
              )}
              {frozen && <span className="qlFrozen">{t('Il test prosegue', 'Benchmark continues')}</span>}
            </div>
          </div>
        </div>
      )}
    </>
  )
  return (
    <section className={'qLive' + (frame?.closed ? ' closed' : '')}>
      {wide ? (
        <dialog
          ref={focus}
          aria-label={t('Ragionamento live', 'Live reasoning')}
          onCancel={() => expand(false)}
        >
          {content}
        </dialog>
      ) : (
        content
      )}
    </section>
  )
}
