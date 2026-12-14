import { useState } from 'react'
import { ArrowRight, FlaskConical } from 'lucide-react'
import { addProposal, editorValues, proposal, ref } from './intake.js'
import { compileDirection, exampleDirection, formulaText, maxNorm } from './weightFormula.js'
import { route, goalNames } from './GpqaLaunch.jsx'
import './gpqaCreate.css'

const choice = (goal, t) =>
  goal === 'speed'
    ? t(
        'Ridurre il tempo attivo del 10% e i token del 15%, conservando le risposte corrette.',
        'Save 10% active time and 15% tokens while preserving correct answers.',
      )
    : goal === 'quality'
      ? t(
          'Correggere almeno due errori espliciti e conservare tutte le risposte corrette.',
          'Fix at least two explicit mistakes and preserve all correct answers.',
        )
      : t(
          'Ridurre il tempo attivo del 10% con sequenze e conclusioni identiche.',
          'Save 10% active time with identical sequences and stops.',
        )

function readCopy(key, defaults) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key))
    if (
      saved &&
      Object.keys(defaults).every((k) => typeof saved[k] === 'string' && saved[k].length <= 1000) &&
      ['quality', 'speed', 'exact'].includes(saved.goal) &&
      /^\d{1,3}$/.test(saved.milliNorm) &&
      +saved.milliNorm >= 10 &&
      +saved.milliNorm <= maxNorm
    )
      return saved
  } catch {
    /* A new hypothesis also works without session storage. */
  }
  return defaults
}
function parse(direction) {
  try {
    return compileDirection(direction)
  } catch {
    return null
  }
}
export default function GpqaCreate({ lang: { t }, origin, catalog, setGoal }) {
  const locale = t('it', 'en'),
    other = t('en', 'it')
  const base = catalog.find((row) => row.id === origin)?.template
  const from = editorValues(base)
  const key = 'qwentum.gpqa.compose.v1.' + (origin ?? 'new')
  const [data, change] = useState(() =>
    readCopy(key, {
      en: from.en,
      it: from.it,
      direction: from.direction ?? '',
      milliNorm: from.milliNorm ?? '120',
      mechanism: base?.formula && from.mechanism === formulaText(base.formula) ? '' : from.mechanism,
      goal: base?.goal ?? 'speed',
      falsifier: from.falsifier,
      source: from.source,
    }),
  )
  const [error, warn] = useState('')
  const [saving, save] = useState(false)
  if (origin && (!base || !origin.startsWith('P-local-')))
    return (
      <p role="alert">
        {t('Revisione non disponibile in questo browser.', 'Revision unavailable in this browser.')}{' '}
        <a href={route(t, 'create')}>{t('Nuova ipotesi', 'New hypothesis')}</a>
      </p>
    )
  const tokens = parse(data.direction)
  const formula = tokens ? formulaText({ tokens, milliNorm: +data.milliNorm }) : null
  const set = (update) => {
    const next = { ...data, ...update }
    change(next)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
      warn('')
    } catch {
      warn(t('La bozza non sopravviverà al refresh.', 'Draft will be lost on refresh.'))
    }
  }
  const field = (key) => ({ value: data[key], onChange: (e) => set({ [key]: e.target.value }) })
  const predict = choice(data.goal, t)
  const fail = t(
    'Scarta se perde una risposta corretta o se aumentano errori, esiti invalidi o incompleti.',
    'Reject if a correct answer is lost or the wrong, invalid or unfinished count increases.',
  )
  const control = t(
    'Stessa norma prima di Q8, con coordinate rimescolate. Seme 74112.',
    'Same norm before Q8, with shuffled coordinates. Seed 74112.',
  )
  const examples = [
    [t('Proiezione', 'Projection'), exampleDirection],
    [t('Riflessione', 'Reflection'), 'reflect(E, O - C)'],
    [t('Interazione', 'Interaction'), 'tanh(C * O) - E * roll(C)'],
  ]
  function submit(event) {
    event.preventDefault()
    if (!formula || saving) return
    save(true)
    try {
      const item = proposal(
        'hypothesis',
        {
          ...from,
          ...data,
          [other]: data[other].trim() || data[locale],
          reference: 'Original',
          control,
          criterion: predict,
          mechanism: data.mechanism.trim() || formula,
          falsifier: data.falsifier.trim() || fail,
          metric: 'protocol',
        },
        base,
      )
      addProposal(item)
      try {
        sessionStorage.removeItem(key)
      } catch {
        /* The revision is already stored. */
      }
      setGoal(data.goal)
      location.hash = route(t, 'test-' + ref(item))
    } catch (cause) {
      save(false)
      warn(
        cause.message === 'conflict'
          ? t(
              'Revisione già salvata. Apri la più recente in Confronta.',
              'Revision already saved. Open the latest from Compare.',
            )
          : t(
              'Salvataggio non riuscito. Controlla il nome e la memoria del browser.',
              'Save failed. Check the name and browser storage.',
            ),
      )
    }
  }
  return (
    <form className="glSetup gfCreate" onSubmit={submit}>
      <div className="glCard">
        <div className="glLine">
          <h2>{origin ? t('Nuova revisione', 'New revision') : t('Nuova ipotesi', 'New hypothesis')}</h2>
          <span>{origin ?? 'Qwen4 Compact · Q8'}</span>
        </div>
        <p>
          {t(
            'Parti dai pesi originali. Scrivi la direzione della modifica e scegli quanto applicarne.',
            'Start from the original weights. Write the direction of your edit and choose its size.',
          )}
        </p>
        <label>
          {t('Nome', 'Name')}
          <input
            {...field(locale)}
            placeholder={t('Es. Chiusura ortogonale', 'e.g. Orthogonal close')}
            required
            maxLength={90}
          />
        </label>
        <div className="gfAxes">
          {[
            ['C', t('Chiusura', 'Close')],
            ['O', t('Apertura', 'Open')],
            ['E', t('Fine messaggio', 'Message end')],
          ].map(([k, v]) => (
            <span key={k}>
              <b>{k}</b>
              {v}
            </span>
          ))}
        </div>
        <label>
          {t('Direzione', 'Direction')}
          <input
            className="gfExpression"
            spellCheck={false}
            autoCapitalize="off"
            {...field('direction')}
            required
            maxLength={160}
            placeholder={exampleDirection}
            aria-invalid={!!data.direction && !tokens}
          />
        </label>
        <div className="gfPresets">
          <small>{t('Esempi', 'Examples')}</small>
          {examples.map(([label, expression]) => (
            <button
              type="button"
              className="hmBtn"
              onClick={() => set({ direction: expression })}
              key={label}
            >
              {label}
            </button>
          ))}
        </div>
        {data.direction && !tokens && (
          <p className="glWarn" role="alert">
            {t(
              'Serve un vettore. Controlla parentesi, lettere maiuscole e decimali con il punto. Prova O - 0.3 * E.',
              'Enter a vector. Check parentheses, uppercase letters and decimal points. Try O - 0.3 * E.',
            )}
          </p>
        )}
        <details>
          <summary>{t('Come scrivere la formula', 'How to write a formula')}</summary>
          <p>
            {t(
              'Combina C, O ed E con +, − e *. Tra vettori * moltiplica le coordinate corrispondenti. Usa numeri da 0 a 9.9999 e fino a 31 termini e operazioni in tutto.',
              'Combine C, O and E with +, − and *. Between vectors * multiplies corresponding coordinates. Use numbers from 0 to 9.9999 and up to 31 terms and operations in total.',
            )}
          </p>
          {[
            ['perp(x, y)', t('Rimuove da x la componente lungo y.', 'Removes the component of x along y.')],
            ['reflect(x, y)', t('Inverte la componente di x lungo y.', 'Flips the component of x along y.')],
            ['unit(x)', t('Porta la norma a 1.', 'Sets the norm to 1.')],
            [
              'roll(x)',
              t(
                'Sposta le coordinate di un posto a destra, a rotazione.',
                'Shifts coordinates one position right, wrapping around.',
              ),
            ],
            [
              'tanh(x)',
              t(
                'Applica la tangente iperbolica a ogni coordinata.',
                'Applies hyperbolic tangent to each coordinate.',
              ),
            ],
          ].map(([k, v]) => (
            <p key={k}>
              <code>{k}</code> {v}
            </p>
          ))}
        </details>
        <label className="glDose">
          {t('Norma della modifica', 'Edit norm')}
          <input
            type="range"
            min={10}
            max={maxNorm}
            {...field('milliNorm')}
            aria-valuetext={(+data.milliNorm / 1000).toFixed(3)}
            style={{ '--progress': (100 * (+data.milliNorm - 10)) / (maxNorm - 10) + '%' }}
          />
          <b>{(+data.milliNorm / 1000).toFixed(3)}</b>
        </label>
        <label>
          {t('Obiettivo', 'Goal')}
          <select {...field('goal')}>
            {Object.entries(goalNames(t)).map(([g, v]) => (
              <option key={g} value={g}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <details>
          <summary>{t('Motivazione, limiti e fonte', 'Rationale, limits and source')}</summary>
          <label>
            {t('Perché dovrebbe funzionare?', 'Why might it work?')}
            <textarea {...field('mechanism')} maxLength={1000} />
          </label>
          <label>
            {t('Cosa smentirebbe l’ipotesi?', 'What would refute it?')}
            <textarea {...field('falsifier')} placeholder={fail} maxLength={1000} />
          </label>
          <label>
            {t('Fonte', 'Source')}
            <input {...field('source')} maxLength={500} />
          </label>
          <label>
            {t('Nome in inglese', 'Italian name')}
            <input {...field(other)} maxLength={90} />
          </label>
        </details>
      </div>
      <div className="glLaunch">
        <div className="glLine">
          <h2>{t('Anteprima', 'Preview')}</h2>
          <FlaskConical size={18} />
        </div>
        <div className="glFormula" aria-live="polite">
          <code>{formula ?? 'C′ = Q8(C + Δ)'}</code>
          <small>
            {t(
              'Si modifica solo C. Il piano verifica il risultato dopo la quantizzazione.',
              'Only C changes. The plan checks the quantized result.',
            )}
          </small>
        </div>
        <strong>{t('Previsione', 'Prediction')}</strong>
        <p>{predict}</p>
        <strong>{t('Controllo', 'Control')}</strong>
        <p>{control}</p>
        <div className="glLanes">
          <div>
            <b>GPQA · {t('Breve → Esteso', 'Short → Long')}</b>
            <p>
              {t(
                'Originale, controllo e ipotesi · 33 + 60 generazioni',
                'Original, control and hypothesis · 33 + 60 generations',
              )}
            </p>
          </div>
        </div>
        {error && (
          <p role="alert" className="glWarn">
            {error}
          </p>
        )}
        <button className="hmBtn bxPrimary" disabled={!formula || !data[locale].trim() || saving}>
          {t('Salva e prepara', 'Save and prepare')}
          <ArrowRight />
        </button>
        <small>
          {t(
            'Salva una revisione locale. L’avvio richiede un’altra conferma.',
            'Saves a local revision. Starting requires a separate confirmation.',
          )}
        </small>
        <a href={'#home/propose/' + locale}>
          {t('Un meccanismo diverso? Salva una proposta', 'Another mechanism? Save a proposal')} ↗
        </a>
      </div>
    </form>
  )
}
