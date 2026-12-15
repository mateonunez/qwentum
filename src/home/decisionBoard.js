import { proposals, decision, ceiling, verificationCost } from '../../research/screen/proposals.js'
import { catalogueHref, citationHref, ref } from './intake.js'
import plan from '../../benchmark/bench-ud-future-v1.json' with { type: 'json' }

export const reviewStates = (t) => ({
  screen: t('Nel piano GPQA', 'In GPQA plan'),
  pending: t('Da valutare', 'Needs review'),
  develop: t('Sviluppo', 'Development'),
  isolate: t('Isolata', 'Isolated'),
  hold: t('In attesa', 'On hold'),
  reject: t('Scartata', 'Rejected'),
  bounded: t('Limite di costo', 'Cost bound'),
})

const clean = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

function fromCatalog(p, t) {
  const planned = p.id === plan.family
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
    title: t(...p.title),
    origin: 'catalog',
    goal: p.goal,
    state: planned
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
    finding: planned
      ? t(
          'H39 e H39.1 confrontano il ripristino con la modifica permanente e il blocco della seconda chiusura.',
          'H39 and H39.1 compare restoration against a permanent edit and masking a second close.',
        )
      : p.finding
        ? t(...p.finding)
        : (limit ?? reason[filter]),
    next: planned
      ? t(
          'Verifica entrambi i gruppi e separa formato e correttezza.',
          'Review both panels and separate format from correctness.',
        )
      : p.reopen
        ? t(...p.reopen)
        : filter === 'bounded'
          ? t(
              'Riapri se cambiano il costo di verifica o i candidati raggiungibili.',
              'Reopen if verification cost or reachable candidates change.',
            )
          : reason[filter],
    link: catalogueHref(p.id, t('it', 'en')),
    lab: p.kind === 'future',
    terms: [...p.title, ...(planned ? Object.keys(plan.candidates) : [])],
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

// A discovery status is a reading of its own record. No inference from other
// revisions, adjacent entries or the absence of an agent report.
export function decisionBoard(t, agents = [], local = []) {
  const catalog = proposals.map((p) => fromCatalog(p, t)).reverse()
  return [
    ...agents
      .map((p) => fromAgent(p, t))
      .sort((a, b) => Number(b.state === 'pending') - Number(a.state === 'pending')),
    ...local.filter((p) => p.kind === 'hypothesis').map((p) => fromLocal(p, t)),
    ...catalog.filter((x) => x.state === 'screen'),
    ...catalog.filter((x) => x.state !== 'screen'),
  ].map((item) => ({
    ...item,
    citation: citationHref(item.source),
    index: clean(
      [
        item.revision,
        ...item.terms,
        item.reference,
        ...(item.parents ?? []),
        item.mechanism,
        item.source,
      ].join(' '),
    ),
  }))
}

export function visibleIdeas(items, query, filter) {
  const parts = clean(query).split(/\s+/)
  const selected = items.filter(
    (p) =>
      (!filter || p.state === filter || p.origin === filter) && parts.every((word) => p.index.includes(word)),
  )
  const match = selected.find((p) => clean(p.id) === clean(query) || clean(p.revision) === clean(query))
  return match ? [match, ...selected.filter((p) => p !== match)] : selected
}
