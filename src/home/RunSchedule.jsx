import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarClock, CalendarX2, Check, Clock3 } from 'lucide-react'
import { Drawer, GroupReview } from './BenchEditor.jsx'
import { cohortNames } from './Cohort.jsx'
import { rosterBreakdown } from './stagePlan.js'
import { afterConflicts, checkWindow, initialWindow, isLocked, isPlanned, localMinute } from './scheduleForm.js'
import { suiteLabel } from '../transfer.js'
import './runSchedule.css'

const clock = () => Math.floor(Date.now() / 1000)

export function slotLabel(slot, official, t) {
  const states = {
    scheduled:t('Avvio programmato','Scheduled start'),
    reserved:t('Solo prenotazione','Reservation only'),
    expired:t('Prenotazione scaduta','Reservation expired'),
    starting:t('Avvio in corso','Starting'),
    running:t('In esecuzione','Running'),
    failed:t('Avvio non riuscito','Start failed'),
    missed:t('Orario di avvio superato','Start missed'),
    cancelled:t('Programmazione annullata','Schedule cancelled'),
    finished:t('Finestra conclusa','Window ended'),
    inactive:t('Programmazione inattiva','Schedule inactive'),
  }
  return states[slot?.state] ?? (official ? t('Prenotazione senza avvio','Reservation only') : t('Avvio singolo','One-time start'))
}

function explanation(code, t) {
  return {
    clock:t('Scegli due orari validi e univoci. Controlla il cambio dell’ora.', 'Choose two valid, unambiguous times. Check for daylight saving changes.'),
    start:t('Programma l’avvio con un anticipo da 1 minuto a 30 giorni.', 'Start between one minute and 30 days from now.'),
    deadline:t('Scegli una fine successiva all’inizio e non oltre 24 ore dopo.', 'The end must be after the start, within 24 hours.'),
    same:t('Modifica almeno un orario.', 'Change at least one time.'),
    conflict:t('Questa finestra si sovrappone a un altro giro.', 'This time overlaps another round.'),
    changed:t('Il piano o l’orario è cambiato. Chiudi e riapri per controllare i dati.', 'The plan or schedule changed. Close and reopen to review the latest details.'),
    time:t('Controlla gli orari e il fuso del Mac.', 'Check the times and the Mac time zone.'),
    preflight:t('Verifica non superata. Controlla la configurazione sul Mac.', 'Preflight failed. Check the setup on the Mac.'),
    unavailable:t('Stato non confermato. Controlla la connessione al Mac e aggiorna la pagina.', 'Status unconfirmed. Check the connection to the Mac and refresh the page.'),
    locked:t('Modifiche sospese da 30 secondi prima dell’avvio. Controlla lo stato del giro.', 'Changes close 30 seconds before launch. Check the round status.'),
  }[code]
}

export function WindowRange({ slot, t }) {
  const format = new Intl.DateTimeFormat(t('it-IT','en-GB'), {
    day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', timeZone:slot.zone,
  })
  const stamp = seconds => <time dateTime={new Date(seconds * 1000).toISOString()}>{format.format(seconds * 1000)}</time>
  return <span className="qsWindow">
    {stamp(slot.start)} <ArrowRight aria-label={t('fino a','to')} /> {stamp(slot.deadline)} <small>{slot.zone}</small>
  </span>
}

function OfficialSummary({ plan, t, fmt }) {
  const candidates = plan.variants.filter(id => id !== 'Original')
  return <>
    <div className="crReviewTitle">
      <h3>{t('Benchmark ufficiali','Official benchmarks')} · r{plan.revision}</h3>
      <span className="crCount">{fmt(rosterBreakdown(plan).trials)} {t('prove proposte','proposed trials')}</span>
    </div>
    <p>{plan.lanes.map(lane => suiteLabel(lane.suite,t)).join(' · ')}</p>
    <dl className="crReviewList">
      <div><dt>{t('Pilota','Pilot')}</dt><dd>{t('Originale','Original')}</dd></div>
      {!!candidates.length && <div><dt>{t('Candidature','Nominees')}</dt><dd>{candidates.join(' · ')}</dd></div>}
      <div><dt>{t('Contesto','Context')}</dt><dd>{fmt(plan.context ?? plan.modelContext)} tok</dd></div>
    </dl>
    <p>{t('La prenotazione salva solo gli orari. Il pilota e le candidature richiedono verifiche e approvazioni separate.',
      'A reservation only saves the time window. The pilot and nominees need separate checks and approval.')}</p>
  </>
}

