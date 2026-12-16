import { useEffect, useState } from 'react'
import { localRead } from '../unifiedView.js'
import { fresh } from './benchWorkspace.js'
import { dayZeroPlans } from './stagePlan.js'
import { validate } from './contracts.js'
import archive from '../../benchmark/gpqa-archive-v1.json' with { type: 'json' }
import { emptyDraft, longDraft, selectionBoard, validDraft } from './cohort.js'

const {winners,selection,shortGrades,digest} = archive.firstLong
const preview = { ...selectionBoard({}), frozen:{...longDraft(winners,selection,shortGrades),digest},
  groups:dayZeroPlans().map(plan => ({plan})), valid:false, preview:true }

export function useCohort(enabled = true, overview = false) {
  const [record, setRecord] = useState(null)
  const [epoch, reload] = useState(0)
  useEffect(() => {
    if (!enabled || !import.meta.env.DEV) return
    const request = new AbortController()
    let timer
    let fetching = false
    async function read() {
      if (fetching || request.signal.aborted) return
      fetching = true
      try {
        const board = await localRead(overview ? 'bench/overview' : 'bench/round', request.signal)
        if (!validDraft(board.draft)) throw Error('Invalid selection')
        if (board.frozen) await validate(board.frozen)
        if (board.readyLong) await validate(board.readyLong)
        for (const key of ['short','long','previous']) {
          if (board[key]) board[key] = fresh(board[key],board[key].digest)
        }
        for (const item of board.groups ?? []) {
          await validate(item.plan)
          if (item.report) item.report = fresh(item.report,item.plan.digest)
        }
        if (!request.signal.aborted) setRecord({ ...board, readAt:Date.now() })
      } catch {
        if (!request.signal.aborted) setRecord({ ...preview, error: true, draft: emptyDraft })
      } finally {
        fetching = false
        if (!request.signal.aborted) timer = setTimeout(read, document.hidden ? 30000 : 5000)
      }
    }
    function resume() {
      if (document.hidden) return
      clearTimeout(timer)
      read()
    }
    document.addEventListener('visibilitychange', resume)
    read()
    return () => {
      request.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [enabled, overview, epoch])
  async function saveGroup(stage, picked, evidence) {
    if (!record?.valid || evidence !== record.revisionKey) throw Error('Stale evidence')
    const result = await fetch('/__ultima/bench/groups', {
      method:'POST', headers:{ 'Content-Type':'application/json', 'X-Qwentum':'dashboard' },
      body:JSON.stringify({stage,picked,evidence}),
    })
    reload(i => i + 1)
    if (!result.ok) throw Error('Group conflict')
    const plan = await validate((await result.json()).draft)
    if (plan.stage !== stage || plan.evidence !== evidence ||
        JSON.stringify(plan.picked) !== JSON.stringify(picked)) throw Error('Unexpected roster')
    setRecord(previous => {
      if (!previous || previous.revisionKey !== evidence || previous.groups.some(g => g.plan.digest === plan.digest)) return previous
      return { ...previous, groups:[...previous.groups,{plan}] }
    })
    return plan
  }
  async function save(next) {
    if (!record?.valid || record.frozen || !validDraft(next)) throw Error('Selection unavailable')
    const result = await fetch('/__ultima/bench/round', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Qwentum': 'dashboard' },
      body: JSON.stringify({ previous: record.draft, next }),
    })
    reload(i => i + 1)
    if (!result.ok || !validDraft((await result.json()).draft)) throw Error('Selection conflict')
  }
  async function schedule(input) {
    try {
      const response = await fetch('/__ultima/bench/schedule', {
        method:'POST', headers:{ 'Content-Type':'application/json', 'X-Qwentum':'dashboard' },
        body:JSON.stringify(input),
      })
      const result = await response.json()
      if (!response.ok) return result.error || 'unavailable'
      const slot = result.schedule
      if (input.action === 'cancel' ? !result.cancelled :
        slot?.digest !== input.digest || slot.start !== input.start || slot.deadline !== input.deadline)
        return 'unavailable'
      setRecord(prev => prev && ({ ...prev, schedules:[
        ...(prev.schedules ?? []).filter(s => s.digest !== input.digest), ...(slot ? [slot] : []),
      ] }))
      return null
    } catch { return 'unavailable' }
    finally { reload(i => i + 1) }
  }
  return { ...(record ?? preview), refresh:() => reload(i => i + 1), saveGroup, loading: !record && import.meta.env.DEV, save, schedule }
}
