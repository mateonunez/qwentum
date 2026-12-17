import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import { currentPanel } from './cohort.js'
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

// Keep unfinished work and outstanding windows visible even if a study is already saved.
export function overviewFlow(source, board) {
  const short = stageWindows(source,'short')
  const long = stageWindows(source,'long')
  const official = stageWindows(source,'official')
  const finished = (report, total, windows) => report?.state === 'complete' &&
    report.done === total && !report.current && !report.held && !windows.slot && !windows.others.length
  const history = board.valid && !board.scheduleError &&
    finished(board.short, board.totalShort, short) && finished(board.long, board.breakdown.trials, long)
  const { clock } = board
  const pilot = clock?.pilot
  const pendingPilot = pilot && pilot.state !== 'complete' && clock.state === 'prepared'
  let stage = currentPanel(board)
  if (stage === 'long' && board.long?.state === 'complete')
    stage = official.slot || clock?.state === 'complete' ? 'official' : pendingPilot ? 'pilot' : 'confirmation'
  if (['running','preparing','power'].includes(clock?.state)) stage = 'confirmation'
  if (['running','preparing','power'].includes(pilot?.state)) stage = 'pilot'
  return { short, long, official, stage, history, pendingPilot }
}
