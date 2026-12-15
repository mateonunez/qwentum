import { useState } from 'react'
import { shortPlan } from './cohort.js'
import { asSelection, currentEvidence, currentGroup, eligible, members, newPicks, revisionChoices, rosterBreakdown, stageDraft, stagePaths, stageSource } from './stagePlan.js'

export function useStage(original, stage, requested, incoming, t) {
  const [state, report] = useState('')
  const [opened, select] = useState(null)
  const board = currentEvidence(original)
  const groups = revisionChoices(board,stage)
  const latest = groups.at(-1)?.plan.revision ?? 1
  const revision = opened ?? requested ?? currentGroup(board,stage).plan?.revision ?? 1
  const saved = groups.find(g => g.plan.revision === revision)?.plan
  const base = saved ?? (stage === 'short' ? shortPlan : stage === 'long' ? board.frozen : null)
  // The original Long slot is editable until release. Later rounds get their own immutable packet.
  const slot = stage === 'long' && !base && !groups.length && !board.repeats?.length
  const initial = base ? rosterBreakdown(base).picked : slot
    ? members([...board.winners.filter(id => !board.draft.exclude.includes(id)), ...board.draft.include])
    : stage === 'long' ? members(board.variants) : board.nomination?.candidates ?? []
  const candidates = eligible(stage,board)
  const key = board.revisionKey ?? stageSource(stage)
  const [edit, change] = useState(() => {
    const added = newPicks(incoming, base?.variants ?? (slot ? board.variants : initial))
    return board.valid && added.length ? { key, picked:members([...initial,...added]), incoming:added } : null
  })
  const picked = edit?.picked ?? initial
  const conflict = edit && edit.key !== key
  const working = state === 'saving'
  const enabled = board.valid && !!board.revisionKey && !working && !conflict && (slot || latest < 9999)
  const ready = base ?? (stage === 'long' && revision === 1 ? original.readyLong : null)
  const plan = !edit && ready ? ready : stageDraft(stage, edit && !slot ? latest + 1 : revision,
    picked, candidates.filter(id => picked.includes(id)), key)
  function update(ids, repeat = false) {
    const next = members(ids)
    change(!repeat && !edit?.repeat && next.join() === initial.join() ? null :
      {key, picked:next, repeat:repeat || edit?.repeat})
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
    stage,board,enabled,edit,working,conflict,plan,candidates,toggle,update,cancel,save,
    revision,groups,slot,state,picked,initial,missing:revision !== 1 && !saved,
    navigate(n) {
      window.location.hash = '#home/' + stagePaths[stage] + '/r' + n + t('/it','/en')
      select(null)
      cancel()
    },
  }
}
