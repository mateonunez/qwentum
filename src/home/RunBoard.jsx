import {
  Activity,
  ArrowUpRight,
  AudioLines,
  ListChecks,
  Trophy,
  CalendarDays,
  ChartNoAxesColumn,
} from 'lucide-react'

export const jump = (id) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

// Keep navigation, reading order and landmarks identical across protocols.
export default function RunBoard({
  lang,
  title,
  kicker = 'QWEN4 COMPACT  /  HIGH',
  subtitle,
  status,
  live,
  count,
  total,
  caption,
  participants,
  resources,
  follow,
  tests,
  viewTests,
  viewReasoning,
  reasoning,
  questions,
  ranking,
  plan,
}) {
  const { t, fmt } = lang
  return (
    <>
      <div className="hmHeading">
        <div>
          <div className="hmKicker">
            {kicker}{' '}
            <span className={live ? 'hmLive' : ''}>
              {live && <i />}
              {status}
            </span>
          </div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="hmProgress">
          <div>
            <b>
              {count == null ? '—' : fmt(count)} <span>/ {fmt(total)}</span>
            </b>
            <small>{count != null && total ? fmt((count / total) * 100, 1) + '%' : '—'}</small>
          </div>
          {count != null ? (
            <progress value={count} max={total} aria-label={t('Valutate', 'Graded')} />
          ) : (
            <div className="hmNoReport" />
          )}
          <div>{caption}</div>
        </div>
      </div>
      {participants}
      {resources}
      <div className="hmToolbar">
        {follow && (
          <button className="hmBtn" onClick={follow}>
            <Activity />
            {t('Segui live', 'Follow live')}
          </button>
        )}
        {reasoning && (
          <button onClick={viewReasoning ?? (() => jump('home-reasoning'))}>
            <AudioLines />
            {t('Ragionamento', 'Reasoning')}
          </button>
        )}
        <button onClick={() => jump('home-questions')}>
          <ListChecks />
          {t('Domande', 'Questions')}
        </button>
        <button onClick={() => jump('home-ranking')}>
          <Trophy />
          {t('Classifica', 'Ranking')}
        </button>
        {plan && (
          <button onClick={() => jump('home-plan')}>
            <CalendarDays />
            {t('Piano', 'Plan')}
          </button>
        )}
        {viewTests && (
          <button className="hmRight" onClick={viewTests}>
            {t('Vedi i test', 'View tests')}
            <ArrowUpRight />
          </button>
        )}
        {tests && (
          <a className="hmRight" href={tests}>
            {t('Vedi i test', 'View tests')}
            <ArrowUpRight />
          </a>
        )}
      </div>
      {reasoning && <div id="home-reasoning">{reasoning}</div>}
      {questions}
      {ranking}
      {plan && <div id="home-plan">{plan}</div>}
    </>
  )
}

export function RankingSection({ t, controls, children }) {
  return (
    <section className="hmPanel hmRanking" id="home-ranking">
      <div className="hmLine">
        <h2>
          <ChartNoAxesColumn />
          {t('Classifica', 'Ranking')}
        </h2>
        <div className="hmPills">{controls}</div>
      </div>
      {children}
    </section>
  )
}
