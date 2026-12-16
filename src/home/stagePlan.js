import target from '../../benchmark/ud-official-128-v1.json' with { type: 'json' }
import route from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }
import prior from '../../benchmark/bench-ud-series-v2.json' with { type: 'json' }
import future from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import census from '../../benchmark/ud-day-zero-v1.json' with { type: 'json' }
import { choices, emptyDraft, longLane, roster, shortPlan } from './cohort.js'

export const stagePaths = { short: 'ud-round-short', long: 'ud-round-long', official: 'official' }
export const stageOf = page => Object.keys(stagePaths).find(stage => stagePaths[stage] === page)

// Register only executable identities here. A proposal, a display name or a browser draft
// cannot supply a model path, weight, tool, question, decoder or budget.
export const stageRows = { ...prior.closeRows, ...future.closeRows, ...shortPlan.closeRows }
export const requiresAdapter = id => id === 'P119' || Object.hasOwn(future.candidates,id)
export const members = variants => choices.filter(id => variants.includes(id))
export const requiredParent = (id, selected, version) =>
  (version === 12 && id === route.edited && selected.includes('P119')) || Object.entries(future.candidates)
  .some(([candidate,parent]) => selected.includes(candidate) && parent === id)

// Links only seed an editable list. Only exact, executable revisions are admitted.
export function admitted(item) {
  if (item.origin !== 'catalog' || item.state !== 'screen') return []
  if (item.id === future.family && item.revision === future.proposal) return members(Object.keys(future.candidates))
  return item.revision === route.proposal && item.id === route.variants[0] ? members(route.variants) : []
}

export function additions(text) {
  const ids = text?.split(',') ?? []
  return ids.length && ids.length === new Set(ids).size && members(ids).length === ids.length ? members(ids) : []
}

export function addLink(stage, ids, lang) {
  if (!Object.hasOwn(stagePaths,stage) || !additions(ids.join(',')).length) return null
  return '#home/' + stagePaths[stage] + '/add/' + members(ids).join(',') + '/' + lang
}

// Read the decision as saved, even when a later round has changed eligibility.
// The first two panels predate explicit picks. Their Long selection stores exceptions.
export function rosterBreakdown(plan) {
  const { variants, selection, lanes } = plan
  const eligible = plan.qualified ?? plan.winners ?? []
  const short = lanes[0].suite === 'gpqa-short'
  const picked = plan.picked ?? members(selection ? [...eligible, ...selection.include]
    .filter(id => variants.includes(id) && !selection.exclude.includes(id)) : variants)
  const qualified = picked.filter(id => eligible.includes(id))
  const manual = short ? [] : picked.filter(id => !eligible.includes(id))
  const controls = variants.filter(id => id !== 'Original' && !picked.includes(id))
  const trials = lanes.reduce((sum,lane) => sum + lane.ids.length * lane.caps.length, 0) * variants.length
  return { picked, qualified, manual, controls, trials, short }
}

export function rosterGroups({ picked, qualified, manual, controls, short }, t) {
  return [
    [t('Riferimento','Reference'), [t('Originale','Original')]],
    [t('Candidate','Candidates'), short ? picked : []],
    [t('Qualificate','Qualified'), qualified],
    [t('Manuali','Manual picks'), manual],
    [t('Controlli','Controls'), controls],
  ].filter(([,ids]) => ids.length)
}

export function newPicks(picked, existing) {
  return members(picked).filter(id => !existing.includes(id))
}

export function stageRoster(stage, picked, version) {
  if (!Object.hasOwn(stagePaths,stage) || !Array.isArray(picked) ||
    JSON.stringify(members(picked)) !== JSON.stringify(picked)) throw Error('Invalid roster')
  if (version === 12 && picked.includes('P119')) picked = members([...picked,route.edited])
  return stage === 'official' ? ['Original', ...picked] : roster([], { ...emptyDraft, include:picked })
}

export function asSelection(winners, picked) {
  return {
    ...emptyDraft,
    include: picked.filter(id => !winners.includes(id)),
    exclude: winners.filter(id => !picked.includes(id)),
  }
}

export function stageSource(stage) {
  return stage === 'official' ? target.digest : shortPlan.digest
}

