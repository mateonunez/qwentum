import { useState } from 'react'
import { ChevronDown, ArrowUpRight } from 'lucide-react'
import { temporalPlans, paired, initialShifts } from './temporalGpqa.js'
import { hint } from './UltimaTips.jsx'
import './temporal.css'

const [, followup, interference] = temporalPlans
const laneName = (index, t) => (index ? t('Esteso', 'Long') : t('Breve', 'Short'))
const slug = (t) => t('/it', '/en')
function label(status, t, plan) {
  if (status === 'queued' && plan === followup) return t('Dopo H16.5', 'After H16.5')
  if (status === 'queued' && plan === interference) return t('Dopo H31.4', 'After H31.4')
  return (
    {
      queued: t('Dopo Esteso', 'After Long'),
      'waiting-power': t('In attesa del 70%', 'Waiting for 70%'),
      starting: t('Avvio', 'Starting'),
      running: 'Live',
      interrupted: t('Interrotto', 'Interrupted'),
      complete: t('Completato', 'Complete'),
    }[status] ?? t('In attesa', 'Pending')
  )
}
export function TemporalEvidence({ name, temporal, lang }) {
  const { t, fmt } = lang
  const plan = temporalPlans.find((p) => p.arms.includes(name))
  const batch = temporal?.batches[temporalPlans.indexOf(plan)]
  const a = plan.audit[name]
  return (
    <div className="tempEvidence">
      <strong>{t(...plan.info[name].title)}</strong>
      <code>{plan.info[name].rule}</code>
      <p>
        {plan === interference
          ? t(
              'Una sola riga Q8 di chiusura, fissa durante il test. Le tre varianti mantengono gli stessi punti di arresto di H31 sui sei esempi di sviluppo. Per isolare il segnale iniziale confronta H38.1 sia con la miscela fissa sia con il segno inverso.',
              'One fixed Q8 closing row. All three keep the H31 stops on six development examples. To isolate the initial signal, compare H38.1 with both the fixed mixture and the reversed sign.',
            )
          : name === 'H31.4'
            ? t(
                'In sviluppo cerca due checkpoint corretti consecutivi. I due punti non garantiscono stabilità fra le letture. Controlliamo gli errori anticipati rispetto a H31.',
                'Development looks for two consecutive correct checkpoints. These do not imply stability between observations. Check earlier errors against H31.',
              )
            : t(
                'Solo 4 dei 30 passaggi di sviluppo distinguono fermarsi dal continuare. Questi dati misurano la calibrazione. La correttezza va verificata su GPQA.',
                'Only 4 of 30 development transitions distinguish stopping from continuing. The checks below measure calibration. GPQA measures answer quality.',
              )}
      </p>
      <div>
        {fmt(a.constraints)} {t('vincoli', 'constraints')} × {a.scales.length}{' '}
        {t('intensità Q8', 'Q8 strengths')} · {t('Margine minimo', 'Minimum margin')} +
        {fmt(Math.min(...a.minMargins), 6)} · ‖Δ‖ {fmt(a.norm, 5)}
      </div>
      <p>
        {t('Supplemento GPQA', 'GPQA supplement')} ·{' '}
        {batch ? label(batch.report.status, t, plan) : t('Dati non disponibili', 'Data unavailable')}
      </p>
      {plan.lanes.map((l, i) => {
        const arm = batch?.report.panels[i].arms.find((x) => x.name === name)
        const rows = arm?.rows.filter(Boolean)
        return (
          <a key={l.name} className="uLink" href={'#ultima/tests/' + l.name + slug(t)}>
            GPQA · {laneName(i, t)} · {rows ? rows.length : '—'}/{l.ids.length}
            {rows?.length > 0 &&
              ' · ' + rows.filter((r) => r.status === 'correct').length + ' ' + t('corrette', 'correct')}{' '}
            <ArrowUpRight size={14} />
          </a>
        )
      })}
    </div>
  )
}

