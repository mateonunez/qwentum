import { useState, useEffect, useRef } from 'react'
import { Check, Play, ShieldCheck } from 'lucide-react'
import { lanes, panels } from './gpqa.js'
import { runArms } from './gpqaRun.js'

export const route = (t, path = '') => '#home/gpqa/' + (path ? path + '/' : '') + t('it', 'en')

export async function command(endpoint, payload) {
  const response = await fetch('/__ultima/bench/gpqa/' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Qwentum': 'dashboard' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  })
  if (!response.ok) throw Error('command')
  return response.json()
}
export const laneName = (key, t) => (key === 'short' ? t('Breve', 'Short') : t('Esteso', 'Long'))
export const goalNames = (t) => ({
  quality: t('Correggere errori', 'Correct errors'),
  speed: t('Ridurre tempo e token', 'Save time and tokens'),
  exact: t('Stessi token, più veloce', 'Same tokens, faster'),
})

function blocker(reason, t) {
  const hardware = t(
    'Controlla il modello, i pesi Q8 e i dati GPQA locali.',
    'Check the local model, Q8 weights and GPQA data.',
  )
  return (
    {
      busy: t(
        'Un altro test è attivo. Riprova alla fine.',
        'Another test is running. Check again when it finishes.',
      ),
      duplicate: t(
        'Una riga Q8 coincide con un’altra o con un metodo registrato. Cambia formula o intensità.',
        'A Q8 row matches another entry or a registered edit. Change the formula or strength.',
      ),
      direction: t(
        'La formula produce una direzione nulla o indistinguibile. Modifica la formula.',
        'Direction is zero or indistinguishable. Edit the formula.',
      ),
      axes: t(
        'Le righe del modello non corrispondono a Qwen4 Compact.',
        'The model rows do not match Qwen4 Compact.',
      ),
      storage: t('Libera spazio sul disco.', 'Free up disk space.'),
      power: t(
        'Collega il Mac alla corrente e attendi il 70% di carica.',
        'Plug in the Mac and wait for 70% charge.',
      ),
      pressure: t('Attendi che diminuisca la pressione sulla memoria.', 'Wait for memory pressure to drop.'),
      drift: t(
        'Protocollo diverso. Conserva i risultati e prepara una nuova prova.',
        'Protocol changed. Keep the results and prepare another test.',
      ),
      receipt: t('Verifica dei risultati precedenti fallita.', 'Existing results failed integrity checks.'),
      prompt: t('Le domande locali non corrispondono al piano.', 'Local questions differ from the plan.'),
      engine: t(
        'Verifica versione locale di Strata e modello Compact.',
        'Check the local Strata version and Compact model.',
      ),
      matrix: hardware,
      assets: hardware,
      runtime: hardware,
    }[reason] ?? hardware
  )
}

export function LocalOnly({ t }) {
  return (
    <p className="glNote">
      {t(
        'L’avvio e le tracce sono disponibili sul Mac con il servizio locale di Qwentum.',
        'Start and traces are available on the Mac running the local Qwentum service.',
      )}{' '}
      <code>npm run dev</code>
    </p>
  )
}

export default function Launch({ lang: { t, fmt }, entries, build, done = 0, resume = false, onStart }) {
  const [target, setTarget] = useState('long')
  const [review, set] = useState(null)
  const [busy, work] = useState(false)
  const [error, warn] = useState('')
  const isBusy = useRef(false)
  const arms = runArms(entries)
  const n = arms.length,
    next = n * panels.short.n
  const until = resume && done >= next ? 'long' : target
  const remaining = next + (until === 'long' ? n * panels.long.n : 0) - done
  const ticket = review?.ticket
  const [unlocked, allow] = useState(false)
  useEffect(() => {
    if (!ticket) return
    const delay = setTimeout(() => allow(true), 700)
    return () => {
      clearTimeout(delay)
      allow(false)
    }
  }, [ticket])
  useEffect(() => {
    if (!ticket) return
    const timeout = setTimeout(() => {
      set(null)
      warn(t('Controllo scaduto. Verifica di nuovo.', 'Check expired. Please check again.'))
    }, 115000)
    return () => clearTimeout(timeout)
  }, [ticket])
  async function send() {
    if (isBusy.current) return
    isBusy.current = true
    work(true)
    warn('')
    try {
      if (ticket) {
        const digest = review.plan.digest
        const response = await command('start', { approve: digest, ticket, until })
        if (!response.requested) throw Error('start')
        if (onStart) onStart()
        else location.hash = route(t, 'runs-' + digest)
        set(null)
      } else {
        const plan = await build()
        const result = await command('check', { plan, until })
        if (result.ready && (!result.ticket || result.completed !== done)) throw Error('stale')
        set({ ...result, plan })
      }
    } catch {
      set(null)
      warn(
        ticket
          ? t(
              'Avvio non confermato. Controlla Live prima di riprovare.',
              'Start unconfirmed. Check Live before trying again.',
            )
          : t(
              'Controllo non disponibile. Verifica il servizio locale e lo stato in Live.',
              'Check unavailable. Check the local service and Live status.',
            ),
      )
    } finally {
      isBusy.current = false
      work(false)
    }
  }
  return (
    <div className="glLaunch">
      <div className="glLine">
        <strong>{t('Piano di confronto', 'Comparison plan')}</strong>
        <span>
          {n} {t('versioni', 'versions')}
        </span>
      </div>
      <div className="glArms">
        {arms.map((id) => (
          <code key={id}>{id}</code>
        ))}
      </div>
      <div className="glLanes">
        {lanes.map((l, i) => {
          const panel = panels[l],
            count = panel.n * n
          const left = Math.max(0, Math.min(count, done - (i ? next : 0)))
          return (
            <div key={l} className={i && until === 'short' ? 'glHeld' : ''}>
              <div className="glLine">
                <b>
                  {i + 1} · GPQA {laneName(l, t)}
                </b>
                <span>
                  {i && until === 'short'
                    ? t('In pausa', 'On hold')
                    : left === count
                      ? '✓'
                      : (left ? left + '/' : '') + count + ' ' + t('prove', 'trials')}
                </span>
              </div>
              <small>
                {panel.n} {t('domande', 'questions')} · {fmt(panel.budget)} {t('token massimi', 'token cap')}
              </small>
            </div>
          )
        })}
      </div>
      <p>
        {t(
          'Le stesse domande di Ultima, con nuove risposte per ogni versione. Uso esplorativo.',
          'Same questions as Ultima, with fresh responses for every version. Exploratory use.',
        )}
      </p>
      {done < next && (
        <label>
          {t('Dove fermarsi', 'Stop after')}
          <select
            disabled={busy || !!ticket}
            value={until}
            onChange={(e) => {
              setTarget(e.target.value)
              set(null)
              warn('')
            }}
          >
            <option value="long">{t('Breve → Esteso', 'Short → Long')}</option>
            <option value="short">{t('Solo Breve', 'Short only')}</option>
          </select>
        </label>
      )}
      {!import.meta.env.DEV ? (
        <>
          <strong>
            {remaining} {t('generazioni', 'generations')}
          </strong>
          <LocalOnly t={t} />
        </>
      ) : (
        <>
          {review && !ticket && (
            <div role="alert" className="glWarn">
              {blocker(review.busy ? 'busy' : review.holds?.[0]?.reason, t)}
            </div>
          )}
          {error && (
            <div className="glWarn" role="alert">
              {error}
            </div>
          )}
          {ticket && (
            <div role="status" className="glReview">
              <strong>
                <Check size={16} /> {t('Verifica locale superata', 'Local checks passed')}
              </strong>
              <p>
                {t(
                  'Confermando avvii Qwen4 Compact su questo Mac.',
                  'Confirming starts Qwen4 Compact on this Mac.',
                )}
              </p>
              {Object.entries(review.diagnostics ?? {}).map(([id, v]) => (
                <p key={id}>
                  <code>{id}</code>
                  <br />
                  {t('Norma Q8', 'Q8 norm')} {fmt(v.norm, 5)} · {fmt(v.changed)}/2048{' '}
                  {t('pesi modificati', 'changed weights')}
                </p>
              ))}
              <details>
                <summary>{t('Piano e pesi verificati', 'Verified plan and weights')}</summary>
                {Object.entries({ ID: review.plan.digest, ...review.hashes }).map(([key, v]) => (
                  <p key={key}>
                    {key} <code>{v}</code>
                  </p>
                ))}
              </details>
            </div>
          )}
          <div className="glLine">
            <strong>
              {remaining} {t('generazioni', 'generations')}
            </strong>
            <button
              className="hmBtn bxPrimary"
              type="button"
              disabled={busy || (!!ticket && !unlocked)}
              onClick={send}
            >
              {ticket ? <Play /> : <ShieldCheck />}
              {busy
                ? ticket
                  ? t('Avvio…', 'Starting…')
                  : t('Verifica…', 'Checking…')
                : ticket
                  ? resume
                    ? t('Conferma e riprendi', 'Confirm and resume')
                    : t('Conferma e avvia', 'Confirm and start')
                  : t('Verifica piano', 'Check plan')}
            </button>
            {ticket && (
              <button className="hmBtn" disabled={busy} onClick={() => set(null)}>
                {t('Annulla', 'Cancel')}
              </button>
            )}
          </div>
          {!ticket && (
            <small>
              {t(
                'La verifica non avvia il modello. Il passo successivo richiede conferma.',
                'Checking does not start the model. The next step requires confirmation.',
              )}
            </small>
          )}
        </>
      )}
    </div>
  )
}
