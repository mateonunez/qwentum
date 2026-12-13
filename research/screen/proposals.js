// Candidate IDs are permanent. Reserve R numbers for the experiment archive.
import genome from './genome.json' with { type: 'json' }
import interference from './interference.json' with { type: 'json' }
import cosmos from './cosmos.json' with { type: 'json' }
import chemistry from './chemistry.json' with { type: 'json' }
import topology from './topology.json' with { type: 'json' }
import codes from './codes.json' with { type: 'json' }
import optics from './optics.json' with { type: 'json' }
import neuro from './neuro.json' with { type: 'json' }
import control from './control.json' with { type: 'json' }
import silicon from './silicon.json' with { type: 'json' }
import counts from './ceilings.json' with { type: 'json' }
import rivals from './challengers.json' with { type: 'json' }
import sky from './sky-result.json' with { type: 'json' }
import { policy } from './evaluate.js'
import {futureTopic, futureTrials} from './futureProposals.js'

export const fields = [
  ['DNA e sequenze', 'DNA and sequences', genome],
  ['Interferenza quantistica', 'Quantum interference', interference],
  ['Astrofisica', 'Astrophysics', cosmos],
  ['Chimica fisica', 'Physical chemistry', chemistry],
  ['Geometria e topologia', 'Geometry and topology', topology],
  ['Teoria dei codici', 'Coding theory', codes],
  ['Ottica', 'Optics', optics],
  ['Neuroscienze', 'Neuroscience', neuro],
  ['Teoria del controllo', 'Control theory', control],
  ['Pesi e hardware', 'Weights and hardware', silicon],
]

export const requirements = {
  prefix: ['Tracce esistenti', 'Existing traces'],
  weights: ['Pesi del modello', 'Model weights'],
  layers: ['Stati intermedi', 'Intermediate states'],
  runtime: ['Motore di inferenza', 'Inference engine'],
}

// Hand-audited candidate sets for this batch. Never apply a bound to a new design by default.
function candidateSet(n) {
  if (n === 5) return 'repeat'
  if (n === 10) return 'recent'
  if ((n >= 36 && n <= 40) || (n >= 66 && n <= 70) || [88, 90].includes(n)) return 'table'
  if (n === 28) return 'context'
  if ([87, 92, 93, 94, 95].includes(n)) return 'P' + String(n).padStart(3, '0')
  if ([85, 86].includes(n)) return 'region'
  if (n === 96) return 'encoding'
  if (n >= 1 && n <= 100) return 'copy'
  throw Error('Classify the proposal before screening')
}

export const verificationCost = 0.70782
export function ceiling(kind, beta = verificationCost) {
  if (!Number.isFinite(beta) || beta < 0 || beta > 1) throw Error('Expected cost from zero to one')
  const { tokens, traces, table } = counts
  if (kind === 'context') return (100 * (1 - beta) * sky.primary.total.oracle) / tokens
  if (kind === 'table') return (100 * (table - beta * (tokens - table - traces))) / tokens
  const pairs = rivals.bounds[kind]?.pairs ?? counts[kind]
  if (!Array.isArray(pairs)) return null
  return (100 * (1 - beta) * pairs.reduce((a, b) => a + b, 0)) / tokens
}

export function decision(kind, beta = verificationCost) {
  if (kind === 'future') return 'offline'
  if (kind === 'encoding') return 'blocked'
  const upper = ceiling(kind, beta)
  if (upper != null && upper < policy.minTime) return 'bounded'
  return kind === 'region' ? 'region' : 'open'
}

export const firstBatch = fields.flatMap(([, , ideas], field) =>
  ideas.map(([it, en, formula, howIt, howEn, testIt, testEn, needs, source], i) => ({
    id: 'P' + String(10 * field + i + 1).padStart(3, '0'),
    kind: candidateSet(10 * field + i + 1),
    field,
    title: [it, en],
    formula,
    how: [howIt, howEn],
    test: [testIt, testEn],
    needs,
    source,
  })),
)

export const topics = [...fields, futureTopic]
export const proposals = [...firstBatch,...futureTrials.map(p=>({...p,field:fields.length}))]
