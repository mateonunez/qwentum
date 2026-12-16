import { useState, useRef, useEffect, lazy, Suspense } from 'react'
import {
  X,
  Check,
  ShieldCheck,
  FileDown,
  FileUp,
  ChevronRight,
  Play,
  Pause,
  AlertTriangle,
} from 'lucide-react'
import { rosterBreakdown, rosterGroups, stageRows } from './stagePlan.js'
import { caps, contexts, turnCaps, jobs, heldTask, seal, validate, contractError } from './contracts.js'
import { arm, shortCap, suiteKind, planDraft, updateSuite, participants } from './benchWorkspace.js'
import VariantPicker from './VariantPicker.jsx'
import { Capacity } from './RunOverview'
import { deadlines, minRate } from './runReport.js'
import metal from '../../benchmark/bench-ud-v1.json' with { type: 'json' }
import { eligibility, registered } from './variants.js'
import { suiteLabel, pilotTasks } from '../transfer.js'
import { Prompt } from '../TestCatalog'
import catalog from '../../benchmark/transfer-v1.json'

const ProposalBridge = lazy(() => import('./ProposalBridge.jsx'))
const IdeaReview = lazy(() => import('./IdeaReview.jsx'))

export function Drawer({ title, close, children, closeLabel }) {
  const box = useRef(null)
  useEffect(() => {
    const dialog = box.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="bxDialog"
      aria-label={title}
      ref={box}
      onCancel={close}
      onClick={(e) => {
        if (e.target === box.current && e.clientX < box.current.getBoundingClientRect().left) close()
      }}
    >
      <header className="hmLine">
        <h2>{title}</h2>
        <button className="hmBtn" onClick={close} aria-label={closeLabel}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  )
}

function Edit({ lang, plan, plans, names, save, ideas, draft, set, toggle, requested }) {
  const { t, fmt } = lang
  const [error, warn] = useState('')
  const [busy, work] = useState(false)
  const input = useRef(null)
  const ud = draft.version === 4
  let list = []
  try {
    list = jobs(draft)
  } catch {}
  const change = (patch) => {
    set({ ...draft, ...patch })
    warn('')
  }
  async function commit(file) {
    work(true)
    try {
      if (file?.size > 32768) throw Error()
      const next = file ? await validate(JSON.parse(await file.text())) : await seal(draft)
      await save(next)
    } catch (e) {
      warn(
        e.message === 'conflict'
          ? t(
              'Esiste già una revisione diversa con lo stesso ID e numero.',
              'Another plan already uses this ID and revision.',
            )
          : e.message === 'storage'
            ? t('Salvataggio locale non disponibile.', 'Local storage unavailable.')
            : contractError(e, t),
      )
    } finally {
      work(false)
    }
  }
  const exportURL = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(plan, null, 2))
  return (
    <>
      <div className="bxBody">
        <div className="hmLine">
          <span>
            {plan.id} · r{plan.revision} · {plan.digest.slice(0, 10)}
          </span>
          <div className="hmPills">
            <a className="hmBtn" href={exportURL} download={plan.id + '-r' + plan.revision + '.json'}>
              <FileDown />
              {t('Esporta attuale', 'Export current')}
            </a>
            <input
              ref={input}
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) commit(file)
                e.target.value = ''
              }}
            />
            <button className="hmBtn" disabled={busy} onClick={() => input.current.click()}>
              <FileUp />
              {t('Importa piano', 'Import plan')}
            </button>
          </div>
        </div>
        <div className="bxPair">
          <label>
            {t('ID piano', 'Plan ID')}
            <input
              className="hmInput"
              value={draft.id}
              maxLength={48}
              onChange={(e) => {
                const id = e.target.value
                change({
                  id,
                  revision: Math.max(0, ...plans.filter((p) => p.id === id).map((p) => p.revision)) + 1,
                })
              }}
            />
          </label>
          <label>
            {t('Nuova revisione', 'New revision')}
            <input
              className="hmInput"
              type="number"
              min="1"
              max="999999"
              value={draft.revision || ''}
              onChange={(e) => change({ revision: +e.target.value })}
            />
          </label>
        </div>
        {ud ? (
          <p>{t(
            'Solo Originale. Le modifiche Q8 di Compact richiedono una nuova calibrazione.',
            'Original only. Compact Q8 edits require fresh calibration.',
          )}</p>
        ) : <>
        {requested && <p>{t(
          'Bozza per Compact su Strata. Il pilota Unsloth resta separato.',
          'Draft for Compact on Strata. The Unsloth pilot stays separate.',
        )}</p>}
        <VariantPicker {...{ t, names, ideas, toggle, requested }} active={draft.variants} />
        <p role="status">
          {draft.variants.length === 1
            ? t(
                'Solo Originale per calibrare il budget. Seleziona un’ipotesi per confrontarla sulle stesse prove.',
                'Original only for budget calibration. Select a hypothesis to compare it on the same tasks.',
              )
            : participants(draft).included.join(' / ') +
              ' vs ' +
              arm('Original', t) +
              ' · ' +
              t(
                'Stesse prove su tutti i benchmark del piano.',
                'Same tasks across all benchmarks in this plan.',
              )}
        </p>
        </>}
        {draft.lanes[0]?.suite === 'baseline' ? (
          <p>{t('Controllo fisso · 12 domande · 1.024 token ciascuna.', 'Fixed check · 12 questions · 1,024 tokens each.')}</p>
        ) : <>
        <h3>{t('Prove e budget totali', 'Tasks and total budgets')}</h3>
        <p>
          {t(
            'Ogni budget avvia una prova indipendente. L’ordine di selezione definisce l’ordine delle prove.',
            'Each budget defines a fresh trial. Selection order determines trial order.',
          )}
        </p>
        {Object.entries(pilotTasks).map(([suite, tasks]) => {
          const lane = draft.lanes.find((l) => l.suite === suite)
          return (
            <details key={suite} className="bxSuite">
              <summary>
                <ChevronRight />
                <span>
                  <b>{suiteLabel(suite, t)}</b> · {lane?.ids.length ?? 0}/{tasks.length}
                </span>
                <strong>
                  {lane
                    ? lane.caps.map(shortCap).join(' · ') || t('Scegli limite', 'Choose cap')
                    : t('Escluso', 'Excluded')}
                </strong>
              </summary>
              <p>{suiteKind(suite, t)}</p>
              {tasks.map(({ id }) => (
                <label key={id} className="bxToggle">
                  <input
                    type="checkbox"
                    checked={lane?.ids.includes(id) ?? false}
                    disabled={!!heldTask(suite, id)}
                    onChange={() => change(updateSuite(draft, suite, 'ids', id))}
                  />
                  {id}
                  {heldTask(suite, id) && <em>{t('Capacità insufficiente', 'Insufficient capacity')}</em>}
                </label>
              ))}
              {lane && (
                <div className="hmPills">
                  {caps.map((n) => (
                    <button
                      className="hmBtn"
                      key={n}
                      aria-pressed={lane.caps.includes(n)}
                      onClick={() => change(updateSuite(draft, suite, 'caps', n))}
                    >
                      {fmt(n)}
                    </button>
                  ))}
                </div>
              )}
            </details>
          )
        })}
        <Capacity list={list} lang={lang} />
        <h3>{t('Limiti per turno', 'Per-turn limits')}</h3>
        <div className="bxPair">
          {[
            [t('Token in ingresso', 'Input tokens'), 'context', contexts],
            [t('Token generati', 'Generated tokens'), 'turnCap', turnCaps],
          ].map(([label, key, opts]) => (
            <label key={key}>
              {label}
              <select value={draft[key]} onChange={(e) => change({ [key]: +e.target.value })}>
                {opts.filter((v) => !ud || v <= (key === 'context' ? metal.inputLimit : metal.turnLimit)).map((v) => (
                  <option key={v} value={v}>
                    {fmt(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        </>}
        <label className="bxToggle">
          <input
            type="checkbox"
            checked={draft.capture}
            onChange={(e) => change({ capture: e.target.checked })}
          />
          {t('Conserva il ragionamento solo su questo Mac', 'Keep reasoning on this Mac only')}
        </label>
        <p>
          {ud ? metal.model + ' · ' + metal.runtime + ' · High · EN · ' + metal.decoding : t(
            'Qwen4 Compact · High · greedy · inglese · processo singolo. Ogni revisione conserva i risultati precedenti.',
            'Qwen4 Compact · High · greedy · English · one worker. Earlier results stay with their revision.',
          )}
        </p>
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        <div className="hmLine">
          <span>
            {list.length
              ? fmt(list.length) +
                t(' prove · massimo ', ' trials · up to ') +
                fmt(list.reduce((n, j) => n + j.cap, 0)) +
                ' tok'
              : t('Controlla ID, prove e budget', 'Check ID, tasks and budgets')}
          </span>
          <button className="hmBtn bxPrimary" disabled={busy || !list.length} onClick={() => commit()}>
            {t('Salva piano', 'Save plan')}
            <Check />
          </button>
        </div>
        <p>
          {t(
            'Salvato nel browser. Avvio separato.',
            'Saved in this browser. Starting requires a separate action.',
          )}
        </p>
      </footer>
    </>
  )
}

export function Editor(props) {
  const {
    lang: { t },
    close,
  } = props
  const [draft, set] = useState(() => planDraft(props.plan, props.plans, props.requested))
  const toggle = (id) => {
    if (draft.version === 4 || !registered(id)) return
    const active = draft.variants
    const next = active.includes(id) ? active.filter((v) => v !== id) : [...active, id]
    set({ ...draft, variants: next, mode: next.length > 1 ? 'comparison' : 'pilot' })
  }
  const [tab, select] = useState(props.tab)
  const [visited, visit] = useState([props.tab])
  const go = (id) => {
    if (!visited.includes(id)) visit([...visited, id])
    select(id)
  }
  return (
    <Drawer
      title={t('Configura esperimento', 'Configure experiment')}
      close={close}
      closeLabel={t('Chiudi', 'Close')}
    >
      <div className="hmPills bxTabs">
        {[
          ['plan', t('Piano', 'Plan')],
          ...(draft.version === 4 ? [] : [['ideas', t('Idee e prove', 'Ideas & evidence')]]),
          ['intake', t('Proposte', 'Proposals')],
        ].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => go(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="bxEdit" hidden={tab !== 'plan'}>
        <Edit {...props} draft={draft} set={set} toggle={toggle} ideas={() => go('ideas')} />
      </div>
      {visited.includes('ideas') && (
        <div className="bxBody" hidden={tab !== 'ideas'}>
          <Suspense fallback="…">
            <IdeaReview lang={props.lang} plan={draft} toggle={toggle} configure={() => go('plan')} />
          </Suspense>
        </div>
      )}
      {visited.includes('intake') && (
        <div className="bxBody" hidden={tab !== 'intake'}>
          <Suspense fallback="…">
            <ProposalBridge lang={props.lang} id={props.seedId} />
          </Suspense>
        </div>
      )}
    </Drawer>
  )
}

export function Tests({ selected, plan, lang: { t, fmt }, close, names }) {
  const [focus, set] = useState(selected)
  return (
    <Drawer title={t('Test del piano', 'Planned tests')} close={close} closeLabel={t('Chiudi', 'Close')}>
      <div className="bxBody">
        {plan.version >= 4 && (
          <p>{metal.model} · {metal.runtime} · {metal.decoding}</p>
        )}
        {plan.version >= 5
          ? (plan.version === 9 ? [plan.reference, plan.edited] : plan.variants).map((id) => (
            <p key={id}>
              <b>{id}</b> · {names[id]} · {plan.afterClose && t('Riga iniziale ', 'Initial row ')}
              {id === 'P119' ? t('Scelta fra Originale e H16.3 alla prima divergenza','Route between Original and H16.3 at first divergence')
                : <>Q6_K <code>{(plan.closeRows?.[id] ?? stageRows[id]).slice(0,12)}</code></>}
              {plan.afterClose && <> · {{
                keep: t('Punteggio invariato', 'Unchanged score'),
                mask: t('Blocca ulteriori chiusure', 'Block further closes'),
                restore: t('Dopo la prima chiusura ripristina il punteggio originale', 'Restore the original score after the first close'),
              }[plan.afterClose[id]]}</>}
            </p>
          ))
          : participants(plan).included.map((id) => (
          <p key={id}>
            <b>{id}</b> · {names[id]} · {eligibility(id, t)}
          </p>
        ))}
        {plan.lanes.map((l) => (
          <div key={l.suite}>
            <h3>{suiteLabel(l.suite, t)}</h3>
            <div className="hmPills">
              {l.ids.map((id) => (
                <button
                  className="hmBtn"
                  key={id}
                  aria-pressed={focus.id === id && focus.suite === l.suite}
                  onClick={() => set({ suite: l.suite, id })}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>
        ))}
        <h3>{focus.id}</h3>
        {focus.suite.startsWith('gpqa-') ? (
          <p>
            {suiteKind(focus.suite, t)} · {fmt(plan.lanes.find((l) => l.suite === focus.suite).caps[0])} tok
            <br />{t('GPQA Extended in inglese. Testo e risposte restano sul Mac.',
              'English GPQA Extended. Questions and keys stay on this Mac.')}
          </p>
        ) : focus.suite === 'baseline' ? (
          <p>
            {{ M: t('Matematica', 'Math'), L: t('Logica', 'Logic'), P: 'Python' }[focus.id[0]]}
            {' · '}{t('Domanda', 'Question')} {focus.id.slice(1)} · {fmt(plan.turnCap)} tok
            <br />{t('Una lettera A–D dopo la chiusura. Errori, formato e limiti restano separati.',
              'One letter A–D after closing. Wrong answers, format errors and limits stay separate.')}
          </p>
        ) : <div className="bxPrompt">
          <Prompt
            key={focus.suite + '-' + focus.id}
            item={pilotTasks[focus.suite].find((task) => task.id === focus.id)}
            id={focus.suite + '-' + focus.id}
            expected={catalog.promptDigest}
            t={t}
          />
        </div>}
      </div>
    </Drawer>
  )
}

async function action(path, data) {
  const r = await fetch('/__ultima/bench/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Qwentum': 'dashboard' },
    body: JSON.stringify(data),
    cache: 'no-store',
  })
  if (!r.ok) throw Error()
  return r.json()
}

export function GroupReview({ plan, names, t, fmt }) {
  const panel = plan.lanes[0]
  const cap = panel.caps[0]
  const timeout = deadlines[panel.suite]
  const breakdown = rosterBreakdown(plan)
  return <>
    <div className="crReviewTitle">
      <h3>{suiteLabel(panel.suite,t)} · r{plan.revision}</h3>
      <span className="crCount">{fmt(breakdown.trials)} {t('prove','trials')}</span>
    </div>
    <p>{plan.variants.length} {t('versioni','versions')} × {panel.ids.length} {t('domande','questions')} · {fmt(cap)} {t('token a risposta','tokens per answer')}</p>
    {plan.version === 12 && <p>{t('Giorno zero','Day Zero')} · Metal 37/42 · {t('Seme','Seed')} {plan.seed}</p>}
    <dl className="crReviewList">
      {rosterGroups(breakdown,t).map(([label,ids]) =>
        <div key={label}><dt>{label}</dt><dd>{ids.join(' · ')}</dd></div>)}
    </dl>
    <details className="crRules crReviewDetails">
      <summary>{t('Varianti e dettagli tecnici','Variants and technical details')}</summary>
      <p>{metal.model} · {metal.runtime} · {metal.decoding}</p>
      <dl className="crReviewList">
        {plan.variants.map(id => <div key={id}><dt>{id}</dt><dd>{names[id] ?? arm(id,t)}</dd></div>)}
      </dl>
      <p>{t('Contesto','Context')} {fmt(plan.context)} · {fmt(breakdown.trials * cap)} {t('token generati al massimo','generated tokens maximum')}</p>
      <p>{t('Per raggiungere il limite in ','Reaching the cap within ')}{fmt(timeout)} s
        {t(' servono almeno ',' requires at least ')}{fmt(minRate(cap,timeout),1)} tok/s
        {t(' inclusa la preparazione.',' including setup.')}</p>
      <p className="bxHash">{plan.id} · SHA-256 · {plan.digest}</p>
    </details>
  </>
}

function RunReview({ plan, names, t, fmt }) {
  const list = jobs(plan)
  return <>
    <h3>
      {plan.id} · r{plan.revision} ·{' '}
      {plan.version === 9 ? 'P119 · ' + names.P119 : plan.mode === 'pilot'
        ? t('Solo Originale', 'Original only')
        : t('Confronto con Originale', 'Comparison with Original')}
    </h3>
    {plan.version >= 4 && <p>{metal.model} · {metal.runtime} · {metal.decoding}</p>}
    {plan.version !== 9 && participants(plan).included.map((id) => (
      <p key={id}>
        <b>{id}</b> · {names[id]} · {eligibility(id, t)}
      </p>
    ))}
    {plan.lanes.map((l) => (
      <div key={l.suite} className="hmLine bxSummary">
        <strong>{suiteLabel(l.suite, t)}</strong>
        <span>
          {l.ids.length} × {l.caps.map((n) => fmt(n)).join(' / ')} tok
        </span>
        <small>
          {t(
            'Raggiungere il tetto più alto richiede almeno',
            'Reaching the highest cap requires at least',
          )}{' '}
          {fmt(minRate(Math.max(...l.caps), deadlines[l.suite]), 1)} tok/s ·{' '}
          {t('tempo massimo', 'timeout')} {fmt(deadlines[l.suite])} s
        </small>
      </div>
    ))}
    <p>
      {list.length} {t('prove', 'trials')} · {fmt(list.reduce((n, j) => n + j.cap, 0))}{' '}
      {t('token generati al massimo', 'generated tokens maximum')} · {t('Per turno', 'Per turn')}{' '}
      {fmt(plan.context)} in / {fmt(plan.turnCap)} out
    </p>
    <p>
      {t(
        'La velocità minima include anche preparazione, strumenti e verifica. Il limite di tempo può fermare la prova prima dei token.',
        'Minimum throughput includes setup, tools and grading. The time limit can stop a trial before its token cap.',
      )}
    </p>
    <p className="bxHash">SHA-256 · {plan.digest}</p>
  </>
}

export function Review({ lang: { t, fmt }, plan, feed, pause, close, refresh, names }) {
  const [busy, set] = useState(false)
  const [checked, report] = useState(null)
  const [error, warn] = useState('')
  const [confirmed, confirm] = useState(false)
  useEffect(() => {
    if (!checked?.ready) return
    const reset = setTimeout(() => {
      report(null)
      confirm(false)
      warn(t('Verifica scaduta. Ripeti il controllo.', 'Check expired. Please check again.'))
    }, 115000)
    return () => clearTimeout(reset)
  }, [checked])
  const [session] = useState(feed?.session)
  const grouped = [10,11,12].includes(plan.version)
  const [until, deadline] = useState('')
  const end = Math.floor(new Date(until).getTime() / 1000)
  async function send() {
    set(true)
    warn('')
    try {
      if (pause) await action('pause', { digest: plan.digest, session })
      else if (checked?.ready && confirmed)
        await action('start', { ticket: checked.ticket, approve: plan.digest, ...(grouped && {deadline:checked.deadline}) })
      else {
        report(grouped ? await action('groups/check',{ digest:plan.digest,deadline:end }) : await action('check', { plan }))
        return
      }
      refresh(pause)
      close()
    } catch {
      report(null)
      confirm(false)
      warn(
        t(
          'Richiesta non confermata. Controlla il server locale e ripeti la verifica.',
          'Request not confirmed. Check the local server and repeat the check.',
        ),
      )
    } finally {
      set(false)
    }
  }
  const ready = !!checked?.ready
  const reasons = {
    revision: t('Revisione già utilizzata', 'Revision already in use'),
    runtime: t(
      'Ambiente locale o identità dei file da verificare',
      'Check local runtime and file identities',
    ),
    image: t('Immagine isolata non disponibile o modificata', 'Isolated image missing or changed'),
  }
  return (
    <Drawer
      closeLabel={t('Chiudi', 'Close')}
      title={pause ? t('Metti in pausa', 'Pause run') : t('Verifica e avvia', 'Check and start')}
      close={close}
    >
      <div className="bxBody">
        {grouped ? <GroupReview {...{plan,names,t,fmt}} /> : <RunReview {...{plan,names,t,fmt}} />}
        {pause ? (
          <p>
            {t(
              'Alla ripresa si riparte dall’ultima prova incompleta. Le consegne salvate tornano alla verifica. I risultati valutati restano intatti.',
              'Resuming restarts an unfinished trial or retries grading for saved submissions. Graded results are preserved.',
            )}
          </p>
        ) : (
          <>
            {grouped && <div className="crDeadline">
              <label>
                {t('Pausa entro · ora locale','Pause by · local time')}
                <input type="datetime-local" value={until} required disabled={busy || ready}
                  aria-describedby="gpqaCutoff" aria-invalid={!!until && !(end > Date.now()/1000)}
                  onChange={event => { deadline(event.target.value); report(null); warn('') }} />
              </label>
              <small id="gpqaCutoff">{until && !(end > Date.now()/1000)
                ? t('Scegli un orario futuro.', 'Choose a future time.')
                : t('L’avvio è manuale. A quest’ora il giro si ferma se è ancora in corso.',
                  'Start manually. At this time the round pauses if still running.')}</small>
            </div>}
            <p>{t('L’avvio richiede alimentazione, batteria almeno al 70% e il blocco esclusivo.',
              'Starting requires AC power, at least 70% battery and the exclusive lock.')} {plan.capture
                ? t('Il ragionamento resta sul Mac.', 'Reasoning stays on this Mac.')
                : t('Si salvano solo i conteggi.', 'Only counts are saved.')}</p>
            {checked && (
              <div role="status" className="bxCheck">
                <h3>
                  {ready ? <ShieldCheck /> : <AlertTriangle />}
                  {ready
                    ? t('Verifica superata', 'Check passed')
                    : checked.busy
                      ? t('Un altro processo è attivo', 'Another worker is active')
                      : t('Verifica incompleta', 'Check incomplete')}
                </h3>
                {checked.holds.map((h, i) => (
                  <p key={i}>{[h.suite, h.id, reasons[h.reason] ?? h.reason].filter(Boolean).join(' · ')}</p>
                ))}
                {ready && (
                  <label className="bxToggle">
                    <input type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
                    {t(
                      'Confermo i budget e autorizzo le prove rimanenti di questa revisione.',
                      'I approve these budgets and the remaining trials of this revision.',
                    )}
                  </label>
                )}
              </div>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer>
        <div className="hmLine">
          <button className="hmBtn" onClick={close}>
            {t('Chiudi', 'Close')}
          </button>
          <button
            className="hmBtn bxPrimary"
            onClick={send}
            disabled={busy || (ready && !confirmed) || (grouped && !pause && !(end > Date.now()/1000)) || !import.meta.env.DEV}
          >
            {busy ? (
              '…'
            ) : pause ? (
              <>
                <Pause />
                {t('Conferma pausa', 'Confirm pause')}
              </>
            ) : ready ? (
              <>
                <Play />
                {t('Avvia prove', 'Start trials')}
              </>
            ) : (
              <>
                <ShieldCheck />
                {t('Verifica senza avviare', 'Check without starting')}
              </>
            )}
          </button>
        </div>
      </footer>
    </Drawer>
  )
}
