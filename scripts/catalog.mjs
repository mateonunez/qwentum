import { existsSync } from 'node:fs'
import { catalog } from '../research/catalog.js'
import { futurePath } from '../research/screen/futureProposals.js'
import { reviews } from '../research/reviews.js'
import {
  topics as fields,
  proposals,
  requirements,
  decision,
  ceiling,
  verificationCost,
} from '../research/screen/proposals.js'
import { policy } from '../research/screen/evaluate.js'
import { families } from '../src/unifiedGroups.js'
import { shortFamilies, researchFamilies } from '../src/shortFamilies.js'
import { decoderMethods } from '../src/h33Lane.js'
import { finalFamilies, pendingFamilies } from '../src/finalGpqa.js'
import { temporalPlans } from '../src/temporalGpqa.js'
import { read, hash } from './evidence.mjs'

const both = (it, en) => ({ en, it })
const familyNotes = {
  Original: both(
    'Misura la risposta senza modifiche. Un recupero al limite di token è diverso dalla correzione di una risposta errata.',
    'Measure the unchanged model. Track recoveries from the token limit separately from corrections to wrong answers.',
  ),
  Min: both(
    'Quanto basta spostare la riga di chiusura per rispettare i vincoli? Confronta con la componente spettrale di H5.',
    'How far must the closing row move to satisfy the constraints? Compare against the spectral direction in H5.',
  ),
  '347°': both(
    'Ruota la proiezione nello strato 39. Il confronto con Original isola la modifica della matrice.',
    'Rotate a projection in layer 39. Compare with Original to isolate the matrix edit.',
  ),
  Selective: both(
    'Costruisci la nuova riga di chiusura nel piano di apertura e chiusura. H5-3D aggiunge una terza direzione.',
    'Build the new closing row in the opening and closing plane. H5-3D adds a third direction.',
  ),
  Timer: both(
    'Seleziona in base al tempo trascorso. H10 usa anche la periodicità. Verifica quante volte le due decisioni differiscono.',
    'Use elapsed tokens to choose the edit. H10 uses periodicity. Compare how often their decisions differ.',
  ),
  H1: both(
    'Allontana il vettore di chiusura da quello di apertura. H2 isola il ruolo della norma.',
    'Move the closing vector away from the opening vector. H2 controls for the change in length.',
  ),
  H2: both(
    'Conserva la direzione di chiusura aumentando la norma. Confronta con H1 per isolare la direzione.',
    'Rescale the closing row along its original direction. Compare with H1 to isolate the role of direction.',
  ),
  H3: both(
    'La media dei pesi può avere un comportamento diverso da entrambe le versioni. Controlla le perdite rispetto a ciascuna.',
    'Averaged weights can change which token wins. Inspect losses against each parent separately.',
  ),
  H4: both(
    'Quattro basi adattate a 36 punti per ciascuna di sei traiettorie. Confronta gli zeri di Riemann con basi equidistanti, casuali e native.',
    'Four bases fitted to 36 checkpoints on each of six traces. Compare Riemann zeros against uniform, random and empirical frequencies.',
  ),
  H5: both(
    'Cambia la componente spettrale o il suo segno. Le varianti protette rimuovono le direzioni iniziali prima di amplificare. Verifica la prima chiusura.',
    'Change a spectral component or its sign. Protected variants remove early directions before amplification. Check the first stop.',
  ),
  H6: both(
    'Stima una direzione dagli stati con esito corretto o errato a chiusura forzata. Escludi dal calcolo delle medie i casi incompleti o non validi.',
    'Estimate a direction from states with correct or wrong forced stops. Class means exclude invalid and unfinished answers.',
  ),
  H7: both(
    'Imponi vincoli al margine di chiusura. Un buon segno sui punti campionati può nascondere una chiusura indesiderata tra due punti.',
    'Constrain the stopping margin. Correct signs at sampled checkpoints can still hide an unwanted earlier stop.',
  ),
  H8: both(
    'Scegli il segno separatamente per strato in sviluppo. H24 controlla quanto conta l’interazione.',
    'Choose the sign for each layer on development traces. H24 tests for interactions.',
  ),
  H9: both(
    'Confronta l’aggiornamento limitato di H6-B con Original su quattro casi di sviluppo. Verifica se è stato accettato.',
    'Check one bounded H6-B update against Original on four development cases. Check whether it fell back.',
  ),
  H10: both(
    'Calcola la correlazione sui margini precedenti, con ritardi da 16 a 128. Se la storia è insufficiente scegli H1. Confronta anche con Timer.',
    'Measure correlation over previous margins at lags 16–128. Insufficient history selects H1. Compare routing with Timer.',
  ),
  H11: both(
    'Il tempo trascorso influenza i ritardi disponibili. Confronta con un predittore basato solo sul tempo.',
    'Elapsed time changes the number of eligible lags. Compare against a time-only predictor.',
  ),
  H12: both(
    'Cerca periodi da 16 a 128 token e 360 angoli in sviluppo. Confronta le due basi di controllo a parità di norma prima di Q8.',
    'Search periods of 16–128 tokens and 360 angles on development data. Compare both controls at matched pre-Q8 norm.',
  ),
  H37: both(
    'Confronta le correzioni e le perdite con H16.3 e H31.',
    'Compare corrections and losses with H16.3 and H31.',
  ),
}
const rules = {
  H1: 'C′ = 1.5 C − 0.5 O',
  H2: 'C′ = ‖C₁‖ C / ‖C‖',
  H3: 'C′ = (C₁ + C₂) / 2',
  'H5-3D': 'C′ ≈ 1.13318 C − 0.44954 O − 0.08723 E',
  'H6-A': 'v ∝ μ₊ − μ₋',
  'H6-B': 'v ∝ (Σ + λI)⁻¹(μ₊ − μ₋)',
  H12: 'u(φ) = cos(φ)e₁ + sin(φ)e₂',
  H24: 'I = (z₊₊ + z₋₋ − z₊₋ − z₋₊) / 4',
  H37: 'min ‖Δ‖² + ‖Δ − Δ₁₆.₃‖²',
}
const names = {
  'H34.1': both('Simmetria ciclica', 'Cyclic symmetry'),
  H33: both('Memoria delle alternative', 'Alternative memory'),
  'H33.1': both('Verifica nei due ordini', 'Two-order verification'),
  'H33.2': both('Perturbazioni opposte', 'Opposite perturbations'),
  'H33.3': both('Rivale in vantaggio', 'Previous leader'),
  'H33.4': both('Rivale dai logit nativi', 'Native-logit rival'),
  'H33.5': both('Distillazione statica', 'Static distillation'),
  'H33-Top2': both('Controllo sulle prime due', 'Top-two control'),
  'H33-Review': both('Controllo con tempo extra', 'Extra reasoning control'),
  'H34-Control': both('Ordine invariato', 'Unchanged order'),
}
const researchOnly = {
  H33: 'offline',
  'H33.2': 'blocked',
  'H33.5': 'conditional',
  H25: 'offline',
  H20: 'blocked',
  'H21.1': 'offline',
  H22: 'blocked',
  'H20.1': 'blocked',
  H35: 'blocked',
  H34: 'offline',
}
const temporalSources = [
  'research/H16-temporal.md',
  'research/H31-temporal.md',
  'research/H38-interference.md',
]
function methods(locale) {
  const t = (it, en) => (locale === 'en' ? en : it)
  const [memory, ...other] = researchFamilies(t)
  const groups = [
    ...families(t).map((g) => ({ ...g, doc: 'benchmark/ULTIMA.md' })),
    ...shortFamilies(t).map((g) => ({
      ...g,
      doc: g.batch
        ? 'benchmark/SHORT-QUEUE.md'
        : g.id === 'H24'
          ? 'benchmark/SHORT-EXTENSION-v2.md'
          : 'benchmark/SHORT-EXTENSION-v1.md',
    })),
    {
      ...memory,
      items: [
        ...memory.items,
        ...Object.entries(decoderMethods(t)).filter(([id]) => !memory.items.some(([key]) => key === id)),
      ],
    },
    ...finalFamilies(t),
    ...other,
    ...pendingFamilies(t),
  ]
  const items = {}
  for (const g of groups)
    for (const [id, hint] of g.items) {
      if (items[id]) throw Error('Duplicate method ' + id)
      const multiple = g.items.length > 1
      const title = names[id]?.[locale] ?? (multiple ? hint : g.title)
      const doc =
        g.doc ?? (/^H3[3-7]/.test(id) || id === 'H20.1' ? 'benchmark/H33.md' : 'src/shortFamilies.js')
      const note = g.note ?? (familyNotes[id] ?? familyNotes[g.id])?.[locale]
      const phrases = [g.note && hint.length < 45 ? null : hint, note, g.question].filter(
        (s) => s && s !== title,
      )
      const summary = [...new Set(phrases)].map((s) => (/[.?!]$/.test(s) ? s : s + '.')).join(' ')
      items[id] = { title, summary, family: g.title, rule: g.rule || rules[id] || rules[g.id] || null, doc }
    }
  for (const [i, plan] of temporalPlans.entries())
    for (const id of plan.arms) {
      const info = plan.info[id]
      items[id] = {
        title: t(...info.title),
        summary: t(...info.help),
        family: t('Supplemento temporale', 'Temporal supplement'),
        rule: info.rule,
        doc: temporalSources[i],
      }
    }
  return items
}

