import { useMemo, useState, lazy, Suspense } from 'react'
import {
  Activity,
  ArrowUpRight,
  Braces,
  Check,
  ChevronRight,
  CircleDashed,
  Clock3,
  GitBranch,
  Radar,
  Sigma,
} from 'lucide-react'
import { active, boards, decoderProgress, labels, liveArm, progress } from './model.js'
import Questions, { Verification } from './Questions'
import Ranking from './Ranking'
import ReasoningLive from '../ReasoningLive'
import useTabPreference from '../useTabPreference'
import { useArchivedPilot } from './pilotFeed'
import RunBoard, { jump } from './RunBoard'
import { pilotTasks, pilotCaps } from '../transfer.js'
import './home.css'

const Pipeline = lazy(() => import('./Pipeline'))
const Budget = lazy(() => import('../BudgetPilot'))
const laneName = (id, t) =>
  id === 'long' ? t('GPQA · Esteso', 'GPQA · Long') : t('GPQA · Breve', 'GPQA · Short')
function Menu({ list, current, running, link, t, fmt, pilot, transfer }) {
  const transfers = [
    ['terminal', Sigma, t('Matematica', 'Mathematics'), 'Coq · Lean'],
    ['deepswe', Braces, 'DeepSWE', t('Manutenzione', 'Maintenance')],
    ['nl2repo', Braces, 'NL2Repo', t('Creazione', 'Creation')],
  ]
  const transferMenu = (
    <div className="hmMenu">
      <small>{t('Pilota precedente', 'Prior pilot')}</small>
      <a href={link()} aria-current={current === 'live' ? 'page' : undefined}>
        <Activity />
        {t('Riepilogo', 'Overview')}
      </a>
      {transfers.map(([id, Icon, label, note]) => (
        <a key={id} href={link(id)} className="hmRailItem" aria-current={current === id ? 'page' : undefined}>
          <Icon />
          <span>
            {label}
            <em>
              {pilot
                ? pilot.rows.filter((r) => r.suite === id).length +
                  '/' +
                  pilotTasks[id].length * pilotCaps.length +
                  ' · '
                : ''}
              {note}
            </em>
          </span>
        </a>
      ))}
    </div>
  )
  return (
    <aside className="hmRail" aria-label={t('Archivio', 'Archive')}>
      <strong>{t('Archivio', 'Archive')}</strong>
      <div className="hmMenu">
        <a href={'#archivio' + t('/it', '/en')}>
          <Activity />
          {t('Tutti i risultati', 'All results')}
        </a>
        <a href={link('screen')} aria-current={current === 'screen' ? 'page' : undefined}>
          <Radar />
          Screening
        </a>
        <a href={link('review')} aria-current={current === 'review' ? 'page' : undefined}>
          <GitBranch />
          {t('Selezione', 'Qualification')}
        </a>
      </div>
      {transfer ? (
        <>
          {transferMenu}
          <div className="hmMenu">
            <small>{t('Archivio · Ultima', 'Archive · Ultima')}</small>
            {['short', 'long'].map((id) => (
              <a key={id} href={link(id)}>
                <ArrowUpRight />
                {laneName(id, t)}
              </a>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="hmMenu">
            <small>Benchmark</small>
            {list.slice(0, 2).map((b) => {
              const { count, total } = progress(b.panel)
              return (
                <a
                  key={b.id}
                  href={link(b.id)}
                  aria-current={current === b.id ? 'page' : undefined}
                  className="hmRailItem"
                >
                  {count === total ? <Check /> : b.id === running?.id ? <Activity /> : <CircleDashed />}
                  <span>
                    {laneName(b.id, t)}
                    <em>
                      {fmt(count)}/{fmt(total)} · {fmt(b.panel.budget)} tok
                    </em>
                  </span>
                </a>
              )
            })}
          </div>
          <div className="hmMenu hmBatchMenu">
            <small>{t('Supplementi', 'Supplements')}</small>
            {[0, 1, 2].map((n) => {
              const batch = list.slice(2 + n * 2, 4 + n * 2)
              if (!batch.length) return null
              return (
                <div key={n} className="hmBatch">
                  <b>
                    {batch[0].supplement[0]} <span>+{batch[0].supplement.length - 1}</span>
                  </b>
                  <div>
                    {batch.map((b) => (
                      <a key={b.id} href={link(b.id)} aria-current={current === b.id ? 'page' : undefined}>
                        {b.id === running?.id && <i />}
                        {b.panel.name === 'long' ? t('Esteso', 'Long') : t('Breve', 'Short')}{' '}
                        {b.progress.count === b.progress.total && '✓'}
                      </a>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          {transferMenu}
        </>
      )}{' '}
    </aside>
  )
}

function Board({ entry, short, long, lang, names, link, pinned, onAir, resources, first, boardLive }) {
  const { panel, supplement, id } = entry
  const { t, fmt } = lang
  const valid = (s) => s && panel.ids.includes(s.q) && panel.arms.some((a) => a.name === s.name)
  const [picked, select] = useTabPreference('home.' + id, null, (s) => s === null || valid(s))
  const [direct, reset] = useState(valid(first) ? first : null)
  const last = panel.arms.findLast((a) => a.rows.some(Boolean))
  const recent = last?.rows.findLastIndex(Boolean)
  const decoder = decoderProgress(panel)
  const live = active(panel) && liveArm(panel)
  const selection = direct || picked
  const selected = selection
    ? { ...selection, pinned: true }
    : {
        name: live || last?.name || 'Original',
        q: panel.ids[live ? panel.item : recent] ?? panel.ids[0],
      }
  const pick = (name, q, origin) => {
    reset(null)
    select(name ? { name, q, origin } : null)
  }
  const inspect = (name, q) => {
    pick(name, q, 'ranking')
    jump('home-questions')
  }
  const { count, total } = entry.progress ?? progress(panel)
  const pending =
    panel.focus?.schedule.filter((n) => !panel.arms.find((a) => a.name === n).rows.every(Boolean)) ?? []
  const title = laneName(panel.name, t)
  return (
    <RunBoard
      lang={lang}
      title={title}
      kicker={supplement?.join(' · ')}
      live={live}
      status={
        live
          ? 'Live'
          : count === total
            ? t('Completato', 'Complete')
            : count === 0
              ? t('In coda', 'Queued')
              : t('In pausa', 'Paused')
      }
      subtitle={
        <>
          {panel.n} {t('domande', 'questions')} · {fmt(panel.budget)}{' '}
          {t('token per risposta', 'tokens per answer')} ·{' '}
          {supplement ? supplement.length : panel.arms.length} {t('versioni', 'versions')}
        </>
      }
      count={count}
      total={total}
      caption={
        live ? (
          <>
            <strong>
              {decoder ? 'H33 · ' + t('5 strategie', '5 strategies') : live + ' · ' + names[live]}
            </strong>
            {panel.ids[panel.item] ? 'E' + panel.ids[panel.item] : ''}
          </>
        ) : (
          t('Risposte valutate', 'Graded answers')
        )
      }
      resources={resources}
      follow={
        pinned
          ? () => {
              pick(null)
              window.location.hash = link()
            }
          : null
      }
      tests={'#ultima/tests/' + panel.name + t('/it', '/en')}
      reasoning={
        (decoder || onAir || boardLive) && (
          <>
            {' '}
            {decoder && (
              <section className="hmStages" role="status">
                <strong>
                  <Activity /> H33 ·{' '}
                  {decoder.verifying ? t('Verifica', 'Verification') : t('Riproduzione', 'Replay')} · E
                  {panel.ids[panel.item]}
                </strong>
                <span>
                  H16.3{' '}
                  <b>
                    {decoder.replayed}/{panel.n}
                  </b>
                </span>
                <span>
                  {t('Verificate', 'Verified')}{' '}
                  <b>
                    {decoder.graded}/{panel.n}
                  </b>
                </span>
                <p>
                  {decoder.verifying
                    ? t(
                        'I controlli non trasmettono testo. I cinque esiti compaiono insieme per ogni domanda.',
                        'Checks do not stream text. All five decisions appear together for each question.',
                      )
                    : t(
                        'Prima si riproducono le risposte di H16.3. Poi si verificano le cinque strategie, una domanda alla volta.',
                        'First replay H16.3 answers. Then check the five strategies together, one question at a time.',
                      )}
                </p>
              </section>
            )}
            {decoder?.verifying && (
              <Verification panel={panel} decoder={decoder} lang={lang} pick={inspect} />
            )}
            {onAir && !decoder?.verifying && <ReasoningLive lang={lang} titles={names} replay={!!decoder} />}
            {!onAir && boardLive && (
              <a className="hmNow" href={link()}>
                <Activity />
                {t('Live ora', 'Live now')} · {laneName(boardLive.name, t)} · {liveArm(boardLive)} ·{' '}
                {names[liveArm(boardLive)]} <ChevronRight />
              </a>
            )}
          </>
        )
      }
      questions={
        <Questions
          decoder={decoder}
          lang={lang}
          names={names}
          board={id}
          panel={panel}
          selection={selected}
          pick={pick}
          follow={() => pick(null)}
        />
      }
      ranking={
        <Ranking
          lang={lang}
          names={names}
          panel={panel}
          short={short}
          long={long}
          supplement={supplement}
          pick={(n) => inspect(n, selected.q)}
        />
      }
      plan={
        panel.focus && (
          <details className="hmFoot">
            <summary>
              <Clock3 />
              {t('In coda', 'Queued')} · {pending.length} &nbsp; {t('Rinviate', 'Deferred')} ·{' '}
              {panel.focus.deferred.length}
            </summary>
            {pending.length > 0 && <p>{pending.join(' → ')}</p>}
            <p>
              {t('Fuori classifica', 'Outside the ranking')} ·{' '}
              {panel.focus.deferred.map((a) => a.name).join(' · ')}
            </p>
            <a href={'#ultima/tests/long' + t('/it', '/en')}>
              {t('Piano e risposte archiviate', 'Plan and archived answers')} <ArrowUpRight />
            </a>
          </details>
        )
      }
    />
  )
}

export default function Home({ section, lang, data, short, temporal, resources, failed, transfer = false }) {
  const { t, fmt } = lang
  const [, page = 'live', question, name] = section.split('/')
  const pilot = useArchivedPilot(transfer)
  const link = (p = 'live') =>
    (p === 'live' ? '#ultima/pilot' : (Object.hasOwn(pilotTasks, p) ? '#ultima/pilot/' : '#home/') + p) +
    t('/it', '/en')
  const names = useMemo(() => labels(t), [t(0, 1)])
  if (!transfer && (!data || !short))
    return (
      <div className="hmEmpty" role="status">
        {failed
          ? t('Rapporti non disponibili. Verifico di nuovo…', 'Reports unavailable. Retrying…')
          : t('Verifica dei risultati…', 'Checking results…')}
      </div>
    )
  const long = data?.panels[1]
  const list = short && long ? boards(short, long, temporal) : []
  const running = list.find((b) => active(b.panel))
  const current = running ?? list.find((b) => b.panel.status !== 'complete') ?? list.at(-1)
  const board = list.find((b) => b.id === page) ?? current
  return (
    <div className="hmHome">
      <Menu
        list={list}
        current={page}
        running={running}
        link={link}
        t={t}
        fmt={fmt}
        pilot={pilot}
        transfer={transfer}
      />
      <div className="hmMain">
        {transfer && (
          <p className="hmEmpty">
            {t(
              'Archivio · Pilota interrotto. I risultati a 4–16K restano esclusi dalle classifiche attuali.',
              'Archive · Stopped pilot. The 4–16K results stay outside current rankings.',
            )}
          </p>
        )}
        {!transfer && (failed || !temporal || temporal.batches.some((x) => !x)) && (
          <p role="alert">
            {t(
              'Aggiornamento incompleto. Controlla l’orario dei dati.',
              'Incomplete refresh. Check the sample time.',
            )}
          </p>
        )}
        {!transfer && data.charge && (
          <p role="status">
            {t('In attesa di alimentazione e carica', 'Waiting for power and charge')} ·{' '}
            {data.charge.threshold}%
          </p>
        )}
        {!transfer && data.error && (
          <p role="alert">
            {t('Run interrotta', 'Run interrupted')} · {data.error}
          </p>
        )}
        <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
          {transfer ? (
            <Budget key={page} group={page} lang={lang} names={names} feed={pilot} />
          ) : ['screen', 'review'].includes(page) ? (
            <Pipeline
              key={section}
              selected={question}
              page={page}
              link={link}
              short={short}
              long={long}
              lang={lang}
              names={names}
              resources={resources}
            />
          ) : (
            <Board
              key={page + board.id + question + name}
              entry={board}
              short={short}
              long={long}
              lang={lang}
              names={names}
              link={link}
              resources={resources}
              pinned={page !== 'live'}
              onAir={running === board}
              boardLive={running?.panel}
              first={{ q: Number(question?.slice(1)), name }}
            />
          )}
        </Suspense>
      </div>
    </div>
  )
}
