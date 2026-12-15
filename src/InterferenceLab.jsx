import { useState } from 'react'
import report from '../research/screen/interference-memory-v1.json' with { type: 'json' }
import { priceMemory, readMemory } from '../research/screen/interferenceMemory.js'
import './interference-lab.css'

const study = readMemory(report)
function Choices({ items, value, onChange, label }) {
  return (
    <div className="fwPills" role="group" aria-label={label}>
      {items.map(([id, name]) => (
        <button type="button" key={id} onClick={() => onChange(id)} aria-pressed={value === id}>
          {name}
        </button>
      ))}
    </div>
  )
}

function Bars({ rows, fmt, max, digits = 0 }) {
  return (
    <div className="imBars">
      {rows.map(([name, value, highlight]) => (
        <div key={name}>
          <span>{name}</span>
          <span className="imRail" aria-hidden="true">
            <i
              style={{ width: (value / max) * 100 + '%', background: highlight ? 'var(--lime)' : undefined }}
            />
          </span>
          <strong>{fmt(value, digits)}</strong>
        </div>
      ))}
    </div>
  )
}

function Retrieval({ t, fmt }) {
  const [route, setRoute] = useState('sign')
  const { example, perPrompt, dimensions, horizon, overall } = study.replay
  const winner = example.donors.reduce((a, b) => (route === 'sign' && a.agreement > b.agreement ? a : b))
  return (
    <>
      <div>
        <h3>{t('Tre occorrenze dello stesso suffisso', 'One suffix, three earlier occurrences')}</h3>
        <p>
          {t(
            `D5 · Al token ${example.end} gli ultimi ${example.suffix} token sono già comparsi tre volte. Scegli quale seguito copiare.`,
            `D5 · At token ${example.end}, the last ${example.suffix} tokens have appeared three times. Choose which continuation to copy.`,
          )}
        </p>
        <Choices
          items={[
            ['latest', t('Più recente', 'Most recent')],
            ['sign', t('Più segni in comune', 'Most matching signs')],
          ]}
          value={route}
          onChange={setRoute}
          label={t('Criterio di scelta', 'Retrieval rule')}
        />
        <div className="imDonors">
          <div>
            <span>{t('Fine', 'End')}</span>
            <span>{t('Segni uguali', 'Matching signs')}</span>
            <span>{t('Token indovinati', 'Tokens matched')}</span>
          </div>
          {example.donors.map((d) => (
            <div data-picked={d === winner} key={d.end}>
              <b>#{d.end}</b>
              <div>
                {fmt(d.agreement, 0)} / {fmt(dimensions, 0)}
                <div className="imRail">
                  <i style={{ width: (d.agreement / dimensions) * 100 + '%' }} />
                </div>
              </div>
              <div className="imTokens">
                {Array.from({ length: horizon }, (_, j) => (
                  <i key={j} aria-hidden="true" data-hit={j < d.matched} />
                ))}
                <span>
                  {d.matched}/{horizon}
                </span>
              </div>
            </div>
          ))}
        </div>
        <p aria-live="polite">
          <strong>
            #{winner.end} → {winner.matched}/{horizon}
          </strong>{' '}
          ·{' '}
          {t(
            'I segni misurano la somiglianza tra stati. Il punteggio si ferma al primo token diverso.',
            'Matching signs measure state similarity. Scoring stops at the first differing token.',
          )}
        </p>
      </div>
      <div>
        <h3>{t('Variazione per domanda', 'Change per prompt')}</h3>
        <p>
          {t(
            'Blocchi esatti di quattro token rispetto alla scelta più recente.',
            'Exact four-token blocks compared with the most recent occurrence.',
          )}
        </p>
        <div className="imNet">
          {perPrompt.map((p) => (
            <div key={p.prompt}>
              <span>{p.prompt}</span>
              <strong data-loss={p.gained < p.lost}>
                {p.gained > p.lost ? '+' : ''}
                {p.gained - p.lost}
              </strong>
              <span>
                {p.textExact} → {p.binaryExact}
              </span>
            </div>
          ))}
        </div>
        <p>
          {t(
            `In ${fmt(overall.eligible, 0)} posizioni su ${fmt(overall.anchors, 0)} c'era almeno un seguito da proporre. Le finestre si sovrappongono e provengono da sei domande con un solo seme.`,
            `At least one continuation was available at ${fmt(overall.eligible, 0)} of ${fmt(overall.anchors, 0)} positions. Windows overlap across six prompts with one seed.`,
          )}
        </p>
      </div>
    </>
  )
}

