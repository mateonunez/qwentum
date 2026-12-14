import { useEffect, useState } from 'react'
import { localRead } from '../unifiedView.js'
import plan from '../../benchmark/transfer-nights-v1.json' with { type: 'json' }
import { pilotCaps, pilotTasks } from '../transfer.js'

export function checkedPilot(report, now = Date.now()) {
  if (!report || report.pilot !== plan.pilot || !Array.isArray(report.rows) || !Array.isArray(report.holds))
    return null
  const seen = new Set()
  const valid = (row) => {
    if (!row || !Object.hasOwn(pilotTasks, row.suite)) return false
    const key = [row.suite, row.id, row.cap].join('/')
    if (
      !pilotCaps.includes(row.cap) ||
      !pilotTasks[row.suite]?.some((task) => task.id === row.id) ||
      seen.has(key)
    )
      return false
    seen.add(key)
    return true
  }
  for (const row of report.rows) {
    if (
      !valid(row) ||
      row.variant !== 'Original' ||
      !Number.isFinite(row.reward) ||
      row.reward < 0 ||
      row.reward > 1
    )
      return null
  }
  if (!report.holds.every(valid) || (report.current && !valid(report.current))) return null
  const stale =
    ['running', 'power', 'checking', 'preparing'].includes(report.state) &&
    (!Number.isFinite(report.updated) || now - report.updated > 45000 || now < report.updated - 5000)
  if (stale) return { ...report, state: 'stale', current: null }
  return report.state === 'running' ? report : { ...report, current: null }
}

// The retired pilot is opened only through Archive. Discard its interrupted
// pointer in memory and leave the private snapshot untouched.
export function useArchivedPilot(enabled) {
  const [feed, set] = useState(null)
  useEffect(() => {
    if (!enabled || !import.meta.env.DEV) return
    const controller = new AbortController()
    localRead('original-night', controller.signal)
      .then((report) => {
        const checked = checkedPilot(report)
        if (!controller.signal.aborted && checked) set({ ...checked, state: 'stale', current: null })
      })
      .catch(() => {
        if (!controller.signal.aborted) set(null)
      })
    return () => controller.abort()
  }, [enabled])
  return feed
}

// Only price a matched screen after the complete suite has an admissible cap.
export function screenProjection(feed, suite) {
  const cap = feed?.budgets?.[suite]?.budget
  const screen = plan.schedule.find((b) => b.suite === suite && b.stage === 'screen')
  if (feed?.state === 'stale' || !screen || !pilotCaps.includes(cap)) return null
  const rows = feed.rows.filter((r) => r.suite === suite)
  if (rows.length !== pilotTasks[suite].length * pilotCaps.length) return null
  const reference = rows.filter((r) => r.cap === cap)
  if (reference.some((r) => !Number.isFinite(r.wall) || r.wall <= 0)) return null
  const attempts = screen.tasks.length * plan.rotation.length
  const seconds = (reference.reduce((sum, r) => sum + r.wall, 0) * attempts) / reference.length
  return { attempts, seconds, tokens: attempts * cap }
}