function ScheduleDrawer({ plan, schedule, schedules = [], t, fmt, disabled, busy, onChange, error, official, close }) {
  const [slot] = useState(schedule)
  const [frozen] = useState(plan)
  const [now, tick] = useState(clock)
  const [mode, setMode] = useState(isPlanned(slot) ? 'manage' : 'edit')
  const [fields, change] = useState(() => initialWindow(slot,now))
  const [confirmed, confirm] = useState(false)
  const [failed, fail] = useState(false)
  const body = useRef(null)
  const editing = mode === 'edit'
  const removing = mode === 'cancel'
  const planned = isPlanned(slot)
  const changed = frozen.digest !== plan.digest || slot?.id !== schedule?.id || slot?.state !== schedule?.state ||
    slot?.start !== schedule?.start || slot?.deadline !== schedule?.deadline
  const blocked = changed ? 'changed' : isLocked(slot,now) ? 'locked' : disabled && !removing ? 'unavailable' : null
  const timing = checkWindow(fields,slot,schedules,official,now)
  const issue = blocked ?? (editing ? timing.issue : null)
  const alternative = timing.overlap && afterConflicts(fields,slot,schedules,now)
  const submitDisabled = busy || !!issue || (!removing && !official && !confirmed)
  const title = removing ? t('Annullare la programmazione?', 'Cancel schedule?')
    : !editing ? slotLabel(slot,official,t) : planned ? t('Modifica orari','Change times')
    : official ? t('Prenota una finestra','Reserve a window') : t('Programma avvio','Schedule start')

  useEffect(() => {
    const timer = setInterval(() => tick(clock()), 5000)
    return () => clearInterval(timer)
  }, [])

  function show(next) {
    confirm(false)
    fail(false)
    setMode(next)
    body.current?.focus()
    body.current?.scrollTo(0,0)
  }

  async function submit() {
    const current = clock()
    tick(current)
    if (busy || changed || isLocked(slot,current)) return
    const next = checkWindow(fields,slot,schedules,official,current)
    if (!removing && (disabled || next.issue || !editing || (!official && !confirmed))) return
    const request = removing ? { action:'cancel', id:slot.id }
      : { action:planned ? 'reschedule' : 'schedule', id:planned ? slot.id : null, ...next }
    fail(false)
    try {
      if (await onChange(request)) return close()
    } catch { /* Treat a lost response as unconfirmed. */ }
    fail(true)
    confirm(false)
  }

  return <Drawer title={title} close={close} closeLabel={t('Chiudi','Close')}>
    <div className="bxBody qsBody" tabIndex={-1} ref={body}>
      {planned && <div className="qsCurrent"><Clock3 aria-hidden="true" />
        <WindowRange slot={slot} t={t} />
      </div>}
      {official ? <OfficialSummary plan={frozen} {...{t,fmt}} /> : <GroupReview plan={frozen} {...{t,fmt}} names={cohortNames(t)} />}
      {removing ? <p>{t('Rimuovi solo la programmazione. Il piano e i risultati restano disponibili.',
        'This removes the schedule only. The plan and results stay available.')}</p> : <>
        {editing && <fieldset className="qsFields" disabled={busy || !!blocked}>
          <legend>{t('Ora locale','Local time')} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</legend>
          {['start','deadline'].map(key => <label key={key}>
            {key === 'start' ? t('Inizio','Start') : official ? t('Fine','End') : t('Pausa entro','Pause by')}
            <input type="datetime-local" value={fields[key]} required
              min={key === 'start' ? localMinute(now + 60) : fields.start}
              aria-invalid={issue === key || issue === 'clock'}
              onChange={event => {
                change({...fields,[key]:event.target.value})
                confirm(false)
                fail(false)
              }} />
          </label>)}
          {!timing.issue && <small>{t('Durata massima','Maximum duration')} · {Math.floor((timing.deadline - timing.start)/3600)} h {Math.floor((timing.deadline - timing.start)%3600/60)} min</small>}
        </fieldset>}
        {timing.overlap && !blocked && editing && <div className="qsConflict">
          <strong>GPQA {timing.overlap.stage === 'short' ? t('Breve','Short') : t('Esteso','Long')} · r{timing.overlap.revision}</strong>
          <WindowRange slot={timing.overlap} t={t} />
          {alternative && <button className="hmBtn" disabled={busy}
            onClick={() => { change(alternative); confirm(false); fail(false) }}>
            <CalendarClock />{t('Usa il primo spazio libero','Use next free slot')}
          </button>}
        </div>}
        {!official && <p>{t('Lascia il Mac acceso e alimentato, con la sessione aperta. All’avvio servono almeno il 70% di batteria e il modello libero. Se il giro è ancora in corso, si fermerà all’orario di pausa.',
          'Keep the Mac on, plugged in and signed in. Starting requires at least 70% battery and an idle model. The round pauses at the cutoff if still running.')}</p>}
      </>}
    </div>
    <footer className="qsFooter" aria-busy={busy}>
      {!official && editing && <label className="bxToggle">
        <input type="checkbox" checked={confirmed} disabled={busy || !!issue} onChange={event => confirm(event.target.checked)} />
        {t('Autorizzo un solo avvio automatico con le versioni e i budget indicati.',
          'I authorize one automatic start with these versions and budgets.')}
      </label>}
      {(issue || failed) && <p role={issue === 'same' ? 'status' : 'alert'}>{explanation(issue || error,t) ?? explanation('unavailable',t)}</p>}
      <div className="hmLine">
        {editing || removing ? <>
          <button type="button" className="hmBtn" disabled={busy} onClick={() => planned ? show('manage') : close()}>
            {planned ? t('Indietro','Back') : t('Chiudi','Close')}
          </button>
          <button type="button" className={'hmBtn ' + (removing ? 'qsRemove' : submitDisabled ? '' : 'bxPrimary')} onClick={submit}
            disabled={submitDisabled}>
            {removing ? <CalendarX2 /> : <Check />}
            {busy ? t('Verifica in corso…','Checking…') : removing ? t('Sì, annulla','Yes, cancel')
              : planned ? t('Conferma modifica','Confirm change')
              : official ? t('Salva prenotazione','Save reservation') : t('Conferma orari','Confirm schedule')}
          </button>
        </> : <>
          <button type="button" className="hmBtn qsRemove" disabled={busy || changed || isLocked(slot,now)} onClick={() => show('cancel')}>
            {t('Annulla programmazione','Cancel schedule')}
          </button>
          <button type="button" className="hmBtn" disabled={busy || !!blocked} onClick={() => show('edit')}>
            <CalendarClock />{t('Modifica orari','Change times')}
          </button>
        </>}
      </div>
    </footer>
  </Drawer>
}

export default function RunSchedule(props) {
  const { schedule, t, plan, stage, disabled, busy } = props
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  const official = stage === 'official'
  const planned = isPlanned(schedule)
  const pending = ['starting','running'].includes(schedule?.state)
  return <>
    <section className="qsStrip" data-state={schedule?.state}>
      <CalendarClock aria-hidden="true" />
      <div role="status">
        <strong>{slotLabel(schedule,official,t)}</strong>
        {schedule ? <WindowRange slot={schedule} t={t} /> :
          <small>{!plan.digest ? t('Salva prima il piano.','Save the plan first.')
            : official ? t('Scegli gli orari per il piano in revisione.','Set aside time for the plan under review.')
            : t('Scegli quando avviare e sospendere questo giro.','Choose when to start and pause this round.')}</small>}
      </div>
      {!pending && <button type="button" className="hmBtn" disabled={busy || (!planned && disabled)}
        ref={trigger} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {planned ? t('Gestisci','Manage') : official ? t('Prenota','Reserve') : t('Programma','Schedule')}
        <ArrowRight aria-hidden="true" />
      </button>}
    </section>
    {open && <ScheduleDrawer {...props} official={official} close={() => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()) }} />}
  </>
}
