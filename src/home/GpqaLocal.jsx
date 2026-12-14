import { formulaText } from './weightFormula.js'
import { useState } from 'react'
import { Plus, X, SlidersHorizontal } from 'lucide-react'
import { directions, runLimit, nativeKind, nativePlan } from './gpqaRun.js'
import { previewDraft, recipe, sealEntries, restoreDraft } from './gpqaDraft.js'
import Launch, { route, goalNames } from './GpqaLaunch.jsx'
import { compare, minFixes } from './gpqa.js'
import './gpqaLocal.css'

const draftKey = 'qwentum.gpqa.editor.v1'

function Setup({ catalog, initial, goal: defaultGoal, setGoal, baseline, lang }) {
  const { t } = lang,
    locale = t('it', 'en')
  const seed = JSON.stringify([initial, baseline])
  const defaults = () => initial.map((id) => recipe(id, baseline))
  const [drafts, change] = useState(() => {
    try {
      return restoreDraft(sessionStorage.getItem(draftKey), seed, catalog) ?? defaults()
    } catch {
      return defaults()
    }
  })
  const [lost, warn] = useState(false)
  function set(next) {
    change(next)
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ seed, drafts: next }))
      warn(false)
    } catch {
      warn(true)
    }
  }
  const choices = [...directions, ...catalog.filter((r) => nativeKind(r.id) === 'proposal').map((r) => r.id)]
  const view = previewDraft(drafts, catalog)
  const objectives = new Set(view.forms.filter((f) => f.kind === 'formula').map((f) => f.row.template.goal))
  const goal = objectives.size ? [...objectives][0] : defaultGoal
  const conflict = objectives.size > 1
  const name = (id) =>
    id === 'Original'
      ? t('Originale', 'Original')
      : [id, catalog.find((r) => r.id === id)?.title[locale]].filter(Boolean).join(' · ')
  const options = (ids) =>
    ids.map((id) => (
      <option key={id} value={id}>
        {name(id)}
      </option>
    ))
  const add = (id) => set([...drafts, recipe(id, baseline)])
  const issues = {
    duplicate: t(
      'Combinazione già inclusa. Cambia intensità o direzione.',
      'Already included. Choose a different strength or direction.',
    ),
    reference: t(
      'Il riferimento della proposta non è disponibile. Crea una nuova revisione.',
      'The proposed reference is unavailable. Create another revision.',
    ),
    unsupported: t(
      'Questa ipotesi richiede un’implementazione specifica. Puoi raffinarla come nuova proposta.',
      'This hypothesis needs its own implementation. You can refine it as a new proposal.',
    ),
    control: t(
      'Scegli una direzione che rappresenti la tua proposta.',
      'Choose a direction that represents your proposal.',
    ),
  }
  const full = drafts.length >= runLimit
  const weakReference =
    goal === 'quality' && view.entries.find((e) => compare(e.reference, 'long')?.wrong < minFixes)
  return (
    <div className="glSetup">
      <div className="glCard">
        <div className="glLine">
          <h2>{t('Ipotesi da testare', 'Hypotheses to test')}</h2>
          <span>
            {drafts.length} / {runLimit}
          </span>
        </div>
        <p>
          {t(
            'Confronta formule originali, metodi registrati e varianti. Ogni prova modifica solo la riga di chiusura del ragionamento.',
            'Compare original formulas, registered methods and variants. Each edit affects only the row that ends reasoning.',
          )}
        </p>
        {lost && (
          <p className="glWarn">{t('Bozza non salvata nella scheda.', 'Draft not saved in this tab.')}</p>
        )}
        {JSON.stringify(drafts) !== JSON.stringify(defaults()) && (
          <button className="gsRefine" onClick={() => set(defaults())}>
            {t('Ripristina valori iniziali', 'Reset to initial values')}
          </button>
        )}
        {view.forms.map(({ row, kind, reference, code, issue }, i) => {
          const { id, control, strength } = drafts[i]
          const edit = (patch) => set(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)))
          const mix = kind === 'mix' || kind === 'proposal'
          const own = kind === 'proposal'
          return (
            <div className="glEntry" key={i}>
              <div className="glLine">
                <strong>{id ? name(id) : code}</strong>
                <button
                  className="hmBtn"
                  aria-label={t('Rimuovi ', 'Remove ') + code}
                  onClick={() => set(drafts.filter((_, k) => i !== k))}
                >
                  <X />
                </button>
              </div>
              {row?.template && <p>{row.template.criterion || row.summary[locale]}</p>}
              {kind === 'formula' && (
                <div className="glFormula">
                  <code>{formulaText(row.template.formula)}</code>
                  <small>
                    {t(
                      'Riferimento · Originale. Controllo · coordinate rimescolate con la stessa norma prima di Q8.',
                      'Baseline · Original. Control · coordinates shuffled at the same pre-Q8 norm.',
                    )}
                  </small>
                </div>
              )}
              {id?.startsWith('P-local-') &&
                !catalog.some(
                  (r) =>
                    r.template?.id === row?.template?.id && r.template?.revision > row?.template?.revision,
                ) && (
                  <a className="gsRefine" href={route(t, 'create-' + id)}>
                    {kind === 'formula'
                      ? t('Modifica come nuova revisione', 'Edit as a new revision')
                      : t(
                          'Crea una formula dai pesi originali',
                          'Build a formula from the original weights',
                        )}{' '}
                    →
                  </a>
                )}
              {kind !== 'unsupported' && kind !== 'formula' && (
                <>
                  <div className="glFields">
                    <label>
                      {t('Riferimento', 'Baseline')}
                      <select
                        value={reference}
                        disabled={own && !!row?.template?.reference}
                        onChange={(e) => {
                          const value = e.target.value
                          edit({ reference: value, ...(control === value ? { control: '' } : {}) })
                        }}
                      >
                        {options([...new Set(['Original', 'H16.3', reference])].filter((b) => b !== id))}
                      </select>
                    </label>
                    <label>
                      {mix ? t('Direzione e controllo', 'Direction and control') : t('Controllo', 'Control')}
                      <select value={control} onChange={(e) => edit({ control: e.target.value })}>
                        <option value="" disabled>
                          {t('Scegli metodo…', 'Choose method…')}
                        </option>
                        {options(directions.filter((k) => k !== id && k !== reference))}
                      </select>
                    </label>
                  </div>
                  {mix && (
                    <>
                      <label className="glDose">
                        {t('Intensità', 'Strength')}{' '}
                        <input
                          type="range"
                          style={{ '--progress': ((strength - 1) * 100) / 98 + '%' }}
                          min="1"
                          max="99"
                          value={strength}
                          onChange={(e) => edit({ strength: +e.target.value })}
                        />
                        <strong>{strength}%</strong>
                      </label>
                      {control && (
                        <div className="glFormula">
                          <code>
                            C′ = Q8(C + {strength / 100} × ({control} − C))
                          </code>
                          <small>
                            {t(
                              'C è la riga originale. Il controllo usa il 100% della modifica.',
                              'C is the original row. The control uses the full edit.',
                            )}
                          </small>
                        </div>
                      )}
                      {own && (
                        <p>
                          {t(
                            'Questa prova applica solo la formula indicata. Se la proposta richiede un altro meccanismo, va implementato a parte.',
                            'This test applies only the formula shown. A different mechanism needs a separate implementation.',
                          )}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
              {issue && (
                <div className="glWarn">
                  {issues[issue]}{' '}
                  {row && issue === 'unsupported' && (
                    <a href={'#home/propose/' + id + '/' + locale}>{t('Raffina', 'Refine')} ↗</a>
                  )}
                </div>
              )}
            </div>
          )
        })}
        <div className="glAdd">
          <select
            aria-label={t('Aggiungi ipotesi', 'Add hypothesis')}
            value=""
            onChange={(e) => add(e.target.value)}
            disabled={full}
          >
            <option disabled value="">
              {t('+ Dal registro o dalle proposte…', '+ From registry or proposals…')}
            </option>
            {options(choices.filter((k) => !drafts.some((d) => d.id === k)))}
          </select>
          <button className="hmBtn" disabled={full} onClick={() => add(null)}>
            <Plus />
            {t('Nuova variante', 'New variant')}
          </button>
        </div>
        {full && (
          <small>
            {t(
              'Limite raggiunto. Puoi rimuovere una voce dalla prova senza modificare la selezione.',
              'At capacity. Remove a trial entry without changing your selection.',
            )}
          </small>
        )}
        <label>
          {t('Obiettivo', 'Goal')}
          <select value={goal} disabled={!!objectives.size} onChange={(e) => setGoal(e.target.value)}>
            {Object.entries(goalNames(t)).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <p>
          {goal === 'quality'
            ? t(
                'Almeno due errori corretti, zero corrette perse. I recuperi contano a parte.',
                'Correct at least two mistakes with no lost correct answers. Recoveries count separately.',
              )
            : goal === 'speed'
              ? t(
                  'Almeno il 10% di tempo e il 15% di token risparmiati senza perdere corrette.',
                  'Save at least 10% time and 15% tokens without losing correct answers.',
                )
              : t(
                  'Stesse sequenze e conclusioni, almeno il 10% di tempo risparmiato.',
                  'Identical sequences and stops, at least 10% time saved.',
                )}
        </p>
        {conflict ? (
          <p className="glWarn" role="alert">
            {t(
              'Le formule hanno obiettivi diversi. Separale in due prove.',
              'The formulas have different goals. Split them into two runs.',
            )}
          </p>
        ) : (
          !!objectives.size && (
            <small>
              {t(
                'Obiettivo fissato dalla formula. Per cambiarlo crea una revisione.',
                'The formula fixes the goal. Create a revision to change it.',
              )}
            </small>
          )
        )}
        {weakReference && (
          <small className="glWarn">
            {weakReference.reference} ·{' '}
            {t(
              'Nello storico Esteso ci sono meno di due errori espliciti da correggere. Valuta anche un riferimento più forte.',
              'Long history has fewer than two explicit mistakes to fix. Consider a stronger baseline.',
            )}
          </small>
        )}
      </div>
      {view.valid && !conflict ? (
        <Launch
          lang={lang}
          key={JSON.stringify([goal, view.entries])}
          entries={view.entries}
          build={async () => nativePlan(await sealEntries(view), goal)}
        />
      ) : (
        <div className="glCard glEmpty">
          <SlidersHorizontal />
          <strong>{t('Piano di confronto', 'Comparison plan')}</strong>
          <p>
            {t(
              'Completa la scelta delle ipotesi per vedere le prove su Breve ed Esteso. Il riferimento e il controllo sono inclusi automaticamente.',
              'Finish choosing hypotheses to see Short and Long trials. Each baseline and control is automatically included.',
            )}
          </p>
          <a href={route(t)}>{t('Confronta le ipotesi', 'Compare hypotheses')} →</a>
        </div>
      )}
    </div>
  )
}
export default function GpqaLocal({ seed, chosen, lang, ...props }) {
  const { t } = lang,
    quick = seed?.startsWith('test-') ? seed.slice(5) : null
  const standalone = quick || seed === 'new'
  const initial = quick ? [quick] : seed === 'new' ? [null] : chosen
  const [batch, setBatch] = useState(false)
  const ids = batch ? chosen : initial
  const [empty, clear] = useState(false)
  return (
    <>
      {standalone && !batch && !!chosen.length && (
        <button className="gsRefine" onClick={() => setBatch(true)}>
          {t('Usa la selezione', 'Use selection')} · {chosen.length} →
        </button>
      )}
      {ids.length > runLimit && !empty && (
        <p className="glNote">
          {t(
            'Selezione troppo ampia. Prepara un gruppo fino a 12 versioni dal registro.',
            'Selection too large. Prepare a group of up to 12 versions from the registry.',
          )}{' '}
          <button className="gsRefine" onClick={() => clear(true)}>
            {t('Scegli gruppo', 'Choose group')}
          </button>
        </p>
      )}
      {(ids.length <= runLimit || empty) && (
        <Setup
          key={String(batch)}
          lang={lang}
          initial={empty ? [] : ids}
          catalog={props.catalog}
          goal={props.goal}
          setGoal={props.setGoal}
          baseline={props.baseline}
        />
      )}
    </>
  )
}
