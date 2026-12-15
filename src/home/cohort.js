import round from '../../benchmark/bench-ud-round-v1.json' with { type: 'json' }
import prior from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import transfer from '../../benchmark/bench-ud-transfer-v1.json' with { type: 'json' }

export const shortPlan = round
export const longLane = prior.lanes.find(lane => lane.suite === 'gpqa-long')
export const panelSizes = {
  short: round.lanes[0].ids.length * round.variants.length,
  long: longLane.ids.length,
}

// Enter whichever panel needs attention. Direct panel links never move during polling.
export function currentPanel(board) {
  if (['running','checking','preparing','power'].includes(board.long?.state)) return 'long'
  if (board.totalShort && board.short?.state !== 'complete') return 'short'
  return board.frozen || board.long || (board.valid && board.short?.state === 'complete') ? 'long' : 'short'
}

export function selectionSummary(variants, winners, draft) {
  const picks = variants.filter(id => id !== 'Original')
  const manual = picks.filter(id => draft.include.includes(id) && !winners.includes(id))
  const qualified = picks.filter(id => winners.includes(id))
  const controls = picks.filter(id => !manual.includes(id) && !qualified.includes(id))
  return { manual, qualified, controls, trials: variants.length * panelSizes.long }
}

export const choices = round.longOrder.filter(id => id !== 'Original' && !id.endsWith('-M'))
export const emptyDraft = { round: round.digest, include: [], exclude: [] }

function ordered(ids) {
  return Array.isArray(ids) && choices.filter(id => ids.includes(id)).join('|') === ids.join('|') &&
    ids.every(id => choices.includes(id))
}

export function validDraft(value) {
  return value?.round === round.digest && Object.keys(value).length === 3 &&
    ordered(value.include) && ordered(value.exclude) && !value.include.some(id => value.exclude.includes(id))
}

// Operator nominations are scoped to this pair of completed runs. They can never authorize inference.
export function validNomination(packet, evidence, eligible) {
  return typeof evidence === 'string' && /^[a-f0-9]{64}$/.test(evidence) &&
    packet?.evidence === evidence && Object.keys(packet).length === 2 &&
    ordered(packet.candidates) && packet.candidates.every(id => eligible.includes(id))
}

export function roster(winners, draft) {
  if (!validDraft(draft) || !ordered(winners)) throw Error('Invalid GPQA roster')
  const ids = new Set([...winners, ...draft.include].filter(id => !draft.exclude.includes(id)))
  for (const [arm, control] of Object.entries(future.controls)) if (ids.has(arm)) {
    ids.add(future.candidates[arm])
    ids.add(control)
  }
  return round.longOrder.filter(id => id === 'Original' || ids.has(id))
}

export function longDraft(winners, selection, shortGrades) {
  const variants = roster(winners, selection)
  if (variants.length < 2 || !/^[a-f0-9]{64}$/.test(shortGrades)) throw Error('Incomplete GPQA selection')
  return {
    version: 10, id: 'ud-screen-long-01', revision: 1, mode: 'comparison', variants, capture: true,
    context: 6144, turnCap: 4096, lanes: prior.lanes.slice(1), registry: round.registry, source: round.digest,
    seed: round.seed, policy: round.policy, split: round.split, winners, selection, shortGrades,
    execution: round.execution, autoStart: false, autoTransfer: false,
  }
}

