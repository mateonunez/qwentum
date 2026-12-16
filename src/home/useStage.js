import { useState } from 'react'
import { shortPlan } from './cohort.js'
import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { asSelection, currentEvidence, currentGroup, eligible, members, newPicks, prerequisite, revisionChoices, rosterBreakdown, stageDraft, stagePaths, stageSource } from './stagePlan.js'

export function useStage(original, stage, requested, incoming, t) {
  const [state, report] = useState('')
  const [opened, select] = useState(null)
  const active = currentEvidence(original)
  const board = (opened ?? requested) === 1 && stage !== 'official' && active.archive
    ? {...active,...active.archive} : active
  const groups = revisionChoices(board,stage)
  const latest = groups.at(-1)?.plan.revision ?? 1
  const revision = opened ?? requested ?? currentGroup(board,stage).plan?.revision ?? 1
  const saved = groups.find(g => g.plan.revision === revision)?.plan
  const windows = board.schedules ?? []
  const identity = saved?.digest ?? (stage === 'official' ? target.digest : stage === 'long' ?
    (board.frozen ?? board.readyLong)?.digest : shortPlan.digest)
  const bound = windows.find(s => s.stage === stage && s.revision === revision && s.digest === identity)
  const protectedSlot = bound && bound.state !== 'failed'
  // Scheduling protects the original Long selection before its first receipt.
  const slot = stage === 'long' && !board.frozen && !protectedSlot && !board.scheduleError &&
    !groups.length && !board.repeats?.length
  const base = saved ?? (stage === 'short' ? shortPlan : stage === 'long' && !slot ? board.frozen ?? board.readyLong : null)
  const initial = base ? rosterBreakdown(base).picked : slot
    ? members([...board.winners.filter(id => !board.draft.exclude.includes(id)), ...board.draft.include])
    : stage === 'long' ? members(board.variants) : board.nomination?.candidates ?? []
  const candidates = eligible(stage,board)
  const key = board.revisionKey ?? stageSource(stage)
  const [edit, change] = useState(() => {
    const added = newPicks(incoming, base?.variants ?? (slot ? board.variants : initial))
    return board.valid && added.length ? { key, slot, picked:members([...initial,...added]), incoming:added } : null
  })
  const picked = edit?.picked ?? initial
  const [timing,setTiming] = useState({busy:false})
  const conflict = edit && (edit.key !== key || edit.slot !== slot)
  const working = state === 'saving' || timing.busy
  const archived = board.dayZero && stage !== 'official' && base?.version !== 12
  const enabled = !archived && board.valid && !!board.revisionKey && !working && !conflict && (slot || latest < 9999)
  const ready = base ?? (stage === 'long' && revision === 1 ? original.readyLong : null)
  const plan = !edit && ready ? ready : stageDraft(stage, edit && !slot ? latest + 1 : revision,
    picked, candidates.filter(id => picked.includes(id)), key, archived ? undefined : prerequisite(board,stage))
  // Official r1 reserves time for the fixed Original pilot only. A changed
  // roster must be saved independently before it can have a time of its own.
  const schedulePlan = !edit && stage === 'official' && revision === 1 && !picked.length
    ? {...plan,digest:target.digest} : plan
  const schedule = bound?.digest === schedulePlan.digest ? bound : null
  async function reschedule(request) {
    if (edit || working || !schedulePlan.digest || board.scheduleError) return false
    setTiming({busy:true})
    const error = await board.schedule({ ...request, digest:schedulePlan.digest })
    setTiming({busy:false,error})
    return !error
  }
  function update(ids, repeat = false) {
    const next = members(ids)
    change(!repeat && !edit?.repeat && next.join() === initial.join() ? null :
      {key, slot, picked:next, repeat:repeat || edit?.repeat})
    report('')
  }
  function toggle(id, value) {
    update(value ? [...picked,id] : picked.filter(k => k !== id))
  }
  function cancel() {
    if (incoming.length) window.location.replace('#home/' + stagePaths[stage] + '/plan' + t('/it','/en'))
    change(null)
    report('')
  }
  async function save() {
    if (!enabled || !edit) return
    report('saving')
    try {
      if (slot) {
        await board.save(asSelection(board.winners,picked))
        if (incoming.length) window.location.replace('#home/' + stagePaths[stage] + '/plan' + t('/it','/en'))
      } else {
        const saved = await board.saveGroup(stage,picked,key)
        select(saved.revision)
        if (incoming.length || requested) window.location.replace('#home/' + stagePaths[stage] + '/r' + saved.revision + t('/it','/en'))
      }
      change(null)
      report('saved')
    } catch { report('error') }
  }
  return {
    stage,board,enabled,archived,edit,working,conflict,plan,candidates,toggle,update,cancel,save,
    schedule:edit ? protectedSlot && bound : schedule,schedulePlan,reschedule,timing,
    revision,groups,slot,state,picked,initial,missing:archived && !base || revision !== 1 && !saved,
    navigate(n) {
      window.location.hash = '#home/' + stagePaths[stage] + '/r' + n + t('/it','/en')
      select(null)
      cancel()
    },
  }
}
