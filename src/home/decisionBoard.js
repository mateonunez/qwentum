import { proposals, decision, ceiling, verificationCost } from '../../research/screen/proposals.js'
import { catalogueHref, citationHref, ref } from './intake.js'
import { identity } from './gpqaRun.js'
import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }
import transport from '../../research/screen/transport-result.json' with { type: 'json' }
import atlas from '../../research/screen/sky-result.json' with { type: 'json' }
import divergence from '../../benchmark/bench-ud-divergence-v1.json' with { type: 'json' }

export const reviewStates = (t) => ({
  screen: t('Contratto GPQA', 'GPQA contract'),
  pending: t('Da valutare', 'Needs review'),
  develop: t('Sviluppo', 'Development'),
  isolate: t('Isolata', 'Isolated'),
  hold: t('In attesa', 'On hold'),
  reject: t('Scartata', 'Rejected'),
  bounded: t('Limite di costo', 'Cost bound'),
})

const clean = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// The Compact follow-up supersedes the initial cost triage only for these revisions.
// Keep replay coverage separate from a graded GPQA answer and from native speed.
function compactDecision(id, t) {
  if (id === 'P086') {
    const { robust, midpoint, decisions } = transport.total
    return {
      state: 'reject',
      finding: t('Replay Compact · Il minimax ha incluso il token successivo in ', 'Compact replay · Minimax included the next token in ') +
        robust + '/' + decisions + t(' casi, contro ', ' cases, against ') + midpoint + '/' + decisions +
        t(' per il controllo al punto medio.', ' for the midpoint control.'),
      next: t('Riapri con una regola diversa che superi il controllo a parità di proposte.',
        'Reopen with a revised rule that beats the control at equal offer count.'),
    }
  }
  if (id === 'P028') {
    const { covered, eligible } = atlas.primary.total
    return {
      state: 'reject',
      finding: t('Replay Compact · La cella scelta includeva il token successivo in ', 'Compact replay · The selected cell contained the next token in ') +
        covered + '/' + eligible + t(' posizioni idonee.', ' eligible positions.'),
      next: t('Rivaluta se cambia la copertura della tabella o il costo di verifica.',
        'Reconsider if table coverage or verification cost changes.'),
    }
  }
  if (id === 'P085') return {
    next: t('Confronta prima la copertura sul prefisso con il controllo al centro, a parità di proposte. Serve un replay prima di una prova nativa.',
      'Compare prefix coverage against the center control with the same offer count. Replay is needed before a native trial.'),
  }
}

function fromCatalog(p, t) {
  const planned = p.id === plan.family && p.revision === plan.proposal
  const routed = p.revision === divergence.proposal && p.id === divergence.variants[0]
  const filter = decision(p.kind)
  const bound = ceiling(p.kind)
  const limit =
    bound == null
      ? null
      : t(
          'Stima teorica sullo sviluppo con costo di verifica ' +
            verificationCost +
            ' passi. Limite di risparmio ' +
            bound.toFixed(2) +
            '%.',
          'Development bound assuming a verification cost of ' +
            verificationCost +
            ' steps. At most ' +
            bound.toFixed(2) +
            '% savings.',
        )
  const reason = {
    blocked: t('Manca una codifica compatibile.', 'A compatible encoding is missing.'),
    region: t('Il costo dipende dalla regione selezionata.', 'Cost depends on the selected region.'),
    open: t(
      'Verifica la fattibilità e il confronto con un controllo semplice.',
      'Check feasibility and compare with a simple control.',
    ),
  }
  return {
    id: p.id,
    revision: p.revision ?? p.id,
    diagnostic: p.revision === 'P106.v1' ? 'P106.v2' : undefined,
    title: t(...p.title),
    origin: 'catalog',
    goal: p.goal,
    state: planned || routed
      ? 'screen'
      : p.verdict === 'drop'
        ? 'reject'
        : p.verdict === 'hold' || filter === 'blocked'
          ? 'hold'
          : filter === 'bounded'
            ? 'bounded'
            : 'pending',
    mechanism: t(...p.how),
    control: p.control && t(...p.control),
    prediction: p.prediction && t(...p.prediction),
    falsifier: t(...p.test),
    source: p.source,
    formula: p.formula,
    reference: p.reference,
    parents: p.parents,
    finding: routed
      ? t('Breve verifica la scelta fra Originale e H16.3 alla prima divergenza e la sequenza fino alla fine.',
          'Short checks the choice between Original and H16.3 at first divergence and the full sequence through termination.')
      : planned
      ? t(
          'H39 e H39.1 confrontano il ripristino con la modifica permanente e il blocco della seconda chiusura.',
          'H39 and H39.1 compare restoration against a permanent edit and masking a second close.',
        )
      : p.finding
        ? t(...p.finding)
        : (limit ?? reason[filter]),
    next: routed
      ? t('Controlla Esteso, poi confronta H16.2 e una regola a parità di tempo su domande nuove.',
          'Check Long, then compare against H16.2 and a timing-matched rule on fresh questions.')
      : planned
      ? t(
          'Rivedi le risposte cambiate su Breve e distingui il formato dalla correttezza.',
          'Review changed Short answers and separate format from correctness.',
        )
      : p.reopen
        ? t(...p.reopen)
        : filter === 'bounded'
          ? t(
              'Riapri se cambiano il costo di verifica o i candidati raggiungibili.',
              'Reopen if verification cost or reachable candidates change.',
            )
          : reason[filter],
    ...compactDecision(p.revision ?? p.id, t),
    link: catalogueHref(p.id, t('it', 'en')),
    lab: p.kind === 'future',
    terms: [...p.title, ...(planned ? Object.keys(plan.candidates) : routed ? divergence.comparators : [])],
  }
}

