import { useState } from 'react'
import report from '../research/screen/historical-rival-v1.json'
import { futureLink } from '../research/screen/futureProposals.js'

const { development, diagnostic } = report
const count = (rows, key) => rows.filter((r) => r[key]).length
const fraction = (rows, key) => count(rows, key) + '/' + rows.length

function Readout({ t, fmt, id }) {
  const [field, setField] = useState('matches')
  const labels = [
    ['matches', t('Stesso rivale', 'Same rival')],
    ['covered', t('Coppia con la soluzione', 'Pair contains key')],
  ]
  const names = {
    native: t('Media', 'Mean'),
    last: 't = 512',
    top2: 'Top 2',
    P104Shift: 'Δ104',
    P105Shift: 'Δ105',
  }
  const methods = ['top2', 'native', 'last', 'P104', 'P104Shift', 'P105', 'P105Shift', 'P107']
  return (
    <>
      <section className="fwPanel">
        <h2>{t('Riusciamo a leggere il rivale dai pesi?', 'Can we read the rival from the weights?')}</h2>
        <p>
          {t(
            'Ogni colonna è una domanda. Solo in D6 il rivale storico esce dai primi due finali.',
            'One question per column. Only D6 has a historical rival outside the final top two.',
          )}
        </p>
        <div className="fwPills hrPick">
          {labels.map(([key, label]) => (
            <button key={key} aria-pressed={field === key} onClick={() => setField(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="fwMatrix hrGrid">
          <table aria-label={labels.find(([k]) => field === k)[1]}>
            <thead>
              <tr>
                <th scope="col">{t('Lettura', 'Readout')}</th>
                {development.map((r, i) => (
                  <th key={r.group} scope="col">
                    D{i + 1}
                  </th>
                ))}
                <th scope="col">Σ</th>
              </tr>
            </thead>
            <tbody>
              {methods.map((key) => (
                <tr key={key} className={id === key ? 'hrActive' : ''}>
                  <th scope="row">{names[key] ?? key}</th>
                  {development.map((r) => (
                    <td key={r.group} className={r[field][key] ? 'fwMatch' : 'fwMiss'}>
                      {r[field][key] ? '✓' : '×'}
                    </td>
                  ))}
                  <td>
                    {fraction(
                      development.map((r) => r[field]),
                      key,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hrNote">
          {field === 'matches'
            ? t(
                '✓ Stessa alternativa di H33.1. Δ indica obiettivi scambiati tra domande.',
                '✓ Same alternative as H33.1. Δ marks targets rotated across questions.',
              )
            : t(
                '✓ La coppia contiene la risposta corretta. Il modello non ha scelto tra le due.',
                '✓ The pair includes the correct answer. The model has not chosen between them.',
              )}
        </p>
      </section>
      <aside className="fwPanel">
        <h2>
          {id} · {t('Quattro righe Q8', 'Four Q8 rows')}
        </h2>
        <div className="fwReadouts">
          <div className="fwPair">
            <span>{t('Rivale ritrovato', 'Matched rival')}</span>
            <b>
              {fraction(
                development.map((r) => r.matches),
                id,
              )}
            </b>
          </div>
          <div className="fwPair">
            <span>{t('Richieste nuove', 'New requests')}</span>
            <b>{report.newModelRequests}</b>
          </div>
        </div>
        <p>
          {t(
            'Cinque stati per domanda, da 0 a 512 token. Per ogni prova di distillazione una domanda intera resta fuori dalla stima.',
            'Five states per question, from 0 to 512 tokens. Each distillation fit excludes one entire question.',
          )}
        </p>
        <p>
          {t(
            'Il vincitore è quello della chiusura forzata archiviata. I punteggi degli altri candidati sono nascosti alle letture dai pesi.',
            'The winner comes from the archived forced close. The weight readouts cannot see the other final scores.',
          )}
        </p>
        <div className="fwInsight">
          <h3>{t('Costo della lettura', 'Readout cost')}</h3>
          <p>
            {fmt(report.readoutBytes, 0)} byte · {fmt(report.macsPerReadout, 0)}{' '}
            {t(
              'moltiplicazioni con accumulo per proiezione. P107 ne usa due. Tempo reale da misurare.',
              'multiply-accumulates per projection. P107 uses two. Native time remains unmeasured.',
            )}
          </p>
        </div>
      </aside>
    </>
  )
}

function Fourth({ t, lang }) {
  const [lane, setLane] = useState('long')
  const [only, setOnly] = useState(false)
  const panel = diagnostic[lane]
  const rows = panel.comparisons.filter((r) => !only || !r.top2)
  const choices = [
    ['top2', t('Secondo finale', 'Runner-up')],
    ['native', t('Rivale nativo', 'Native rival')],
    ['P106', t('Complemento', 'Complement')],
  ]
  const missed = panel.comparisons.filter((r) => !r.top2 && r.P106)
  return (
    <>
      <section className="fwPanel">
        <div className="fwLine">
          <h2>{t('Chi ritrova il rivale di H33.1?', 'Who finds the H33.1 rival?')}</h2>
          <div className="fwPills">
            {['short', 'long'].map((k) => (
              <button key={k} aria-pressed={lane === k} onClick={() => setLane(k)}>
                {k === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long')}
              </button>
            ))}
          </div>
        </div>
        <p>
          {panel.comparisons.length}/{panel.n}{' '}
          {t(
            'domande confrontabili. Il secondo finale proviene da una lettura forzata già registrata.',
            'comparable questions. The runner-up comes from a previously recorded forced read.',
          )}
        </p>
        <div className="fwPills hrPick">
          <button aria-pressed={!only} onClick={() => setOnly(false)}>
            {t('Tutti i confronti', 'All comparisons')}
          </button>
          <button aria-pressed={only} onClick={() => setOnly(true)}>
            {t('Solo fuori dai primi due', 'Outside top two only')}
          </button>
        </div>
        <div className="hrBars" aria-live="polite">
          {choices.map(([key, name]) => (
            <div key={key}>
              <div className="fwLine">
                <span>{name}</span>
                <b>{fraction(rows, key)}</b>
              </div>
              <div>
                <i style={{ width: (100 * count(rows, key)) / rows.length + '%' }} />
              </div>
            </div>
          ))}
        </div>
        <p className="hrNote">
          {t(
            'Il filtro usa il rivale vero, noto solo dopo la prova. Non può decidere quando intervenire.',
            'The filter uses the true rival, known only after the test. It cannot decide when to intervene.',
          )}
        </p>
      </section>
      <aside className="fwPanel">
        <h2>{t('La quarta alternativa', 'The fourth option')}</h2>
        <p>
          {t(
            'Se i due controlli indicano alternative diverse, ne resta una sola. Se concordano, tieni quella comune.',
            'When the controls nominate different alternatives, only one option remains. When they agree, keep their common choice.',
          )}
        </p>
        <div className="fwInsight">
          <h3>{t('Rivali recuperati fuori dai primi due', 'Recovered outside the top two')}</h3>
          <div className="fwPills hrPick">
            {missed.length
              ? missed.map((r) => (
                  <a key={r.group} href={'#home/' + lane + '/' + r.group + '/H33.1/' + lang}>
                    {r.group} ↗
                  </a>
                ))
              : t('Nessuno', 'None')}
          </div>
          <p>
            {lane === 'long'
              ? t(
                  'Cambiare su E32 ha corretto un errore. Farlo su E39 avrebbe perso una risposta corretta.',
                  'Switching on E32 fixed an error. Switching on E39 would have lost a correct answer.',
                )
              : t(
                  'In Breve il complemento manca tutti i rivali scartati.',
                  'On Short the complement misses every discarded rival.',
                )}
          </p>
          <a className="fwLink" href={futureLink('P108', lang)}>
            {t('Guarda i due ordini', 'Inspect both orders')} ↗
          </a>
        </div>
      </aside>
    </>
  )
}

function Margins({ t, fmt }) {
  const [lane, setLane] = useState('long')
  const [index, select] = useState(0)
  const [epsilon, setEpsilon] = useState(0)
  const rows = diagnostic[lane].comparisons
  const switches = rows.filter((entry) => entry.teacherMin > epsilon)
  const r = rows[index]
  const worst = r.teacherMin
  const best = 2 * r.teacherMean - worst
  const bound = Math.max(Math.abs(worst), Math.abs(best), 0.01) * 1.12
  const x = (v) => 300 + (v / bound) * 274
  const meanLosses = rows.filter((v) => v.teacherMean > 0 && v.baseCorrect).length
  return (
    <>
      <section className="fwPanel">
        <div className="fwLine">
          <h2>{t('Quanto regge il vantaggio?', 'Does the advantage hold?')}</h2>
          <div className="fwPills">
            {['short', 'long'].map((k) => (
              <button
                key={k}
                aria-pressed={lane === k}
                onClick={() => {
                  setLane(k)
                  select(0)
                }}
              >
                {k === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long')}
              </button>
            ))}
          </div>
        </div>
        <p>
          {t(
            'H33.1 confronta la stessa coppia nei due ordini. Cambia risposta solo se entrambi i margini superano zero.',
            'H33.1 checks the same pair in both orders. It switches only when both margins exceed zero.',
          )}
        </p>
        <div className="fwPills hrPick">
          {rows.map((entry, i) => (
            <button key={entry.group} aria-pressed={i === index} onClick={() => select(i)}>
              {entry.group}
            </button>
          ))}
        </div>
        <svg
          className="hrMargin"
          role="img"
          aria-label={r.group + ' · ' + fmt(worst, 5) + ' / ' + fmt(best, 5)}
          viewBox="0 0 600 192"
        >
          <rect x={300} y={5} width={296} height={147} rx={8} fill="var(--plot-positive)" />
          <line x1={300} x2={300} y1={5} y2={157} stroke="#adb9c8" />
          {[
            [worst, 49],
            [best, 117],
          ].map(([v, y]) => (
            <g key={y}>
              <line
                x1={300}
                x2={x(v)}
                y1={y}
                y2={y}
                stroke={v > 0 ? 'var(--lime)' : 'var(--plot-amber)'}
                strokeWidth={4}
              />
              <circle cx={x(v)} cy={y} r={6} fill={v > 0 ? 'var(--lime)' : 'var(--plot-amber)'} />
              <text x={x(v)} y={y - 15} textAnchor={x(v) < 100 ? 'start' : x(v) > 500 ? 'end' : 'middle'}>
                {fmt(v, 5)}
              </text>
            </g>
          ))}
          <text x={6} y={182}>
            {t('Conserva', 'Keep')}
          </text>
          <text x={300} y={182} textAnchor="middle">
            0
          </text>
          <text x={594} y={182} textAnchor="end">
            {t('Rivale', 'Rival')}
          </text>
        </svg>
        <p className="hrNote">
          {t(
            'Margini in logit, dal più debole al più forte. Ogni domanda ha la propria scala.',
            'Logit margins from weaker to stronger. The scale adjusts to each question.',
          )}
        </p>
        {lane === 'long' && (
          <div className="fwControl fwInsight">
            <label>
              <span>
                {t('Prova una soglia sui dati storici', 'Try a threshold on recorded margins')}
                <output>{fmt(epsilon, 3)}</output>
              </span>
              <input
                type="range"
                min="0"
                max="0.06"
                step="0.001"
                value={epsilon}
                style={{ '--progress': (epsilon / 0.06) * 100 + '%' }}
                onChange={(e) => setEpsilon(Number(e.target.value))}
                aria-label={t('Soglia di cambio', 'Switch threshold')}
              />
            </label>
            <div className="fwPills">
              {[0, 0.015, 0.051].map((v) => (
                <button key={v} onClick={() => setEpsilon(v)} aria-pressed={epsilon === v}>
                  {fmt(v, 3)}
                </button>
              ))}
            </div>
            <p className="hrNote" aria-live="polite">
              {t('Cambi simulati', 'Simulated switches')} ·{' '}
              {switches.map((v) => v.group).join(', ') || t('Nessuno', 'None')} ·{' '}
              {t('Errori corretti', 'Mistakes fixed')} {count(switches, 'fix')}/{count(rows, 'fix')}
            </p>
          </div>
        )}
      </section>
      <aside className="fwPanel" aria-live="polite">
        <h2>
          H33.1 · {r.group} · {r.switched ? t('Cambio', 'Switch') : t('Conferma', 'Keep')}
        </h2>
        <div className="fwReadouts">
          <div className="fwPair">
            <span>{t('Media', 'Mean')}</span>
            <b>{fmt(r.teacherMean, 4)}</b>
          </div>
          <div className="fwPair">
            <span>{t('Minimo', 'Minimum')}</span>
            <b>{fmt(worst, 4)}</b>
          </div>
        </div>
        <p>
          {r.baseCorrect
            ? t('La risposta iniziale era corretta.', 'The original choice was correct.')
            : t('La risposta iniziale era errata.', 'The original choice was wrong.')}{' '}
          {r.switched
            ? r.fix
              ? t('H33.1 l’ha corretta.', 'H33.1 corrected it.')
              : t('Anche il rivale era errato.', 'The rival was also wrong.')
            : t('H33.1 l’ha mantenuta.', 'H33.1 kept it.')}
        </p>
        <p>
          {r.requests}{' '}
          {t(
            'richieste extra di H33.1. Il grafico usa i dati storici del verificatore. P108 non ha ancora previsto questi valori.',
            'extra H33.1 requests. The plot uses archived verifier data. P108 has yet to predict these values.',
          )}
        </p>
        <div className="fwInsight">
          <h3>{t('Usando solo la media', 'Using only the mean')}</h3>
          <p>
            {t('Risposte corrette che perderemmo su questo gruppo', 'Correct answers lost on this panel')} ·{' '}
            {meanLosses}/{count(rows, 'baseCorrect')}
          </p>
        </div>
      </aside>
    </>
  )
}

export default function RivalLab(props) {
  if (props.id === 'P106') return <Fourth {...props} />
  if (props.id === 'P108') return <Margins {...props} />
  return <Readout {...props} />
}