export function records({ scores }) {
  const en = methods('en'),
    it = methods('it')
  const entries = Object.entries(en).map(([id, m]) => {
    const status =
      researchOnly[id] ?? (Object.values(scores[id] ?? {}).some((s) => s.digest) ? 'measured' : 'scheduled')
    const group = id.match(/^H\d+/)?.[0] ?? 'Ref'
    return {
      id,
      kind: 'method',
      group,
      status,
      title: both(it[id].title, m.title),
      topic: both(it[id].family, m.family),
      summary: both(it[id].summary, m.summary),
      rule: m.rule,
      source: m.doc,
      panels: scores[id] ?? {},
    }
  })
  const review = new Map(reviews.map(([n, ...rest]) => [n, rest]))
  for (const [n, status, ti, te, rule, si, se] of catalog) {
    const id = 'R' + n
    const [action, ri, re] = review.get(n)
    const path = 'research/evidence/' + id + '.md'
    const raw = existsSync(path) ? read(path) : ''
    entries.push({
      id,
      kind: 'study',
      group: 'R',
      status,
      title: both(ti, te),
      topic: both('Ricerca', 'Research'),
      summary: both(si, se),
      rule,
      review: { action, reason: both(ri, re) },
      source: raw ? path : 'research/catalog.js',
      runs: (raw.match(/^## Run /gm) ?? []).length,
      digest: raw ? hash(raw) : null,
    })
  }
  for (const p of proposals) {
    const field = fields[p.field]
    const retired = ['P028', 'P086'].includes(p.id)
    const summary = both(...p.how)
    if (retired) {
      summary.en += ' The follow-up replay retired this specific rule under the tested assumptions.'
      summary.it += ' Il replay successivo ha escluso questa regola nelle condizioni provate.'
    }
    entries.push({
      id: p.id,
      kind: 'proposal',
      group: 'P',
      status: decision(p.kind),
      title: both(...p.title),
      topic: both(...field),
      summary,
      rule: p.formula,
      source:
        p.kind === 'future'
          ? existsSync(p.path ?? futurePath)
            ? p.path ?? futurePath
            : 'research/screen/future-weights-v1.json'
          : retired
            ? 'research/screen/future-evidence.md'
            : 'research/screen/proposals.js',
      test: both(...p.test),
      prerequisite: both(...requirements[p.needs]),
      inspiration: p.source,
      screen:
        p.kind === 'future'
          ? {
              category: p.kind,
              revision: p.revision,
              parents: p.parents,
              goal: p.goal,
              family: p.family,
              reference: p.reference,
              split: p.split,
              fit: p.fit,
              implementation: p.implementation,
              archive: p.archive,
              prediction: both(...p.prediction),
              control: both(...p.control),
              finding: both(...p.finding),
              reopen: both(...p.reopen),
              verdict: p.verdict,
              supported: p.supported,
            }
          : { category: p.kind, upperPct: ceiling(p.kind), verificationCost, targetPct: policy.minTime },
    })
  }
  return entries.map((item) => ({
    ...item,
    markdown: 'cards/' + item.kind + '/' + item.id.replace('°', 'deg').replace('+', '-plus') + '.md',
  }))
}
