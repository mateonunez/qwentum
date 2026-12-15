import { useState } from 'react'
import { readStudy } from '../research/screen/firstPassage.js'
import report from '../research/screen/first-passage-susceptibility-v1.json'
import './first-passage.css'

const grades = {
  correct: ['✓ Corretta', '✓ Correct'],
  wrong: ['× Errata', '× Wrong'],
  invalid: ['! Formato', '! Invalid'],
  unfinished: ['… Limite', '… Unfinished'],
}

const data = readStudy(report)

export default function FirstPassageLab({ t, fmt }) {
  const [q, choose] = useState(49)
  const [index, highlight] = useState(0)
  const [metric, setMetric] = useState('chi')
  if (!data) return <p role="alert">{t('Dati P116 incompleti o incoerenti.', 'Incomplete or inconsistent P116 data.')}</p>
  const group = data.groups.find(g => g.question === q)
  const { lane, points, edges } = group
  const stats = data.lanes[lane]
  const point = points[index]
  const edge = edges.find(e => e.t === point.t)
  const next = points[index + 1]
  const panel = lane === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long')
  const labels = {
    chi: t('Suscettibilità χ', 'Susceptibility χ'),
    motion: t('Movimento', 'Motion'),
    gap: t('Margine', 'Gap'),
  }
  const ceiling = Math.max(...points.map(p => p[metric]))
  const dec = n => fmt(n, 3)
  return <>
    <section className="fwPanel fpStudy">
      <div className="fwLine">
        <h2>{t('Un token in più cambia il risultato?', 'Does one more token change the outcome?')}</h2>
        <span className="fpCaption">GPQA · {panel}</span>
      </div>
      <div className="fwPills fpTabs" aria-label={t('Domanda', 'Question')}>
        {data.groups.map(g => <button key={g.question} aria-pressed={q === g.question}
          onClick={() => { choose(g.question); highlight(0) }}>E{g.question}</button>)}
      </div>
      <div className="fwLine">
        <label>{t('Prima di CLOSE', 'Before CLOSE')}
          <select value={metric} onChange={e => setMetric(e.target.value)}>
            {Object.entries(labels).map(([m, label]) => <option key={m} value={m}>{label}</option>)}
          </select>
        </label>
        <span className="fpCaption">{t('Altezza relativa alla domanda', 'Scaled to this question')}</span>
      </div>
      <div className="fpPlot" style={{ '--columns': points.length }}>
        {points.map((p, i) => <button key={p.t} aria-pressed={i === index} onClick={() => highlight(i)}>
          <span className="fpCaption">{p.anchor ? t('Replica', 'Replay') : t('Nuovo', 'New')}</span>
          <b>{dec(p[metric])}</b>
          <span className="fpWell"><span style={{ height: (ceiling ? 100 * p[metric] / ceiling : 0) + '%' }} /></span>
          <strong>{p.t}</strong>
          <span className={'fpGrade ' + p.status}>{t(...grades[p.status])}</span>
        </button>)}
      </div>
      <div className="fpCaption">{t('Token di ragionamento prima della chiusura forzata. Seleziona una colonna.', 'Reasoning tokens before forced closure. Select a column.')}</div>
      <div className="fpDetail" aria-live="polite">
        <b>{point.t}{next ? ' → ' + next.t : ''} · {edge
          ? edge.flip ? t('Cambia la correttezza', 'Correctness flips') : t('Correttezza invariata', 'Same correctness')
          : next ? t('Confronto escluso', 'Excluded comparison') : t('Fine della finestra', 'End of window')}</b>
        <p>{point.anchor ? t('Replica identica a ', 'Exact replay of ') + point.anchor : t('Nuovo punto interno', 'New interior point')}
          {' · '}{point.emitted} {t('token totali', 'total tokens')} · {fmt(point.activeMs / 1000, 2)} {t('s attivi', 'active s')}</p>
        <p>{point.t} {t('di ragionamento', 'reasoning')} + 1 CLOSE + {point.emitted - point.t - 1}{' '}
          {t('dopo la chiusura', 'after closure')} {point.ended ? t('(fine inclusa)', '(including end token)') : t('(limite)', '(cap)')}</p>
        <div className="fpCaption">χ {dec(point.chi)} · {labels.motion} {dec(point.motion)} · {labels.gap} {dec(point.gap)}</div>
      </div>
    </section>
    <aside className="fwPanel">
      <h2>{panel} · {t('Capacità di previsione', 'Predictive value')}</h2>
      <p>{t('χ dovrebbe essere più alta subito prima di un cambio di correttezza. Ogni confronto usa due passi consecutivi.', 'χ should be higher just before correctness flips. Each comparison uses consecutive steps.')}</p>
      <div className="fpStats">
        <div><span>{t('Cambi / coppie valide', 'Flips / valid pairs')}</span><b>{stats.flips} / {stats.pairs}</b></div>
        <div><span>{t('Coppie escluse', 'Excluded pairs')}</span><b>{stats.excluded}</b></div>
        <div><span>{t('Domande informative', 'Informative questions')}</span><b>{stats.informative}</b></div>
      </div>
      <div className="fwInsight">
        <h3>{t('Quanto spesso il segnale ordina bene i passi?', 'How often does the signal rank steps correctly?')}</h3>
        <div className="fpStats">
          {Object.entries({ chi: labels.chi, motion: labels.motion, inverseGap: t('Margine inverso', 'Inverse gap'), constant: t('Costante', 'Constant') })
            .map(([k, label]) => <div key={k}><span>{label}</span>
              <b>{stats.scores[k] == null ? '—' : fmt(100 * stats.scores[k], 1) + '%'}</b>
            </div>)}
        </div>
        <p className="fpCaption">{t(
          'Servono sia cambi sia passi stabili nella stessa domanda. Una parità vale metà. Ogni domanda pesa uguale. Trattino per dati insufficienti.',
          'A question needs both flips and stable steps. Ties count half. Questions have equal weight. A dash means insufficient data.',
        )}</p>
      </div>
      <details className="fwInsight">
        <summary>{t('Costo dei 19 punti', 'Cost of all 19 points')}</summary>
        <p>{fmt(report.calls, 0)} {t('passi del motore', 'engine steps')} · {fmt(report.elapsedSeconds, 1)} s {t('totali', 'elapsed')} · {fmt(report.pauseSeconds, 1)} s {t('di pausa', 'paused')}.</p>
        <p>{t('Il costo include il ricalcolo dei prefissi. I tempi delle singole risposte escludono le pause programmate e il monitoraggio.', 'The cost includes repeated prefix computation. Per-answer times exclude scheduled pauses and monitoring.')}</p>
      </details>
    </aside>
  </>
}