// Preview and saved revisions use the same job projection. A preview has no digest or release.
export function stageDraft(stage, revision, picked, qualified, evidence, requiresShort) {
  const reset = requiresShort !== undefined
  const version = reset ? 12 : 11
  const variants = stageRoster(stage,picked,version)
  if (reset) {
    const linked = requiresShort && Object.keys(requiresShort).sort().join() === 'digest,revision' &&
      Number.isInteger(requiresShort.revision) && requiresShort.revision >= 2 && requiresShort.revision <= 9999 &&
      typeof requiresShort.digest === 'string' && /^[a-f0-9]{64}$/.test(requiresShort.digest)
    if (revision < 2 || !(stage === 'short' && requiresShort === null || stage === 'long' && linked))
      throw Error('Invalid Day Zero prerequisite')
  }
  if (!Number.isSafeInteger(revision) || revision < 1 || revision > 9999 ||
    typeof evidence !== 'string' || !/^[a-f0-9]{64}$/.test(evidence) ||
    !Array.isArray(qualified) || JSON.stringify(members(qualified)) !== JSON.stringify(qualified) ||
    qualified.some(id => !picked.includes(id)) || (stage === 'short' && qualified.length)) throw Error('Invalid stage revision')
  const official = stage === 'official'
  const lanes = official ? target.lanes : stage === 'short' ? shortPlan.lanes : [longLane]
  return {
    version, id:'ud-group-' + stage, stage, revision, source:stageSource(stage), evidence,
    mode:variants.length === 1 ? 'pilot' : 'comparison', variants, picked, qualified,
    capture:true, context:official ? target.modelContext : shortPlan.context,
    turnCap:official ? target.turnCap : lanes[0].caps[0], lanes,
    registry:shortPlan.registry, policy:shortPlan.policy, seed:shortPlan.seed,
    closeRows:Object.fromEntries(variants.filter(id => id !== 'P119').map(id => [id,stageRows[id]])),
    ...(official ? { requires:target.requires, inputLimit:target.inputLimit, planningOnly:true } :
      { execution:shortPlan.execution, split:shortPlan.split }),
    ...(reset && { cycle:'metal37-v1', requiresShort, execution:{...shortPlan.execution,gpuLayers:37} }),
    autoStart:false, autoTransfer:false,
  }
}

// The public copy is a reproducible plan preview, never a worker receipt or a schedule.
export function dayZeroPlans() {
  const {revision,picked,evidence} = census
  return ['short','long'].map(stage => ({
    ...stageDraft(stage,revision,picked,[],evidence,stage === 'short' ? null : {revision,digest:census.short}),
    digest:census[stage],
  }))
}

export function prerequisite(board, stage) {
  const short = revisionChoices(board,'short').findLast(g => g.plan.version === 12)?.plan
  if (stage === 'official' || short?.version !== 12) return undefined
  return stage === 'short' ? null : {revision:short.revision,digest:short.digest}
}

export function stageReady(board, plan) {
  if (plan.version !== 12) return prerequisite(board,'short') === undefined &&
    (plan.lanes[0].suite !== 'gpqa-long' || board.short?.state === 'complete')
  if (plan.stage === 'short') return true
  const parent = revisionChoices(board,'short').find(({plan:p}) => p.version === 12 &&
    p.digest === plan.requiresShort.digest && p.revision === plan.requiresShort.revision)
  return parent?.report?.state === 'complete' && parent.report.digest === parent.plan.digest &&
    parent.report.done === rosterBreakdown(parent.plan).trials && !parent.report.current && !parent.report.held
}

export function eligible(stage, board) {
  return stage === 'short' ? [] : stage === 'long' ? board.winners : board.review
}

export function revisionChoices(board, stage) {
  return (board.groups ?? []).filter(item => item.plan.stage === stage)
}

// One latest complete paired result per ID. Earlier receipts stay reachable under their own rounds.
export function currentEvidence(board) {
  const dayZero = prerequisite(board,'short') === null
  if (!dayZero && !board.repeats?.length) return board
  const latest = (board.repeats ?? []).filter(r => !dayZero || r.version === 12)
    .sort((a,b) => a.revision - b.revision)
  const byId = board.byId.map(item => {
    const row = dayZero ? { id:item.id, group:'current', result:null, history:null, measured:null } : { ...item }
    for (const {stage,revision,results} of latest) {
      const result = results[item.id]
      if (!result?.complete) continue
      if (stage === 'short') Object.assign(row,{ result, shortRevision:revision })
      if (stage === 'long') Object.assign(row,{ measured:result, longRevision:revision })
    }
    const paired = !dayZero || revisionChoices(board,'long').some(({plan}) =>
      plan.revision === row.longRevision && plan.requiresShort?.revision === row.shortRevision)
    row.review = !!(paired && row.result?.transfer && !row.result.awaitingGroup && row.measured?.transfer &&
      (row.longRevision || board.long?.state === 'complete' && board.frozen?.variants.includes(row.id)))
    return row
  })
  return { ...board, byId,
    ...(dayZero && {dayZero, reference:{},baseline:latest.filter(r => r.stage === 'short').at(-1)?.reference ?? null,
      nomination:null}),
    winners:byId.filter(r => r.result?.qualified).map(r => r.id),
    review:byId.filter(r => r.review).map(r => r.id),
  }
}

// Preserve a live route when another round is drafted in parallel.
export function currentGroup(board, stage) {
  const groups = revisionChoices(board,stage)
  const first = stage === 'short' ? {plan:shortPlan,report:board.short}
    : stage === 'long' ? {plan:board.frozen ?? board.readyLong,report:board.long} : {}
  const versions = [first,...groups]
  return versions.find(item => ['running','preparing','checking','power'].includes(item.report?.state)) ?? versions.at(-1)
}

export function overviewBoard(source) {
  const board = currentEvidence(source)
  const short = currentGroup(board,'short')
  const long = currentGroup(board,'long')
  const official = currentGroup(board,'official')
  return {
    ...board, short:short.report, long:long.report,
    frozen:long.plan?.version >= 11 ? long.plan : board.frozen,
    variants:long.plan?.variants ?? board.variants,
    breakdown:rosterBreakdown(long.plan ?? {
      variants:board.variants, winners:board.winners, selection:board.draft, lanes:[longLane],
    }),
    totalShort:short.plan.lanes[0].ids.length * short.plan.variants.length,
    officialPlan:official.plan,
  }
}
