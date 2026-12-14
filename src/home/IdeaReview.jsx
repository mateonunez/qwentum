import { useState } from 'react'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import { ResearchLinks } from '../science/ResearchLinks.jsx'
import { entries, panels, eligibility, registered, gpqaOnly, recommended } from './variants.js'
import { arm } from './benchWorkspace.js'
import { labLink } from '../lab/contract.js'

export default function IdeaReview({ lang, plan, toggle, configure }) {
  const { t, fmt } = lang
  const [panel, switchTo] = useState('short')
  const [pair, pick] = useState(() => [...new Set([...plan.variants.slice(1), ...recommended])].slice(0, 2))
  const [id, choose] = useState(pair[0])
  const codes = ['Original', ...pair]
  const current = entries[id]
  const budget = panels[panel].budget
  const active = plan.variants.includes(id)
  const replace = (index, code) => {
    pick(pair.map((v, i) => (i === index ? code : v)))
    choose(code)
  }
  const locale = t('it', 'en')
  const value = (n) => (Number.isSafeInteger(n) && n >= 0 ? fmt(n) : '—')
  const metrics = [
    [
      t('Corrette', 'Correct'),
      (p) => (Number.isSafeInteger(p.correct) && p.n > 0 ? value(p.correct) + '/' + value(p.n) : '—'),
    ],
    [t('Errate', 'Wrong'), (p) => value(p.wrong)],
    [t('Non valide', 'Invalid'), (p) => value(p.invalid)],
    [t('Incomplete', 'Unfinished'), (p) => value(p.unfinished)],
    [t('Errate → corrette', 'Wrong → correct'), (p) => value(p.vsOriginal?.corrections)],
    [t('Recuperate¹', 'Recovered¹'), (p) => value(p.vsOriginal?.recovered)],
    [t('Corrette perse', 'Correct lost'), (p) => value(p.vsOriginal?.lost)],
    [t('Nuove errate', 'New wrong answers'), (p) => value(p.vsOriginal?.newWrong)],
    [t('Token di ragionamento', 'Reasoning tokens'), (p) => value(p.reasoning)],
    [
      t('Tempo attivo', 'Active time'),
      (p) => (Number.isFinite(p.activeMs) ? fmt(p.activeMs / 1000, 1) + ' s' : '—'),
    ],
  ]
  return (
    <div className="bxIdeas">
      <div className="hmLine">
        <h3>{t('GPQA in archivio', 'Archived GPQA')}</h3>
        <div className="hmPills">
          {['short', 'long'].map((s) => (
            <button key={s} onClick={() => switchTo(s)} aria-pressed={s === panel}>
              {s === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long')}
            </button>
          ))}
        </div>
      </div>
      <p>
        {value(budget)}{' '}
        {t(
          'token massimi · Scegli una colonna per leggere il metodo.',
          'token cap · Pick a column to read about the method.',
        )}
      </p>
      <div className="bxCompare">
        {pair.map((code, i) => (
          <label key={i}>
            {t('Ipotesi', 'Hypothesis')} {i + 1}
            <select value={code} onChange={(event) => replace(i, event.target.value)}>
              {Object.entries(entries)
                .filter(([v]) => v !== 'Original' && v !== pair[1 - i])
                .map(([v, r]) => (
                  <option key={v} value={v}>
                    {v} · {r.title[locale]}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <table className="bxHistory">
        <thead>
          <tr>
            <th scope="col">{t('Versione', 'Version')}</th>
            {codes.map((code) => (
              <th key={code} scope="col">
                <button aria-pressed={code === id} onClick={() => choose(code)}>
                  {arm(code, t)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map(([label, render]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {codes.map((code) => {
                const counts = entries[code].panels[panel]
                return (
                  <td key={code} className={code === id ? 'bxSelected' : ''}>
                    {counts?.digest && counts.n === panels?.[panel]?.n ? render(counts) : '—'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="bxFootnote">
        {t(
          '¹ Risposte incomplete o non valide diventate corrette. Le variazioni sono rispetto a Originale, sulle stesse domande.',
          '¹ Unfinished or invalid answers that became correct. Changes are relative to Original on the same questions.',
        )}{' '}
        {t(
          'Sono inclusi i supplementi successivi al catalogo. Il trattino indica un dato assente o non applicabile.',
          'Includes supplements completed after the catalog edition. A dash means unavailable or inapplicable.',
        )}
      </p>
      {current ? (
        <div key={id} className="bxInterpret">
          <h3>
            {arm(id, t)} · {current.title[locale]}
          </h3>
          <p>{current.summary[locale]}</p>
          {id === 'H33.1' && <p className="bxWarning">{gpqaOnly(t)}</p>}
          {registered(id) && (
            <div className="hmLine bxCriterion">
              <strong>{eligibility(id, t)}</strong>
              <button type="button" className="hmBtn" aria-pressed={active} onClick={() => toggle(id)}>
                {active
                  ? t('Rimuovi dalla bozza', 'Remove from draft')
                  : t('Aggiungi alla bozza', 'Add to draft')}
              </button>
            </div>
          )}
          <div className="hmLine">
            <a href={'#hypotheses/' + id + '/' + locale} target="_blank" rel="noreferrer">
              {t('Apri scheda', 'Open record')} <ArrowUpRight />
            </a>
            <a href={labLink(id, locale)} target="_blank" rel="noreferrer">
              {t('Apri nel Lab', 'Open in Lab')} <ArrowUpRight />
            </a>
            {id !== 'Original' && (
              <a href={'#home/propose/' + id + '/' + locale} target="_blank" rel="noreferrer">
                {t('Crea una variante', 'Draft a variant')} <ArrowUpRight />
              </a>
            )}
          </div>
          <ResearchLinks id={id} lang={locale} newTab />
        </div>
      ) : (
        <p role="status">{t('Scheda assente in questa edizione.', 'No record in this edition.')}</p>
      )}
      <div className="bxPlanNote">
        <span>
          {t('Bozza', 'Draft')} · {plan.variants.map((v) => arm(v, t)).join(' + ')}
        </span>
        <button className="hmBtn" onClick={configure}>
          {t('Rivedi piano', 'Review plan')}
          <ArrowRight />
        </button>
      </div>
    </div>
  )
}