function InitialShifts({ panel, idx, t, signed }) {
  const shifts = initialShifts(panel)
  const matched = shifts.filter(Boolean)
  const selected = shifts[idx]
  return (
    <div className="tpAudit">
      <b>{t('Variazioni di segno opposto', 'Opposite shifts')}</b>
      {' · '}
      {matched.length ? matched.filter((s) => s.opposed).length + '/' + matched.length : '—'}
      {' · '}
      {t('Terne abbinate', 'Matched triples')} {matched.length}/{panel.n}
      {' · '}E{panel.ids[idx]} · Δ {t('logit iniziale di chiusura', 'initial stop logit')} vs H38-C
      {' · '}H38.1 {selected ? signed(selected.plus, 5) : '—'}
      {' · '}H38.2 {selected ? signed(selected.minus, 5) : '—'}
    </div>
  )
}

function Pairs({ panel, source, lang, plan }) {
  const { t, fmt } = lang
  const [ref, compare] = useState('Original')
  const [qid, select] = useState(null)
  const get = (name) => [...panel.arms, ...source.arms].find((a) => a.name === name)
  const base = get(ref)
  const idx = panel.ids.indexOf(qid ?? panel.ids[panel.item] ?? (panel.ids.includes(44) ? 44 : panel.ids[0]))
  const signed = (x, d = 0) => (x > 0 ? '+' : '') + fmt(x, d)
  const percent = (range) => range.map((n) => signed(n, 1)).join(' … ')
  const outcome = (r) =>
    r
      ? {
          correct: t('Corretta', 'Correct'),
          wrong: t('Errata', 'Wrong'),
          unfinished: t('Limite', 'Limit'),
          invalid: t('Formato', 'Format'),
        }[r.status] + (r.choice == null ? '' : ' · ' + 'ABCD'[r.choice])
      : '—'
  return (
    <>
      <div className="tpRow">
        <span>
          {t(
            'Solo domande abbinate. Δ negativo = risparmio.',
            'Paired questions only. Negative cost Δ means savings.',
          )}
        </span>
        <select
          aria-label={t('Confronta con', 'Compare with')}
          value={ref}
          onChange={(e) => compare(e.target.value)}
        >
          {[...plan.controls, plan.arms[0], ...(plan === interference ? ['H38.2'] : [])].map((n) => (
            <option key={n} value={n}>
              vs {n === 'Original' ? t('Originale', 'Original') : n}
            </option>
          ))}
        </select>
      </div>
      <div className="tableBox">
        <table className="rScores">
          <thead>
            <tr>
              {[
                t('Versione', 'Version'),
                t('Corrette', 'Correct'),
                t('Errate', 'Wrong'),
                t('Formato', 'Invalid'),
                t('Limite', 'Limit'),
                t('Guadagni', 'Gains'),
                t('Di cui da errata', 'From wrong'),
                t('Perdite', 'Losses'),
                t('Nuove errate', 'New wrong'),
                t('Nuovi invalidi', 'New invalid'),
                t('Δ ragionamento', 'Δ reasoning'),
                t('Δ token', 'Δ tokens'),
                t('Δ attivo', 'Δ active'),
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {panel.arms.map((a) => {
              const m = paired(a.rows, base.rows)
              return (
                <tr key={a.name}>
                  <td>
                    <a
                      className="uLink"
                      {...hint(t, a.name, a.name, false)}
                      href={'#ultima/hypotheses/' + a.name + slug(t)}
                    >
                      {a.name}
                    </a>
                  </td>
                  <td>{m.n ? m.correct + '/' + m.n : '—'}</td>
                  {[
                    'wrong',
                    'invalid',
                    'unfinished',
                    'gains',
                    'fixes',
                    'losses',
                    'newWrong',
                    'newInvalid',
                  ].map((k) => (
                    <td key={k}>{m.n ? m[k] : '—'}</td>
                  ))}
                  <td>{m.n ? signed(m.reasoning) : '—'}</td>
                  <td>{m.n ? signed(m.emitted) : '—'}</td>
                  <td>{m.n ? signed(m.ms / 1000, 1) + ' s' : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {panel.arms.map((a) => {
        const audit = panel.audit?.[a.name]?.[ref]
        return (
          audit && (
            <div key={a.name} className="tpAudit">
              <b>{a.name}</b>{' '}
              {ref === 'Original' &&
                (audit.passed
                  ? t('· Soglie raggiunte', '· Gates met')
                  : t('· Soglie non raggiunte', '· Gates missed'))}
              {' · '}
              {t('IC 95% abbinato', 'Paired 95% CI')} · Δ {t('corrette', 'accuracy')}{' '}
              {percent(audit.accuracyCI)} pp · {t('risparmio token', 'token savings')}{' '}
              {percent(audit.tokenCI)}% · {t('tempo', 'time savings')} {percent(audit.timeCI)}% ·{' '}
              {t('saldo senza una domanda', 'net correct omitting one')} {audit.omitOneNet.join(' … ')}
            </div>
          )
        )
      })}
      {plan === followup && <EarlyErrors panel={panel} reference={get('H31')} t={t} />}
      <div className="tpQuestions">
        {panel.ids.map((id, j) => (
          <button type="button" aria-pressed={idx === j} key={id} onClick={() => select(id)}>
            E{id}
          </button>
        ))}
        {qid != null && panel.status === 'running' && (
          <button type="button" onClick={() => select(null)}>
            {t('Segui', 'Follow')}
          </button>
        )}
      </div>
      {plan === interference && <InitialShifts panel={panel} idx={idx} t={t} signed={signed} />}
      <div className="tpResults">
        {[
          ...new Set([
            ref,
            ...plan.arms,
            ...(plan === interference ? ['H7.2', 'H7-3D'] : ['H16.1']),
            'H31',
            'H31.1',
          ]),
        ].map((n) => {
          const r = get(n).rows[idx]
          return (
            <div key={n}>
              <strong>{n === 'Original' ? t('Originale', 'Original') : n}</strong> {outcome(r)}
              {r && (
                <small>
                  {r.reasoning}/{r.emitted} · {fmt(r.ms / 1000, 1)} s
                </small>
              )}
            </div>
          )
        })}
      </div>
      <small>
        {plan === interference
          ? t(
              'Ragionamento / token totali · tempo attivo. I segni opposti misurano il segnale iniziale. La correttezza si valuta sulle risposte.',
              'Reasoning / total tokens · active time. Opposite shifts measure the initial signal. Grade accuracy on the answers.',
            )
          : t(
              'Ragionamento / token totali · tempo attivo. H31 e H31.1 sono riferimenti descrittivi.',
              'Reasoning / total tokens · active time. H31 and H31.1 are descriptive controls.',
            )}
        {plan !== interference &&
          panel.name === 'long' &&
          t(' E44 ed E49 sono controlli descrittivi.', ' E44 and E49 are descriptive checks.')}
      </small>
    </>
  )
}

function EarlyErrors({ panel, reference, t }) {
  const candidate = panel.arms.find((a) => a.name === 'H31.4')
  const ids = panel.ids.filter(
    (id, j) =>
      candidate.rows[j]?.status === 'wrong' &&
      reference.rows[j] &&
      candidate.rows[j].reasoning < reference.rows[j].reasoning,
  )
  return (
    <div>
      {t('H31.4 · Errate con meno ragionamento rispetto a H31', 'H31.4 · Wrong with less reasoning than H31')}{' '}
      · {candidate.rows.some(Boolean) ? ids.map((i) => 'E' + i).join(' · ') || '0' : '—'}
    </div>
  )
}

export default function TemporalPanel({ temporal, ...props }) {
  return (
    <>
      {temporalPlans.map((plan, i) => (
        <Batch key={plan.id} plan={plan} temporal={temporal?.batches[i]} {...props} />
      ))}
    </>
  )
}
function Batch({ temporal, lang, index, plan, tests = false }) {
  const { t, fmt } = lang
  const [tab, setTab] = useState(null)
  const [toggle, open] = useState(null)
  if (!temporal)
    return (
      <p className="uWarning">
        {plan.arms.join(' · ')} · {t('Dati supplementari non disponibili', 'Supplement data unavailable')}
      </p>
    )
  const { report, sources, done } = temporal
  const live = report.status === 'running'
  const selected = tests ? index : (tab ?? (report.stage === 'long' || report.stage === 'review' ? 1 : 0))
  const current = report.panels[selected]
  const active = report.panels.find((p) => p.active != null)
  const expanded = tests || (toggle ?? report.status !== 'queued')
  return (
    <section className="panel temporal">
      <button
        className="tpSummary"
        type="button"
        aria-expanded={expanded}
        disabled={tests}
        onClick={() => open(!expanded)}
      >
        <b>{plan.arms.join(' + ')}</b>
        <span>
          {t('Supplemento GPQA', 'GPQA supplement')} · {label(report.status, t, plan)}
        </span>
        {live && active && (
          <span className="tpCurrent">
            {active.arms[active.active].name} · E{active.ids[active.item]} · {fmt(active.generated)}/
            {fmt(active.budget)}
          </span>
        )}
        <span className="tpMeter">
          <progress value={done} max={plan.generations} />
          {done}/{plan.generations}
        </span>
        {!tests && <ChevronDown size={16} />}
      </button>
      {expanded && (
        <div className="tpBody">
          <p>
            {plan === interference
              ? t(
                  'Tre varianti su Breve, poi tutte su Esteso. Se la miscela fissa H38-C pareggia o supera H38.1, non possiamo attribuire un vantaggio al segnale iniziale. H38.2 ne inverte il segno.',
                  'All three run on Short, then Long. If the fixed mix H38-C matches or beats H38.1, the initial signal gets no credit. H38.2 reverses its sign.',
                )
              : plan === followup
                ? t(
                    'Parte dopo il primo supplemento. Tutte e tre su Breve e poi su Esteso. Il confronto con H31 evidenzia gli errori anticipati.',
                    'Starts after the first supplement. All three run on Short, then Long. Check for early errors against H31.',
                  )
                : t(
                    'Prima entrambe su Breve, poi entrambe su Esteso. Il confronto parte dopo le 35 versioni di Esteso e resta fuori dalla classifica principale.',
                    'Both run on Short, then both on Long. The comparison starts after the 35 Long versions finish and stays separate from the main ranking.',
                  )}
          </p>
          <div className="tpRow">
            <div className="tpLinks">
              {plan.arms.map((name) => (
                <a key={name} className="uLink" href={'#ultima/hypotheses/' + name + slug(t)}>
                  {name} · {t(...plan.info[name].title)} <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
            {!tests && (
              <div className="tpQuestions">
                {report.panels.map((p, i) => (
                  <button type="button" aria-pressed={selected === i} key={p.name} onClick={() => setTab(i)}>
                    {laneName(i, t)} · {p.arms.flatMap((a) => a.rows).filter(Boolean).length}/
                    {p.n * plan.arms.length}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p>
            GPQA · {laneName(selected, t)} · {current.n} × {plan.arms.length} · {fmt(current.budget)} token
            {t('', 's')} ·{' '}
            {t(
              'Stesse domande e criteri. Conferma indipendente necessaria.',
              'Same questions and criteria. Independent confirmation required.',
            )}
          </p>
          <Pairs plan={plan} key={current.name} panel={current} source={sources[selected]} lang={lang} />
        </div>
      )}
    </section>
  )
}
