import divergence from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import { futureTrials } from '../../research/screen/futureProposals.js'
import { stageRoster } from './stagePlan.js'

// Search describes registered rows only. A matching proposal never adds a new candidate.
export function proposalFor(id) {
  const revision = Object.hasOwn(future.candidates,id) ? future.proposal :
    divergence.variants.includes(id) ? divergence.proposal : null
  return revision && futureTrials.find(item => item.revision === revision)
}

export function matchesVersion(id, name, query, stage) {
  if (!query.trim()) return true
  const proposal = proposalFor(id)
  const fields = [id, name, proposal?.revision, ...(proposal?.title ?? [])]
  if (stage !== 'official') fields.push(future.controls[id])
  const text = fields.join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(term => text.includes(term))
}

// Compare the complete groups so the preview includes automatic controls exactly once.
export function rosterChanges(stage, initial, variants, version) {
  const previous = stageRoster(stage, initial, version)
  return {
    added: variants.filter(id => !previous.includes(id)),
    removed: previous.filter(id => !variants.includes(id)),
  }
}