export function comparePanel(rows, id, lane = prior.lanes[0]) {
  const source = rows?.filter(r => r.suite === lane.suite && (r.variant === id || r.variant === 'Original'))
  if (!source?.length) return null
  const byKey = new Map(source.map(r => [r.variant + ':' + r.id, r]))
  if (byKey.size !== source.length || source.some(r => !lane.ids.includes(r.id) || r.cap !== lane.caps[0] ||
    !['correct','wrong','invalid','unfinished'].includes(r.gpqaStatus))) return null
  const pairs = lane.ids.map(q => [byKey.get('Original:' + q), byKey.get(id + ':' + q)]).filter(([a,b]) => a && b)
  if (!pairs.length) return null
  const count = test => pairs.filter(([a,b]) => test(a.gpqaStatus, b.gpqaStatus)).length
  const changes = pairs.flatMap(([a,b]) => a.gpqaStatus === b.gpqaStatus ? []
    : [{ id:a.id, before:a.gpqaStatus, after:b.gpqaStatus }])
  const ok = count((_,b) => b === 'correct')
  const baseline = count(a => a === 'correct')
  const lost = count((a,b) => a === 'correct' && b !== 'correct')
  const fixed = count((a,b) => a === 'wrong' && b === 'correct')
  const recovered = ok - baseline + lost - fixed
  const wrong = count((a,b) => b === 'wrong' && a !== b)
  const invalid = count((a,b) => b === 'invalid' && a !== b)
  const unfinished = count((a,b) => b === 'unfinished' && a !== b)
  const total = (column, field) => pairs.every(pair => Number.isFinite(pair[column][field]) && pair[column][field] >= 0)
    ? pairs.reduce((n, pair) => n + pair[column][field], 0) : null
  const savings = field => {
    const reference = total(0,field), amount = total(1,field)
    return reference > 0 && amount != null ? 1 - amount / reference : null
  }
  const complete = pairs.length === lane.ids.length
  const scanned = pairs.every(pair => pair.every(r => Object.hasOwn(r, 'repeatScan') &&
    r.repeatScan === null && r.repeatTokens < round.execution.repeatHold))
  const safe = complete && scanned && !lost && !wrong && !invalid
  const costs = [savings('reasoning'),savings('generated'),savings('active')]
  const gates = transfer.gates
  return { ok, baseline, lost, fixed, recovered, wrong, invalid, unfinished, scanned, complete, changes,
    pairs: pairs.length, total: lane.ids.length, tokens: total(1,'generated'), active: total(1,'active'), wall: total(1,'wall'),
    costs, qualified: safe && ok - baseline >= round.advance.minimumGain,
    transfer: safe && costs[0] >= gates.reasoningSavings && costs[1] >= gates.tokenSavings && costs[2] >= gates.activeSavings }
}

export function shortDecision(result) {
  if (!result?.complete || result.awaitingGroup) return 'pending'
  if (result.qualified) return 'passed'
  if (result.lost || result.wrong || result.invalid) return 'failed'
  return 'held'
}

// Only count real elapsed time from the previous Long. A new arm does not inherit its parent's runtime.
export function priorWork(board, selected) {
  const unknown = []
  let seconds = 0
  for (const id of selected) {
    const prior = id === 'Original' ? board.reference.priorLong : board.byId.find(r => r.id === id)?.history
    if (!prior?.complete || !Number.isFinite(prior.wall) || prior.wall <= 0) unknown.push(id)
    else seconds += prior.wall
  }
  return { unknown, seconds: selected.length > unknown.length ? seconds : null }
}

// Compare each arm with the Original from its own release. An archived Long never fills a new Long cell.
export function selectionBoard({ selection, futureRows, linked, short, long, draft = emptyDraft, frozen }) {
  const reference = {
    current: comparePanel(short?.rows, 'Original'),
    selection: comparePanel(selection, 'Original'),
    future: comparePanel(futureRows, 'Original'),
    priorLong: comparePanel(selection, 'Original', prior.lanes[1]),
    long: comparePanel(long?.rows, 'Original', prior.lanes[1]),
  }
  const byId = choices.map(id => {
    const current = round.variants.includes(id)
    const group = current ? 'current' : prior.variants.includes(id) ? 'selection' : 'future'
    const rows = current ? short?.rows : group === 'selection' ? selection : id === 'P119'
      ? linked && futureRows && [...futureRows, ...linked] : futureRows
    const result = comparePanel(rows, id)
    if (result && current && short?.state !== 'complete') {
      result.qualified = false
      result.awaitingGroup = true
    }
    const measured = comparePanel(long?.rows, id, prior.lanes[1])
    const history = comparePanel(selection, id, prior.lanes[1])
    return { id, group, result, history, measured,
      review: !!(result?.transfer && measured?.transfer && long?.state === 'complete' &&
        short?.state === 'complete' && frozen?.variants.includes(id)) }
  })
  const winners = byId.filter(r => r.result?.qualified).map(r => r.id)
  const variants = frozen?.variants ?? roster(winners, draft)
  return { byId, winners, variants, draft, frozen, short, long, reference, baseline: reference.current,
    review: byId.filter(r => r.review).map(r => r.id) }
}
