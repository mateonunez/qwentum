import { useState } from 'react'
import report from '../research/screen/phase-memory-v1.json'
import { summary } from '../research/screen/phaseMemory.js'

function FirstClose({ t }) {
  const [lane, select] = useState('long')
  const s = report.close[lane]
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Dove cambia la sequenza?', 'Where does the sequence change?')}</h2>
        <div className="fwPills hrPick">
          {['short', 'long'].map((key) => (
            <button key={key} aria-pressed={lane === key} onClick={() => select(key)}>
              {key === 'long' ? t('Esteso', 'Long') : t('Breve', 'Short')}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p>{s.arms} {t('versioni', 'versions')} × {s.questions} {t('domande', 'questions')}
            {s.missing.length > 0 && ' · ' + t('Assente ', 'Missing ') + s.missing.join(', ')}</p>
          <div className="fwReadouts">
            <div className="fwPair">
              <span>{t('Chiusure ripetute fra gli invalidi', 'Repeat closes among invalid outputs')}</span>
              <b>{s.repeated} / {s.invalid}</b>
            </div>
            <div className="fwPair">
              <span>{t('Gruppi con sequenze diverse', 'Groups with different sequences')}</span>
              <b>{s.collisions.length} / {s.shared}</b>
            </div>
          </div>
          <p>{t('Un gruppo raccoglie almeno due versioni con la stessa domanda e lo stesso numero di token di ragionamento. Escludiamo le risposte interrotte.',
            'A group contains at least two versions on the same question with the same reasoning length. Unfinished runs are excluded.')}</p>
          {s.collisions.map((c) => (
            <div key={c.id} className="fwPair">
              <strong>E{c.id} · {c.reasoning} {t('token di ragionamento', 'reasoning tokens')}</strong>
              <span>{c.count} {t('versioni. Una durata uguale non garantisce un prefisso identico.',
                'versions. Equal lengths do not guarantee an identical prefix.')}</span>
            </div>
          ))}
        </div>
      </section>
      <aside className="fwPanel">
        <h2>{t('Prova proposta', 'Proposed test')}</h2>
        <div className="pmPhase">
          <strong>H37</strong><span>H37</span>
          <strong>P112</strong><span>H37</span><span>{t('Originale', 'Original')}</span>
        </div>
        <p>{t('Alla prima chiusura del turno P112 ripristinerebbe la riga originale. Il confronto con un semplice blocco della seconda chiusura isolerebbe il contributo dei pesi.',
          'At the first close in a turn, P112 would restore the original row. Masking a second close tests whether the weight change adds value.')}</p>
        <p>{t('Il registro attuale supporta solo righe statiche.', 'The current registry supports static rows only.')}</p>
      </aside>
    </>
  )
}

export default function PhaseMemoryLab({ id, t, fmt }) {
  const [capped, cap] = useState(id === 'P115')
  const [price, setPrice] = useState(1)
  const [omit, setOmit] = useState(0)
  if (id === 'P112') return <FirstClose t={t} />
  const set = capped ? report.capped : report.all
  const rows = set.filter((r) => r.group !== omit)
  const stats = summary(rows, price)
  const bars = [
    [t('Testo', 'Text'), stats.text],
    [t('Spareggio 64D', '64D tie-break'), stats.compact],
    [t('Massimo · quattro suffissi', 'Ceiling · four suffixes'), stats.lexical],
    [t('Massimo · suffisso e 64D', 'Ceiling · suffix and 64D'), stats.ceiling],
  ]
  const magnitude = Math.max(...bars.map(([, value]) => Math.abs(value)), 1)
  const low = Math.min(...set.map((r) => summary(set.filter((x) => x !== r), price).upperPct))
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Passi seriali risparmiati', 'Serial steps saved')}</h2>
        <div className="fwPills hrPick">
          {[false, true].map((v) => (
            <button key={String(v)} aria-pressed={capped === v} onClick={() => { cap(v); setOmit(0) }}>
              {v ? t('Fino a CLOSE · H37', 'Through CLOSE · H37') : t('Prime 512 posizioni', 'First 512 positions')}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p>{rows.length} {t('tracce', 'traces')} · {fmt(stats.tokens)} token{capped && t(' · D6 senza chiusura, esclusa', ' · D6 has no observed close, excluded')}</p>
          {bars.map(([name, value], i) => (
            <div className="pmBar" key={name}>
              <div className="fwLine"><span>{name}</span><b>{fmt(value, Number.isInteger(value) ? 0 : 1)}</b></div>
              <div><i className={i >= 2 ? 'pmBound' : ''} style={{ width: Math.abs(value) / magnitude * 100 + '%' }} /></div>
            </div>
          ))}
        </div>
        <p>{t('Verde · replay causale. Viola · limite ideale con il futuro noto. Sottraiamo il costo delle verifiche dai token accettati. Nessun accesso alla cache KV.',
          'Green · causal replay. Purple · ceiling with perfect foresight. Saved steps equal accepted tokens minus checks at the selected price. No KV access.')}</p>
      </section>
      <aside className="fwPanel">
        <h2>{t('Quanto margine resta?', 'How much room is left?')}</h2>
        <label className="pmSelect">{t('Passi extra per verifica', 'Extra steps per check')}
          <select value={price} onChange={(e) => setPrice(Number(e.target.value))}>
            {[1, 0.5].map((v) => <option key={v} value={v}>{fmt(v, 1)}</option>)}
          </select>
        </label>
        <label className="pmSelect">{t('Traccia da escludere', 'Omit a trace')}
          <select value={omit} onChange={(e) => setOmit(Number(e.target.value))}>
            <option value="0">{t('Nessuna', 'None')}</option>
            {set.map((r) => <option key={r.group} value={r.group}>D{r.group}</option>)}
          </select>
        </label>
        <div className="fwReadouts" aria-live="polite">
          <div className="fwPair"><span>{t('Massimo sul testo', 'Ceiling vs text')}</span><b>{fmt(stats.upperPct, 2)}%</b></div>
          <div className="fwPair"><span>{t('Minimo escludendone una', 'Worst single omission')}</span><b>{fmt(low, 2)}%</b></div>
        </div>
        <p>{t('Obiettivo del 10% rispetto al testo. Il minimo considera ogni esclusione singola dal gruppo iniziale. Lettura, ricerca e ripristino della cache aumentano il costo.',
          'Target of 10% over text. The minimum checks every single omission from the starting set. Reading, lookup and rollback add cost.')}</p>
      </aside>
    </>
  )
}
