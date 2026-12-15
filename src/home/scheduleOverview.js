import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { currentGroup, stagePaths } from './stagePlan.js'

// Keep the window with the exact round it was approved for. A newer draft may
// already be selected, or a different round may be live in the same stage.
export function stageWindows(source, stage) {
  const { plan, report } = currentGroup(source, stage)
  const digest = plan?.digest ?? (stage === 'official' ? target.digest : null)
  const visible = source.scheduleError ? [] : (source.schedules ?? [])
    .filter(slot => slot.stage === stage && !['cancelled','finished'].includes(slot.state))
    .sort((a,b) => a.start - b.start)
  const slot = visible.find(item => item.digest === digest)
  const hasResult = ['running','preparing','checking','power','complete'].includes(report?.state)
  return {
    slot:hasResult ? null : slot,
    others:visible.filter(item => item.digest !== digest),
    revision:plan?.revision ?? 1,
  }
}

export function windowLink(slot, t) {
  return '#home/' + stagePaths[slot.stage] + '/r' + slot.revision + '/plan' + t('/it','/en')
}
