// An exploratory handoff, separate from the independent v2 confirmation contract.
// No prompts, keys, code or execution capabilities enter the dashboard.
import { evaluate } from '../../research/screen/evaluate.js'
import { validationDraft, panels, lanes, questionCode } from './gpqa.js'

// Count model forward calls used to design the method separately from answer generation.
export const signals = ['weights', 'outputs', 'activations', 'routing']
export const interventions = ['static', 'decoder', 'hybrid']
const schema = 'qwentum.gpqa.discovery.v1'
function requireValue(ok, field) {
  if (!ok) throw Error(field)
}
const sha = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v)
export function discoveryDraft(rows, goal, reference = 'Original') {
  const { claims } = validationDraft(rows, goal, reference)
  const arms = () => ({
    status: null,
    emitted: null,
    reasoning: null,
    ms: null,
    ...(goal === 'exact' ? { sequence: null, ended: null } : {}),
  })
  return {
    schema,
    goal,
    panels: Object.fromEntries(
      lanes.map((lane) => [
        lane,
        { cap: panels[lane].budget, questions: [...panels[lane].ids], protocol: '' },
      ]),
    ),
    candidates: claims.map(
      ({
        catalogId,
        plan,
        source,
        revision,
        parents,
        title,
        labAssumption,
        mechanism,
        prediction,
        controlDescription,
        falsifier,
        citation,
      }) => ({
        catalogId,
        source,
        revision,
        parents,
        title,
        labAssumption,
        mechanism,
        prediction,
        controlDescription,
        falsifier,
        citation,
        access: {
          signals: [],
          intervention: plan.family === 'weights' ? 'static' : '',
          maxForwards: null,
          usedForwards: null,
        },
        environment: '',
        plan: { ...plan, split: 'development' },
        ...Object.fromEntries(
          lanes.map((lane) => [
            lane,
            {
              receipt: '',
              rows: panels[lane].ids.map((id) => ({
                id,
                reference: arms(),
                control: arms(),
                candidate: arms(),
              })),
            },
          ]),
        ),
      }),
    ),
  }
}

// A digest points to an operator-supplied artifact. It is not a trusted signature.
// Carry only recognized plan fields into a new draft. Leave review evidence blank.
export async function inspectFile(bytes, rows, goal, reference) {
  const input = JSON.parse(new TextDecoder().decode(bytes))
  const results = scoreDiscovery(input, rows, goal, reference)
  const draft = validationDraft(rows, goal, reference)
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  draft.claims.forEach((claim, i) => {
    const c = input.candidates[i]
    if (!results[i].long) return
    for (const k of ['prediction', 'controlDescription', 'falsifier', 'environment']) claim[k] = c[k]
    for (const k of ['implementation', 'fit', 'family', 'ablation', 'setupMs', 'control', 'supported'])
      claim.plan[k] = c.plan[k]
    const { intervention, signals, maxForwards, usedForwards } = c.access
    claim.design = { intervention, signals, maxForwards, usedForwards }
    claim.discovery = digest
  })
  return { results, draft }
}

export function scoreDiscovery(file, rows, goal, reference = 'Original') {
  const template = discoveryDraft(rows, goal, reference)
  requireValue(
    file?.schema === schema &&
      file.goal === goal &&
      Array.isArray(file.candidates) &&
      file.candidates.length === rows.length,
    'selection',
  )
  const receipts = new Set(),
    implementations = new Set()
  const sameList = (v, w) => Array.isArray(v) && v.length === w.length && w.every((q, i) => v[i] === q)
  return template.candidates.map((expected, i) => {
    const c = file.candidates[i]
    for (const key of ['catalogId', 'source', 'revision', 'mechanism', 'citation'])
      requireValue(c[key] === expected[key], 'revision')
    requireValue(sameList(c.parents, expected.parents), 'revision')
    requireValue(c.title?.en === expected.title.en && c.title?.it === expected.title.it, 'revision')
    requireValue(
      (!expected.labAssumption && !c.labAssumption) ||
        (expected.labAssumption &&
          Object.keys(expected.labAssumption).every(
            (k) => c.labAssumption?.[k] === expected.labAssumption[k],
          )),
      'assumption',
    )
    for (const key of ['prediction', 'controlDescription', 'falsifier']) {
      requireValue(
        typeof c[key] === 'string' && c[key].trim() && (!expected[key] || c[key] === expected[key]),
        'prediction',
      )
    }
    if (expected.plan.family === 'weights') requireValue(c.plan.family === 'weights', 'family')
    for (const key of ['version', 'cost', 'split', 'id', 'goal', 'reference'])
      requireValue(c.plan[key] === expected.plan[key], 'plan')
    requireValue(
      sha(c.environment) && sha(c.plan.implementation) && !implementations.has(c.plan.implementation),
      'identity',
    )
    implementations.add(c.plan.implementation)
    requireValue(c.plan.supported === true, 'runtime')
    const seen = new Set(lanes.flatMap((l) => panels[l].ids))
    requireValue(
      Array.isArray(c.plan.fit) &&
        c.plan.fit.every((id) => typeof id === 'string' && !seen.has(questionCode(id))),
      'exposure',
    )
    const access = c.access
    requireValue(
      interventions.includes(access?.intervention) &&
        Array.isArray(access.signals) &&
        access.signals.length &&
        access.signals.every((s) => signals.includes(s)) &&
        new Set(access.signals).size === access.signals.length,
      'access',
    )
    if (expected.plan.family === 'weights')
      requireValue(access.intervention === 'static' && access.signals.includes('weights'), 'access')
    requireValue(
      [access.maxForwards, access.usedForwards].every((n) => Number.isSafeInteger(n) && n >= 0) &&
        access.usedForwards <= access.maxForwards,
      'forwards',
    )
    const result = {
      id: expected.catalogId,
      access,
      setupMs: c.plan.setupMs,
      reference: c.plan.reference,
      control: c.plan.control,
    }
    for (const lane of lanes) {
      const { questions, cap, protocol } = file.panels[lane],
        run = c[lane]
      requireValue(cap === panels[lane].budget && sameList(questions, panels[lane].ids), 'panel')
      if (!run?.receipt) {
        requireValue(
          !run ||
            !run.rows?.some((row) =>
              ['reference', 'control', 'candidate'].some(
                (key) => row[key] && Object.values(row[key]).some((v) => v != null),
              ),
            ),
          'receipt',
        )
        result[lane] = null
        continue
      }
      requireValue(sha(run.receipt) && !receipts.has(run.receipt), 'receipt')
      receipts.add(run.receipt)
      requireValue(
        Array.isArray(run.rows) &&
          sameList(
            run.rows.map((r) => r.id),
            questions,
          ),
        'panel',
      )
      for (const row of run.rows) {
        for (const key of ['reference', 'control', 'candidate']) {
          const arm = row[key]
          requireValue(arm && arm.emitted <= cap, 'budget')
          if (goal === 'exact') requireValue(arm.ended === true, 'stop')
        }
      }
      const v = evaluate({ ...c.plan, protocol, questions }, run.rows)
      result[lane] = {
        main: v.main,
        versus: v.versus,
        payback: v.payback,
        reason: v.reason,
        verdict: v.verdict,
        receipt: run.receipt,
      }
    }
    requireValue(result.short, 'short')
    return result
  })
}
