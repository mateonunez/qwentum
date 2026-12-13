import { useState } from 'react'
import {
  topics as fields,
  proposals,
  requirements,
  decision,
  ceiling,
  verificationCost,
} from '../research/screen/proposals.js'
import { policy } from '../research/screen/evaluate.js'
import counts from '../research/screen/ceilings.json'
import rivals from '../research/screen/challengers.json'
import sky from '../research/screen/sky-result.json'
import regret from '../research/screen/regret-result.json'
import FutureEvidence from './FutureEvidence.jsx'
import {futureLink} from '../research/screen/futureProposals.js'

export default function ProposalExplorer({ t, refine }) {
  const [field, setField] = useState('')
  const [needs, setNeeds] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [status, setStatus] = useState('')
  const [beta, setBeta] = useState(verificationCost)
  const labels = {
    offline: t('Replay offline', 'Offline replay'),
    open: t('Da misurare', 'To measure'),
    region: t('Solo copertura', 'Coverage only'),
    bounded: t('Sotto soglia', 'Below target'),
    blocked: t('Incompatibili', 'Incompatible'),
  }
  const descriptions = {
    copy: t('Successore già visto dello stesso token', 'Known follower of the same token'),
    repeat: t('Ripetizione a distanza fissa', 'Fixed offset repeat'),
    recent: t('Ultimi 16 token', 'Last 16 tokens'),
    table: t('Una proposta fissa per token a ogni turno', 'One fixed suggestion per token every round'),
    context: t(
      `Al massimo ${sky.primary.total.oracle} salti non sovrapposti su ${counts.tokens} token.`,
      `At most ${sky.primary.total.oracle} non-overlapping skips over ${counts.tokens} tokens.`,
    ),
    region: t(
      'Due alternative storiche. Misura la copertura, poi valuta il costo di verificarle insieme.',
      'Two historical alternatives. Measure coverage, then price joint verification.',
    ),
    encoding: t(
      'Gli embedding locali usano BF16 e non hanno codici a scala zero.',
      'Local BF16 embeddings have no zero-scale codes.',
    ),
  }
  const fmt = (v, d = 2) =>
    v.toLocaleString(t('it-IT', 'en-US'), { maximumFractionDigits: d, minimumFractionDigits: d })
  const reset = (key) => {
    setField('')
    setNeeds('')
    setQuery('')
    setStatus(key)
    setSelected('')
  }
  const match = query.trim().toLowerCase()
  const order = Object.keys(labels)
  const priority = (p) => order.indexOf(decision(p.kind, beta))
  const shown = proposals
    .filter(
      (p) =>
        (!status || decision(p.kind, beta) === status) &&
        (!field || p.field === Number(field)) &&
        (!needs || p.needs === needs) &&
        [p.id, ...p.title, ...p.how, ...p.test, p.formula].join(' ').toLowerCase().includes(match),
    )
    .sort((a, b) => priority(a) - priority(b))
  const active = shown.find((p) => p.id === selected) ?? shown[0]
  const limit = active && ceiling(active.kind, beta)
  const possible = active && rivals.bounds[active.id]?.pairs.reduce((a, b) => a + b, 0)
  const copies = counts.copy.reduce((a, b) => a + b, 0)
  return (
    <section className="panel hsIdeas">
      <div className="hsLine">
        <h2>
          {t('Ipotesi sul prossimo token', 'Next-token proposals')} · {shown.length} / {proposals.length}
        </h2>
        <button className="outline" onClick={() => reset('')}>
          {t('Tutte le idee', 'All ideas')}
        </button>
      </div>
      <p>
        {t(
          'Limiti e simulazioni su sei tracce di sviluppo Qwen4. Nessun nuovo punteggio GPQA.',
          'Bounds and simulations on six Qwen4 development traces. No new GPQA scores.',
        )}
      </p>
      <div className="hsCounts">
        {Object.entries(labels).map(([key, title]) => (
          <button key={key} aria-pressed={status === key} onClick={() => reset(key === status ? '' : key)}>
            <b>{proposals.filter((p) => decision(p.kind, beta) === key).length}</b>
            {title}
          </button>
        ))}
      </div>
      <FutureEvidence t={t} fmt={fmt} />
      <details className="hsBound">
        <summary>
          {t('Quanto può farci risparmiare una proposta perfetta?', 'How much can a perfect proposal save?')} ·
          β = {fmt(beta, 5)}
        </summary>
        <p>
          {t(
            'Un turno verifica un token e può accettarne uno in più. Il costo aggiuntivo β è espresso in frazioni di turno. Il calcolo ignora il costo della previsione.',
            'A round verifies one token and may accept one extra. The incremental cost β is in units of one round. The calculation ignores predictor cost.',
          )}
        </p>
        <p>
          {t(
            'Copiando solo successori dello stesso token già visti nella traccia, anche un oracolo evita al massimo',
            'Copying only followers already seen for this token in this trace, even an oracle can skip at most',
          )}{' '}
          {copies}/{counts.tokens} {t('turni. Risparmio massimo', 'rounds. Maximum saving')}{' '}
          {fmt(ceiling('copy', beta))}% · {t('obiettivo', 'target')} {policy.minTime}%.
        </p>
        <div className="hsTools">
          <input
            type="range"
            min="0"
            max="1"
            step="0.00001"
            value={beta}
            aria-label={t('Costo ipotizzato', 'Assumed cost')}
            onChange={(e) => {
              setBeta(Number(e.target.value))
              setStatus('')
            }}
          />
          <button
            className="outline"
            onClick={() => {
              setBeta(verificationCost)
              setStatus('')
            }}
          >
            {t('Ripristina costo', 'Reset cost')}
          </button>
        </div>
        <p>
          {t(
            'Variando il costo cambiano i gruppi. Le proposte che modificano la verifica vanno rivalutate al loro costo effettivo.',
            'Groups depend on cost. Reassess methods that change verification at their actual cost.',
          )}
        </p>
      </details>
      <div className="hsTools">
        <select
          aria-label={t('Disciplina', 'Discipline')}
          value={field}
          onChange={(e) => setField(e.target.value)}
        >
          <option value="">{t('Tutte le discipline', 'All disciplines')}</option>
          {fields.map(([it, en], n) => (
            <option key={en} value={n}>
              {t(it, en)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('Dati necessari', 'Requirements')}
          value={needs}
          onChange={(e) => setNeeds(e.target.value)}
        >
          <option value="">{t('Tutti i requisiti', 'All requirements')}</option>
          {Object.entries(requirements).map(([code, labels]) => (
            <option key={code} value={code}>
              {t(...labels)}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label={t('Cerca idea', 'Search ideas')}
          placeholder={t('ID o parola', 'ID or keyword')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {active ? (
        <div className="hsIdeaLayout">
          <div className="hsIdeaNav" key={[status, field, needs, query].join('/')}>
            {shown.map((p) => (
              <button
                type="button"
                key={p.id}
                aria-pressed={p.id === active.id}
                onClick={() => setSelected(p.id)}
              >
                <span>{p.id}</span>
                {t(...p.title)}
              </button>
            ))}
          </div>
          <article className="hsCard" aria-live="polite">
            <p>
              {t(...fields[active.field].slice(0, 2))} · {t(...requirements[active.needs])}
            </p>
            <h3>
              {active.id} · {t(...active.title)}
            </h3>
            <p>
              {labels[decision(active.kind, beta)]} ·{' '}
              {possible == null
                ? active.finding ? t(...active.finding) : descriptions[active.kind]
                : t(
                    `Contro appena ${rivals.rows} righe di uscita restano al massimo ${possible} salti su ${counts.tokens} token`,
                    `Against just ${rivals.rows} output rows, at most ${possible} skips remain over ${counts.tokens} tokens`,
                  )}
              {limit != null && <> · ≤ {fmt(limit)}%</>}
            </p>
            <code>{active.formula}</code>
            <p>{t(...active.how)}</p>
            {active.kind === 'future' && <>
              <p>{t(...active.prediction)}</p>
              <b>{t('Controllo','Control')}</b>
              <p>{t(...active.control)}</p>
              <a href={futureLink(active.id,t('it','en'))}>{t('Esplora il piano in Lab','Explore the plane in Lab')} ↗</a>
            </>}
            {active.id === 'P028' && (
              <>
                <p>
                  {t(
                    `Su ${counts.tokens-counts.traces} transizioni il token giusto compare ${sky.primary.total.anywhere} volte nell’intero atlante, ${sky.primary.total.covered} nella zona scelta. Vince ${sky.primary.total.top1} volte.`,
                    `Over ${counts.tokens-counts.traces} transitions, the right token appears ${sky.primary.total.anywhere} times anywhere in the atlas, ${sky.primary.total.covered} in the selected cell. It wins ${sky.primary.total.top1} times.`,
                  )}
                </p>
                <p>
                  {t(
                    `Su ${sky.primary.total.stableOffers} proposte il filtro di stabilità indovina ${sky.primary.total.stableHits} volta. Il solo margine ne indovina ${sky.primary.total.matchedMarginHits}.`,
                    `With ${sky.primary.total.stableOffers} offers, the stability filter gets ${sky.primary.total.stableHits} right. Margin alone gets ${sky.primary.total.matchedMarginHits}.`,
                  )}
                </p>
              </>
            )}
            {active.id === 'P086' && (
              <p>{t(
                `Scartata questa versione. Su ${regret.total.informative} scelte fra tre o quattro candidati, la coppia robusta copre ${regret.total.activeRobust} casi. Il punto medio ne copre ${regret.total.activeMidpoint}.`,
                `This version failed. Over ${regret.total.informative} decisions among three or four candidates, the robust pair covers ${regret.total.activeRobust} cases. The midpoint covers ${regret.total.activeMidpoint}.`,
              )}</p>
            )}
            <b>{t('Come smentirla', 'How to refute it')}</b>
            <p>{t(...active.test)}</p>
            {refine && <button className="hmBtn" onClick={()=>refine(active)}>{t('Raffina questa proposta','Refine this proposal')}</button>}
            <a target="_blank" rel="noopener noreferrer" href={active.source}>
              {t('Fonte di ispirazione', 'Source of inspiration')} ↗
            </a>
          </article>
        </div>
      ) : (
        <p>{t('Nessuna proposta con questi filtri.', 'No proposals match these filters.')}</p>
      )}
    </section>
  )
}
