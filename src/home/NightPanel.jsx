import { CalendarDays } from 'lucide-react'
import { screenProjection } from './pilotFeed'
import nights from '../../benchmark/transfer-nights-v1.json'
import { transferNames } from '../transfer.js'

export function PilotBadge({ feed, t }) {
  const state =
    {
      running: t('In esecuzione', 'Running'),
      power: t('In attesa di corrente e carica al 70%', 'Waiting for AC and 70% charge'),
      pressure: t('Stop per memoria', 'Stopped for memory pressure'),
      storage: t('Stop per spazio disco', 'Stopped for disk space'),
      preparing: t('Preparazione di Coq', 'Preparing Coq'),
      checking: t('Verifica', 'Checking'),
      review: t('Da verificare', 'Review needed'),
      complete: t('Completato', 'Complete'),
      stale: t('Ultimo dato salvato', 'Last saved update'),
      watchdog: t('Tempo di sicurezza superato', 'Worker time exceeded'),
    }[feed?.state] ?? t('Piano · Nessun dato locale', 'Plan · No local data')
  return state
}

export function NextNights({ group, lang, feed, names }) {
  const { t, fmt } = lang
  const blocks = nights.schedule.filter((b) => b.suite === group)
  const n = blocks.reduce((sum, b) => sum + b.tasks.length, 0)
  const budget = feed?.state !== 'stale' && feed?.budgets?.[group]?.budget
  const estimate = screenProjection(feed, group)
  const why = {
    'no-complete-solve': t(
      'Nessuna prova risolta per intero. Rivedere il pilot.',
      'No full solve. Review the pilot.',
    ),
    'review-cutoffs-or-tradeoffs': t(
      'Troppi limiti o risultati discordanti. Rivedere il budget.',
      'High cutoff rate or conflicting outcomes. Review the budget.',
    ),
  }[feed?.budgets?.[group]?.reason]
  return (
    <section className="panel nightSchedule">
      <div className="nightHeader">
        <h2>
          <CalendarDays /> {t('Prossime notti', 'Next nights')}
        </h2>
        <span>{t('Solo piano · Avvio manuale', 'Plan only · Manual release')}</span>
      </div>
      <p>
        {transferNames[group]} · {n} {t('prove', 'tasks')} × {nights.rotation.length}{' '}
        {t('versioni', 'versions')} ·{' '}
        {budget
          ? t('Budget proposto ', 'Proposed budget ') + fmt(budget)
          : t('Budget da approvare', 'Budget pending review')}
      </p>
      {why && <p className="nightHold">{why}</p>}
      {estimate && (
        <p className="nightMeta">
          {t('Primo blocco', 'First block')} · {estimate.attempts} {t('tentativi', 'trials')} ·{' '}
          {fmt(estimate.tokens)} {t('token massimi', 'tokens max')} · ≈ {fmt(estimate.seconds / 3600, 1)} h{' '}
          {t(
            'alla durata media di Originale, verifica inclusa',
            'at Original’s average duration, including grading',
          )}
        </p>
      )}
      <div className="nightRoster">
        {nights.rotation.map((id) => (
          <a key={id} href={'#hypotheses/' + id + t('/it', '/en')}>
            {id === 'Original' ? t('Originale', 'Original') : id + ' · ' + names[id]} ↗
          </a>
        ))}
      </div>
      <p>
        {group === 'terminal'
          ? t(
              'Le due prove sono già nel pilot. Il confronto sarà esplorativo.',
              'Both proofs are in the pilot. This comparison will be exploratory.',
            )
          : t(
              'Progetti nuovi. Dopo il primo blocco decidiamo se passare alla replica. Stessi limiti e strumenti, ordine a rotazione.',
              'Fresh projects. Review the first block before replication. Identical limits and tools, rotating order.',
            )}
      </p>
      <details className="pilotMethod">
        <summary>
          {t('Esplora i blocchi', 'Explore batches')} · {blocks.length}
        </summary>
        {blocks.map((block, i) => (
          <div key={block.id} className="nightBatch">
            <b>
              {i + 1} ·{' '}
              {block.stage === 'screen'
                ? 'Screening'
                : block.stage === 'exploratory'
                  ? t('Esplorativo', 'Exploratory')
                  : t('Replica', 'Replication')}
            </b>
            <span>{block.tasks.join(' · ')}</span>
            <small>
              {block.tasks.length * nights.rotation.length} {t('tentativi', 'trials')}
            </small>
          </div>
        ))}
      </details>
    </section>
  )
}