function Controls({ t, fmt }) {
  const { ambiguous, lagged, shuffled, shuffles } = study.controls
  const a = ambiguous.policies,
    b = study.readout.policies
  return (
    <>
      <div>
        <h3>{t('Che cosa aiuta a scegliere?', 'What helps pick a continuation?')}</h3>
        <p>
          {t(
            `Blocchi esatti su ${ambiguous.anchors} casi ambigui. Il seguito giusto era tra i candidati in ${ambiguous.reachable} casi.`,
            `Exact blocks across ${ambiguous.anchors} ambiguous cases. The candidates contained the correct continuation in ${ambiguous.reachable} cases.`,
          )}
        </p>
        <Bars
          fmt={fmt}
          max={ambiguous.reachable}
          rows={[
            [t('Più recente', 'Most recent'), a.recent.exact],
            [t('Voto sul blocco', 'Block vote'), a.blockVote.exact],
            [t('Contesto a 32 token', '32-token context'), a.aligned32.exact],
            [t('Coseno', 'Cosine'), a.cosine.exact],
            [t('Segni', 'Sign bits'), a.sign.exact, true],
          ]}
        />
        <p>
          {t(
            `In ${shuffles} mescolamenti delle chiavi la media è ${fmt(shuffled[0].meanExact, 1)}. Mescolando solo entro fasce di 32 token si arriva a ${fmt(shuffled[1].meanExact, 1)}. Molti candidati restano nella stessa posizione.`,
            `Across ${shuffles} key shuffles the mean is ${fmt(shuffled[0].meanExact, 1)}. Shuffling within 32-token age bands gives ${fmt(shuffled[1].meanExact, 1)}. Many candidates stay in place.`,
          )}
        </p>
        <h3>{t('Se spostiamo gli stati', 'Shifting the states')}</h3>
        <p>
          {t(
            `Spostiamo indietro entrambe le chiavi. Restano ${lagged.anchors} casi confrontabili. La recenza da sola ne centra ${lagged.policies.recent.exact}.`,
            `Shift both keys back. Of ${lagged.anchors} comparable cases, recency alone gets ${lagged.policies.recent.exact} right.`,
          )}
        </p>
        <div className="imLags">
          {[0, 1, 2, 4, 8].map((lag) => (
            <div key={lag}>
              <span>{lag ? '−' + lag : '0'} tok</span>
              <strong>{lagged.policies['lag' + lag].exact}</strong>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h3>{t('Memoria temporanea', 'Temporary memory')}</h3>
        <p>
          {t(
            `Su tutte le ${fmt(study.readout.anchors, 0)} posizioni, ogni sequenza già completa può votare per un seguito attraverso i segni del suo stato.`,
            `Across all ${fmt(study.readout.anchors, 0)} positions, each completed sequence can vote for a continuation through its state signs.`,
          )}
        </p>
        <Bars
          fmt={fmt}
          max={b.binary.full}
          rows={[
            [t('Somma globale', 'Global sum'), b.globalSum.full],
            [t('Somma sul suffisso', 'Suffix sum'), b.suffixSum.full],
            [t('Media sul suffisso', 'Suffix mean'), b.suffixMean.full],
            [t('Singola occorrenza', 'Single occurrence'), b.binary.full, true],
          ]}
        />
        <p>
          {t(
            `Il recupero globale in caso di astensione sale a ${b.fallbackMean.full}, con ${fmt(b.fallbackMean.attempts - b.binary.attempts, 0)} verifiche in più nella simulazione.`,
            `Falling back to global retrieval on abstention reaches ${b.fallbackMean.full} with ${fmt(b.fallbackMean.attempts - b.binary.attempts, 0)} additional simulated checks.`,
          )}
        </p>
        <h3>{t('Sequenze mai viste', 'Unseen sequences')}</h3>
        <p>
          <strong>
            {b.positionSum.novelFull}/{b.positionSum.novelOffers}
          </strong>{' '}
          ·{' '}
          {t(
            'Blocchi nuovi indovinati combinando i token posizione per posizione. Il recupero esatto può solo riusare ciò che è già apparso.',
            'New blocks predicted correctly by combining tokens position by position. Exact retrieval can only reuse a block already seen.',
          )}
        </p>
      </div>
    </>
  )
}

function Costs({ t, fmt }) {
  const [gate, setGate] = useState(1)
  const [check, setCheck] = useState(1)
  const [rollback, setRollback] = useState(0)
  const [key, setKey] = useState(0)
  const { serial, binary, best, same, maxKeyCost } = priceMemory(study, gate, check, rollback, key)
  const ledger = study.replay.nonOverlap
  const row = study.budget.find((r) => r.minSuffix === gate).binary
  return (
    <>
      <div>
        <h3>{t('Quanto può costare una verifica?', 'How expensive can a check be?')}</h3>
        <p>
          {t(
            'Un passo seriale vale 1. Varia i costi ipotetici e la lunghezza minima del suffisso.',
            'One serial step costs 1. Vary hypothetical costs and the minimum suffix length.',
          )}
        </p>
        <Choices
          items={study.budget.map((r) => [r.minSuffix, r.minSuffix + ' tok'])}
          value={gate}
          onChange={setGate}
          label={t('Suffisso minimo', 'Minimum suffix')}
        />
        {[
          [t('Verifica di un blocco', 'Block check'), check, setCheck, 1, 2.5, 0.01],
          [t('Ripristino dopo un errore', 'Rollback on any miss'), rollback, setRollback, 0, 1, 0.01],
          [t('Chiavi per posizione', 'Key cost per position'), key, setKey, 0, 0.1, 0.001],
        ].map(([label, v, set, min, max, step]) => (
          <label className="imSlider" key={label}>
            {label}
            <strong>{fmt(v, step === 0.001 ? 3 : 2)}</strong>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={v}
              onChange={(e) => set(e.target.valueAsNumber)}
            />
          </label>
        ))}
        <p>
          {t(
            `Con i segni, ${fmt(row.singles, 0)} passi singoli e ${fmt(row.checks, 0)} verifiche. ${fmt(row.rejected, 0)} verifiche hanno almeno un token diverso.`,
            `Sign retrieval uses ${fmt(row.singles, 0)} singles and ${fmt(row.checks, 0)} checks. ${fmt(row.rejected, 0)} checks include a mismatch.`,
          )}
        </p>
      </div>
      <div>
        <h3>{t('Costo simulato in passi seriali', 'Simulated cost in serial steps')}</h3>
        <Bars
          rows={[
            [t('Seriale', 'Serial'), serial],
            [t('Testo a pari soglia', 'Text at same gate'), same.cost],
            [t('Miglior testo', 'Best text') + ' · ' + best.gate + ' tok', best.cost],
            [t('Segni', 'Sign bits'), binary, true],
          ]}
          fmt={fmt}
          max={Math.max(serial, binary, same.cost)}
          digits={1}
        />
        <p aria-live="polite">
          {t('Costo rispetto al seriale', 'Cost vs serial')}{' '}
          <strong data-loss={binary > serial}>{fmt((binary / serial - 1) * 100, 2)}%</strong>
          <br />
          {t('Rispetto al miglior testo', 'Vs best text')}{' '}
          ({best.mode === 'text' ? t('recenza', 'recency') : t('contesto a 32 token', '32-token context')}){' '}
          <strong data-loss={binary > best.cost}>{fmt((binary / best.cost - 1) * 100, 2)}%</strong>
        </p>
        <p>
          {maxKeyCost > 0
            ? t(
                `Per battere entrambi i riferimenti, le chiavi devono costare meno di ${fmt(maxKeyCost * 100, 2)}% di un passo per posizione.`,
                `To beat both references, key costs must stay below ${fmt(maxKeyCost * 100, 2)}% of one step per position.`,
              )
            : t(
                'Con queste impostazioni i segni non battono entrambi i riferimenti nemmeno con chiavi gratuite.',
                'At these settings sign retrieval cannot beat both references even with free keys.',
              )}
        </p>
        <details>
          <summary>{t('Come contiamo i turni', 'Round accounting')}</summary>
          <p>
            {t(
              `Il miglior testo è il controllo più economico tra due regole e quattro soglie. Con suffisso minimo di un token si passa da ${fmt(ledger.text.rounds, 0)} turni per recenza a ${fmt(ledger.binary.rounds, 0)} per i segni. Il costo limite per verifica rispetto al seriale è ${fmt(ledger.serialBreakEven, 3)} passi. Includendo la coda di ogni traccia il risparmio scende da ${ledger.savedRounds} a ${ledger.fullSavedRounds} turni su ${fmt(ledger.fullPositions, 0)} posizioni e il limite è ${fmt(ledger.fullSerialBreakEven, 3)}. Entrambi escludono gli altri costi.`,
              `Best text selects the cheapest of two rules and four thresholds. With a one-token minimum, rounds go from ${fmt(ledger.text.rounds, 0)} for recency to ${fmt(ledger.binary.rounds, 0)} for signs. The check cost limit against serial is ${fmt(ledger.serialBreakEven, 3)} steps. Including each tail reduces the savings from ${ledger.savedRounds} to ${ledger.fullSavedRounds} rounds across ${fmt(ledger.fullPositions, 0)} positions and sets the limit at ${fmt(ledger.fullSerialBreakEven, 3)}. Both exclude overhead.`,
            )}
          </p>
        </details>
      </div>
    </>
  )
}

export default function InterferenceLab({ t, fmt }) {
  const [page, setPage] = useState(0)
  if (!study)
    return <p role="alert">{t('Replay mancante o incoerente.', 'Missing or inconsistent replay.')}</p>
  const { overall: o, ambiguous: a } = study.replay
  const View = [Retrieval, Controls, Costs][page]
  return (
    <section className="fwPanel imLab">
      <div className="fwLine">
        <h2>{t('Memoria per interferenza', 'Interference Memory')}</h2>
        <Choices
          items={[
            [0, t('Recupero', 'Retrieval')],
            [1, t('Controlli', 'Controls')],
            [2, t('Costi', 'Costs')],
          ]}
          value={page}
          onChange={setPage}
          label={t('Esplora il replay', 'Explore replay')}
        />
      </div>
      <p className="imMeta">
        UD-IQ3_XXS ·{' '}
        {t('Replay iniziale · Sei tracce · Costi simulati', 'Initial replay · Six traces · Simulated costs')}
      </p>
      <div className="imStats">
        <div>
          <span>{t('Blocchi esatti · testo → segni', 'Exact blocks · text → signs')}</span>
          <b>
            {o.textExact} → {o.binaryExact}
          </b>
        </div>
        <div>
          <span>{t('Vantaggi e perdite', 'Gains and losses')}</span>
          <b>
            +{o.gained} <span>−{o.lost}</span>
          </b>
        </div>
        <div>
          <span>{t('Suffissi ambigui', 'Ambiguous suffixes')}</span>
          <b>
            {a.textExact} → {a.binaryExact} <small>/ {a.anchors}</small>
          </b>
        </div>
      </div>
      <div className="imContent">
        <View t={t} fmt={fmt} />
      </div>
    </section>
  )
}
