import { useState } from 'react'

export default function FocusPlan({ panel, t, fmt }) {
  const [expanded, setExpanded] = useState(false)
  const focus = panel?.focus
  if (!focus) return null
  const byName = (name) => panel.arms.find((a) => a.name === name)
  const pending = focus.schedule.filter((n) => !byName(n).rows.every(Boolean))
  const partial = focus.deferred.flatMap((a) =>
    a.rows.flatMap((r, i) => (r ? [{ name: a.name, id: panel.ids[i], ...r }] : [])),
  )
  return (
    <div className="focusPlan">
      <div className="focusRow">
        <strong>{t('Esteso · Piano ridotto', 'Long · Focused plan')}</strong>
        <span>
          {t('22 versioni già completate · 13 selezionate', '22 versions already complete · 13 selected')}
        </span>
        <button
          type="button"
          className="uLink"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {t('Rinviate', 'Deferred')} · {focus.deferred.length} {expanded ? '−' : '+'}
        </button>
      </div>
      <div className="focusRow">
        {focus.schedule.map((n) => (
          <span key={n} className={n === pending[0] ? 'gain' : ''}>
            {byName(n).rows.every(Boolean) ? '✓ ' : n === pending[0] ? '→ ' : ''}
            {n}
          </span>
        ))}
      </div>
      {expanded && (
        <>
          <p>
            {t(
              'Fuori dalla classifica di Esteso. Tutti i risultati di Breve restano disponibili.',
              'Excluded from Long rankings. All Short results remain available.',
            )}
          </p>
          <p>{focus.deferred.map((a) => a.name).join(' · ')}</p>
          {partial.map((r) => (
            <div key={r.name + r.id}>
              {r.name} · E{r.id} · {r.status === 'unfinished' ? t('Limite', 'Limit') : r.status} ·{' '}
              {fmt(r.emitted)} token{t('', 's')} · {fmt(r.ms / 1000, 1)} s
            </div>
          ))}
        </>
      )}
    </div>
  )
}