function fromAgent(note, t) {
  const read = (value) => value && t(value.it, value.en)
  return {
    id: note.id,
    revision: note.id,
    origin: 'agent',
    title: read(note.title),
    goal: note.goal,
    parents: [note.parent],
    reference: note.reference,
    source: note.source,
    digest: note.digest,
    reviewDigest: note.review?.digest,
    state: note.review?.decision ?? 'pending',
    mechanism: read(note.mechanism),
    control: read(note.control),
    prediction: read(note.prediction),
    cost: read(note.cost),
    falsifier: read(note.falsifier),
    finding: read(note.review?.reason),
    next: read(note.review?.next),
    terms: [note.title.it, note.title.en],
  }
}

function fromLocal(p, t) {
  const id = ref(p)
  return {
    id,
    revision: id,
    origin: 'local',
    title: t(p.title.it, p.title.en),
    goal: p.goal,
    state: 'pending',
    source: p.source,
    reference: p.reference,
    parents: p.parents,
    mechanism: p.mechanism,
    control: p.control,
    prediction: p.criterion,
    falsifier: p.falsifier,
    terms: [p.title.it, p.title.en],
  }
}

// Personal proposals stay in their browser. Bind a note only to the exact source we read.
export async function matchAssessments(notes, local = []) {
  const sources = new Map(proposals.map(p => [p.revision ?? p.id, p]))
  for (const p of local) if (p.kind === 'hypothesis') sources.set(ref(p), p)
  const matches = new Map()
  for (const note of notes) {
    const source = sources.get(note.id)
    if (source && await identity(source) === note.sourceDigest) matches.set(source, note)
  }
  return matches
}

// A discovery status is a reading of its own record. No inference from other
// revisions, adjacent entries or the absence of an agent report.
export function decisionBoard(t, agents = [], local = [], matches = new Map()) {
  function assessed(item, source) {
    const review = matches.get(source)
    if (!review || item.state !== 'pending') return item
    return {
      ...item,
      state: review.decision,
      digest: review.sourceDigest,
      reviewDigest: review.digest,
      finding: t(review.reason.it, review.reason.en),
      next: t(review.next.it, review.next.en),
    }
  }
  const catalog = proposals.map(p => assessed(fromCatalog(p, t), p)).reverse()
  return [
    ...agents
      .map((p) => fromAgent(p, t))
      .sort((a, b) => Number(b.state === 'pending') - Number(a.state === 'pending')),
    ...local.filter(p => p.kind === 'hypothesis').map(p => assessed(fromLocal(p, t), p)),
    ...catalog.filter((x) => x.state === 'screen'),
    ...catalog.filter((x) => x.state !== 'screen'),
  ].map((item) => ({
    ...item,
    citation: citationHref(item.source),
    index: clean(
      [
        item.revision, item.diagnostic,
        ...item.terms,
        item.reference,
        ...(item.parents ?? []),
        item.mechanism, item.control, item.finding, item.next,
        item.source,
      ].join(' '),
    ),
  }))
}

export function visibleIdeas(items, query, filter) {
  const parts = clean(query).split(/\s+/)
  const selected = items.filter(
    (p) =>
      (!filter || (filter === 'future' && p.lab) || (filter === 'evidence' && p.evidence) || p.state === filter || p.origin === filter) && parts.every((word) => p.index.includes(word)),
  )
  const match = selected.find((p) => clean(p.id) === clean(query) || clean(p.revision) === clean(query))
  return match ? [match, ...selected.filter((p) => p !== match)] : selected
}
