import { useState } from 'react'
import { signals } from '../research/monitor.js'
import './research-monitor.css'

export default function ResearchMonitor({ focus, panel, longPanel, stale, t, supplements = [] }) {
  const [short, setShort] = useState(false)
  const [reference, setReference] = useState('')
  const entries = signals(
    short ? panel : longPanel,
    supplements.map((p) => p?.[short ? 0 : 1]),
    reference,
  )
  const [choice, choose] = useState(focus ?? '')
  const x = entries.find((e) => e.name === choice) ?? entries[0]
  const signed = (n) => (n > 0 ? '+' + n : String(n))
  const list = (ids) => ids.map((id) => 'E' + id).join(', ') || '—'
  const statuses = {
    correct: t('corretta', 'correct'),
    wrong: t('errata', 'wrong'),
    unfinished: t('limite', 'limit'),
    invalid: t('formato invalido', 'invalid format'),
  }
  const notes = {
    loss: t(
      'Controlla le corrette perse prima di considerare il risparmio.',
      'Review lost answers before valuing savings.',
    ),
    gain: t(
      'Verifica se i recuperi si ripetono sull’altro budget.',
      'Check whether recoveries repeat at the other budget.',
    ),
    wrong: t(
      'Verifica i nuovi errori anche se il numero di corrette è invariato.',
      'Inspect new wrong answers even when accuracy is unchanged.',
    ),
    fragile: t(
      'Basta togliere una domanda per annullare o invertire il delta.',
      'Removing one question cancels or reverses the delta.',
    ),
    saving: t(
      'Stesse corrette con meno token. Verifica anche il tempo.',
      'Same correct answers with fewer tokens. Check elapsed time too.',
    ),
    cost: t(
      'Più token per le stesse corrette. Controlla il caso dominante.',
      'More tokens for the same correct answers. Check the largest change.',
    ),
    tie: t(
      'Stesse corrette e stesso totale di token di ragionamento.',
      'Same correct answers and total reasoning tokens.',
    ),
  }
  return (
    <details className="panel researchMonitor">
      <summary>
        {t('Monitor delle ipotesi', 'Hypothesis monitor')} · {short ? 'Short' : 'Long'} ·{' '}
        {stale || !x ? (
          t('Dati da verificare', 'Check data')
        ) : (
          <>
            {x.name} vs {x.reference} · {x.n}/{x.total} · Δ {signed(x.delta)}{' '}
            {t('token di ragionamento', 'reasoning tokens')}
          </>
        )}
      </summary>
      <div>
        <button
          className="outline"
          onClick={() => {
            setShort(!short)
          }}
        >
          {short ? '→ Long' : '→ Short'}
        </button>
        {stale || !x ? (
          <span>{t('In attesa di dati abbinati.', 'Waiting for paired data.')}</span>
        ) : (
          <>
            <select
              aria-label={t('Controllo del monitor', 'Monitor reference')}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            >
              <option value="">{t('Controllo per famiglia', 'Family reference')}</option>
              {['Original', 'H16.1', 'H31'].map((name) => (
                <option key={name} value={name}>
                  vs {name}
                </option>
              ))}
            </select>
            <select
              aria-label={t('Confronto', 'Comparison')}
              value={choice === x.name ? choice : ''}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">{t('Segui la run', 'Follow run')}</option>
              {entries.map((e) => (
                <option key={e.name} value={e.name}>
                  {e.name} vs {e.reference} · {e.n}/{e.total} · +{e.gains.length} −{e.losses.length} · Δ{' '}
                  {signed(e.delta)}
                </option>
              ))}
            </select>
            <span>
              {x.partial ? t('Parziale', 'Partial') : t('Completo', 'Complete')} · {x.correct}/{x.n}{' '}
              {t('corrette', 'correct')} · {x.same}/{x.n} {t('sequenze identiche', 'identical sequences')} ·{' '}
              {x.ms === null
                ? t('Ritmi diversi', 'Different pacing')
                : 'Δ ' + signed(Number((x.ms / 1000).toFixed(2))) + ' s'}
            </span>
            <p>
              {t('Recuperi', 'Gains')} {list(x.gains)} · {t('Perdite', 'Losses')} {list(x.losses)} ·{' '}
              {t('Nuovi errori', 'New wrong')} {list(x.wrong)} · {t('Nuovi errori di formato', 'New invalid')}{' '}
              {list(x.invalid)}
            </p>
            {x.gains.length > 0 && (
              <p>
                {t('Recuperi da errata', 'Gains from wrong')} {list(x.fixes)} · {t('Da limite', 'From limit')}{' '}
                {list(x.recoveredLimits)}
              </p>
            )}
            <p>
              {notes[x.reason]}{' '}
              {x.concentrated && (
                <strong>
                  E{x.driver} ({x.driverStatuses.map((s) => statuses[s]).join(' → ')}){' '}
                  {t('spiega almeno l’80% del delta.', 'accounts for at least 80% of the difference.')}{' '}
                </strong>
              )}
              {x.driver != null && (
                <strong>
                  {t('Senza', 'Without')} E{x.driver} · Δ {signed(x.without)}{' '}
                  {t('token di ragionamento', 'reasoning tokens')}
                </strong>
              )}
            </p>
          </>
        )}
      </div>
    </details>
  )
}
