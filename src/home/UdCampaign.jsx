import { useState, useEffect } from 'react'
import { ArrowUpRight } from 'lucide-react'
import budget from '../../benchmark/bench-ud-budget-v1.json' with { type: 'json' }
import full from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { localRead } from '../unifiedView.js'
import { seal, taskDraft, validate } from './contracts.js'
import './udCampaign.css'

export function useCampaign(enabled = true) {
  const [record, set] = useState(null)
  useEffect(() => {
    if (!enabled) return
    const request = new AbortController()
    const preview = seal(taskDraft())
    let timer
    async function read() {
      try {
        const { state, extended, tasks, research } = import.meta.env.DEV
          ? await localRead('bench/ud-campaign', request.signal)
          : {}
        const pilot = tasks ? await validate(tasks) : await preview
        if (!request.signal.aborted) set(prev =>
          prev?.state === state && prev?.extended === extended && prev?.pilot?.digest === pilot.digest
            && prev?.assigned === !!tasks && prev?.research?.phase === research?.phase
            && prev?.research?.completed === research?.completed
            ? prev : { state, extended, pilot, assigned: !!tasks, research })
      } catch {
        if (!request.signal.aborted)
          set((prev) => ({ ...prev, state: 'unavailable' }))
      }
      if (!request.signal.aborted && import.meta.env.DEV)
        timer = setTimeout(read, document.hidden ? 30000 : 5000)
    }
    read()
    return () => { request.abort(); clearTimeout(timer) }
  }, [enabled])
  return enabled ? record : {}
}

export function campaignPlan(record, section, saved) {
  if (section.startsWith('home/ud-future')) return future
  if (section.startsWith('home/ud-all')) return full
  if (section === 'home/ud-tasks-128') return budget
  if (section.startsWith('home/ud-tasks')) return record?.pilot
  return saved
}

export function Development({ t, progress }) {
  const { phase, completed, total } = progress
  const labels = {
    planned: t('Dopo GPQA Breve', 'After GPQA Short'),
    preparing: t('Verifica del modello', 'Checking model'),
    calibration: t('Calibrazione · ripristino e campionamento', 'Calibration · restoration and sampling'),
    pilot: t('P118 · Convergenza semantica', 'P118 · Semantic convergence'),
    serial: t('P117 · Sequenza di riferimento', 'P117 · Reference stream'),
    text: t('P117 · Controllo testuale', 'P117 · Text control'),
    signs: t('P117 · Memoria per interferenza', 'P117 · Interference memory'),
    repeat: t('P117 · Replica del riferimento', 'P117 · Reference repeat'),
    complete: t('Prove di sviluppo concluse', 'Development tests complete'),
    review: t('Verifica richiesta', 'Review required'),
    unavailable: t('Stato non disponibile', 'Status unavailable'),
  }
  const lang = t('it','en')
  return (
    <aside className="udResearch">
      <span><b>Future-Weight Programming</b>
        <small>{t('Sviluppo · Fuori classifica', 'Development · Unranked')}</small>
      </span>
      <span role="status">{labels[phase]}{total > 0 && <b> · {completed}/{total}</b>}</span>
      <span>
        {['P118','P117'].map(id => (
          <a key={id} href={'#lab/future/' + id + '/' + lang}>{id} <ArrowUpRight aria-hidden="true" /></a>
        ))}
      </span>
    </aside>
  )
}
