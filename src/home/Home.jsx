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
  ListChecks,
  Radar,
  Sigma,
  Trophy,
} from 'lucide-react'
import { active, boards, decoderProgress, labels, liveArm, progress } from './model.js'
import Questions, { Verification } from './Questions'
import Ranking from './Ranking'
import ReasoningLive from '../ReasoningLive'
import useTabPreference from '../useTabPreference'
import './home.css'

const Pipeline = lazy(() => import('./Pipeline'))
const Budget = lazy(() => import('../BudgetPilot'))
const laneName = (id, t) =>
  id === 'long' ? t('GPQA · Esteso', 'GPQA · Long') : t('GPQA · Breve', 'GPQA · Short')
function Menu({ list, current, running, link, t, fmt }) {
  const transfers = [
    ['terminal', Sigma, t('Matematica', 'Mathematics'), 'Coq · Lean'],
    ['deepswe', Braces, 'DeepSWE', t('Manutenzione', 'Maintenance')],
    ['nl2repo', Braces, 'NL2Repo', t('Creazione', 'Creation')],
  ]
  return (
    <aside className="hmRail" aria-label="Home">
      <strong>Home</strong>
      <div className="hmMenu">
        <a href={link()} aria-current={current === 'live' ? 'page' : undefined}>
          <Activity />
          {t('Piano e live', 'Plan and live')}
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
      <div className="hmMenu">
        <small>{t('Prove finali', 'Final tasks')}</small>
        {transfers.map(([id, Icon, label, note]) => (
          <a
            key={id}
            href={link(id)}
            className="hmRailItem"
            aria-current={current === id ? 'page' : undefined}
          >
            <Icon />
            <span>
              {label}
              <em>{note}</em>
            </span>
          </a>
        ))}
      </div>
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
  function jump(id) {
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }
  return (
    <>
      <div className="hmHeading">
        <div>
          <div className="hmKicker">
            {supplement ? supplement.join(' · ') : 'QWEN4 COMPACT  /  HIGH'}{' '}
            <span className={live ? 'hmLive' : ''}>
              {live ? (
                <>
                  <i />
                  Live
                </>
              ) : count === total ? (
                t('Completato', 'Complete')
              ) : count === 0 ? (
                t('In coda', 'Queued')
              ) : (
                t('In pausa', 'Paused')
              )}
            </span>
          </div>
          <h1>{title}</h1>
          <p>
            {panel.n} {t('domande', 'questions')} · {fmt(panel.budget)}{' '}
            {t('token per risposta', 'tokens per answer')} ·{' '}
            {supplement ? supplement.length : panel.arms.length} {t('versioni', 'versions')}
          </p>
        </div>
        <div className="hmProgress">
          <div>
            <b>
              {fmt(count)} <span>/ {fmt(total)}</span>
            </b>
            <small>{fmt((count / total) * 100, 1)}%</small>
          </div>
          <progress value={count} max={total} />
          <div>
            {live ? (
              <>
                <strong>
                  {decoder ? 'H33 · ' + t('5 strategie', '5 strategies') : live + ' · ' + names[live]}
                </strong>{' '}
                {panel.ids[panel.item] ? 'E' + panel.ids[panel.item] : ''}
              </>
            ) : (
              t('Risposte valutate', 'Graded answers')
            )}
          </div>
        </div>
      </div>
      {resources}
      <div className="hmToolbar">
        {pinned && (
          <a className="hmBtn" href={link()} onClick={() => pick(null)}>
            <Activity />
            {t('Segui live', 'Follow live')}
          </a>
        )}
        <button onClick={() => jump('home-questions')}>
          <ListChecks />
          {t('Domande', 'Questions')}
        </button>
        <button onClick={() => jump('home-ranking')}>
          <Trophy />
          {t('Classifica', 'Ranking')}
        </button>
        <a className="hmRight" href={'#ultima/tests/' + panel.name + t('/it', '/en')}>
          {t('Vedi i test', 'View tests')}
          <ArrowUpRight />
        </a>
      </div>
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
      {decoder?.verifying && <Verification panel={panel} decoder={decoder} lang={lang} pick={inspect} />}
      {onAir && !decoder?.verifying && <ReasoningLive lang={lang} titles={names} replay={!!decoder} />}
      {!onAir && boardLive && (
        <a className="hmNow" href={link()}>
          <Activity />
          {t('Live ora', 'Live now')} · {laneName(boardLive.name, t)} · {liveArm(boardLive)} ·{' '}
          {names[liveArm(boardLive)]} <ChevronRight />
        </a>
      )}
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
      <Ranking
        lang={lang}
        names={names}
        panel={panel}
        short={short}
        long={long}
        supplement={supplement}
        pick={(n) => inspect(n, selected.q)}
      />
      {panel.focus && (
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
      )}
    </>
  )
}

export default function Home({ section, lang, data, short, temporal, resources, failed }) {
  const { t, fmt } = lang
  const [, page = 'live', question, name] = section.split('/')
  const link = (p = 'live') => '#home/' + p + t('/it', '/en')
  const names = useMemo(() => labels(t), [t(0, 1)])
  if (!data || !short)
    return (
      <div className="hmEmpty" role="status">
        {failed
          ? t('Rapporti non disponibili. Verifico di nuovo…', 'Reports unavailable. Retrying…')
          : t('Verifica dei risultati…', 'Checking results…')}
      </div>
    )
  const long = data.panels[1]
  const list = boards(short, long, temporal)
  const running = list.find((b) => active(b.panel))
  const current = running ?? list.find((b) => b.panel.status !== 'complete') ?? list.at(-1)
  const board = list.find((b) => b.id === page) ?? current
  return (
    <div className="hmHome">
      <Menu list={list} current={page} running={running} link={link} t={t} fmt={fmt} />
      <div className="hmMain">
        {(failed || !temporal || temporal.batches.some((x) => !x)) && (
          <p role="alert">
            {t(
              'Aggiornamento incompleto. Controlla l’orario dei dati.',
              'Incomplete refresh. Check the sample time.',
            )}
          </p>
        )}
        {data.charge && (
          <p role="status">
            {t('In attesa di alimentazione e carica', 'Waiting for power and charge')} ·{' '}
            {data.charge.threshold}%
          </p>
        )}
        {data.error && (
          <p role="alert">
            {t('Run interrotta', 'Run interrupted')} · {data.error}
          </p>
        )}
        <Suspense fallback={<p role="status">{t('Caricamento…', 'Loading…')}</p>}>
          {['terminal', 'deepswe', 'nl2repo'].includes(page) ? (
            <Budget group={page} lang={lang} resources={resources} home />
          ) : ['screen', 'review'].includes(page) ? (
            <Pipeline
              key={page}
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
