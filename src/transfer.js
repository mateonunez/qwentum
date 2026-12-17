import manifest from '../benchmark/transfer-v1.json' with { type: 'json' }
import pilot from '../benchmark/transfer-pilot-v1.json' with { type: 'json' }

export const transferGroups = { math: ['terminal'], python: ['deepswe', 'nl2repo'] }
export const transferNames = { 'gpqa-short': 'GPQA · Short', 'gpqa-long': 'GPQA · Long', baseline: 'Qwentum 12 · EN', terminal: 'Terminal-Bench 4.1', deepswe: 'DeepSWE 1.1', nl2repo: 'NL2Repo' }
export const choiceSuite = suite => suite.startsWith('gpqa-') || suite === 'redux-short' || suite === 'redux-long'
export function suiteLabel(suite, t) {
  if (suite === 'redux-short') return 'Redux · 1K'
  if (suite === 'redux-long') return 'Redux · 4K'
  if (suite === 'gpqa-short') return t('GPQA · Breve', 'GPQA · Short')
  if (suite === 'gpqa-long') return t('GPQA · Esteso', 'GPQA · Long')
  return transferNames[suite]
}
export function transferCount(lane) {
  return transferGroups[lane].reduce((count, group) => count + manifest.panels[group].tasks.length, 0)
}
export function transferLabel(lane) {
  return transferGroups[lane].map((key) => transferNames[key]).join(' · ')
}

export const pilotCaps = pilot.settings.caps
export const pilotTasks = Object.fromEntries(
  Object.entries(pilot.suites).map(([group, spec]) => {
    const bank = manifest.panels[group]
    const tasks = spec.ids.map((id) => bank.tasks.find((task) => task.id === id))
    if (spec.sourceDigest !== bank.digest || tasks.includes(undefined))
      throw new Error('Pilot and task bank disagree')
    return [group, tasks]
  }),
)
export const pilotSize = Object.values(pilotTasks).flat().length
export const pilotCount = (lane) =>
  transferGroups[lane].reduce((count, group) => count + pilotTasks[group].length, 0)
