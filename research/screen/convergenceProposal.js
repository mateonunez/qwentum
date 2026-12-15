import plan from './convergence-plan-v1.json' with { type: 'json' }
import report from './semantic-convergence-v1.json' with { type: 'json' }
import { readConvergence } from './convergence.js'

const data = readConvergence(plan, report)

export const convergenceTrial = {
  id: 'P118',
  revision: plan.revision,
  family: plan.family,
  split: plan.split,
  parents: plan.parents,
  reference: 'Original',
  needs: 'runtime',
  goal: 'speed',
  kind: 'future',
  target: 'gpqa',
  fit: plan.exposed.slice(0, plan.pilot.groups),
  supported: false,
  verdict: 'hold',
  implementation: report.sources['convergence.py'],
  archive: 'a0fd5cf621a0668d16c3663e802ab38d44a40062b74541e01854b97de82f141c',
  path: 'research/screen/SEMANTIC-CONVERGENCE.md',
  source: 'https://arxiv.org/abs/2611.00166',
  title: ['Convergenza semantica', 'Semantic Convergence'],
  formula: 'argmax(z₁) = argmax(z₂)   ·   RMS(z₂ − z₁) ≤ 0.25   ·   ‖Δh⊥‖ / mean(‖h‖) ≥ 0.10',
  how: [
    'Su Unsloth verifica se conviene concludere quando i punteggi delle opzioni cambiano poco ma lo stato continua a muoversi nelle altre direzioni. Semantic Freeze è l’unica regola candidata.',
    'On Unsloth, test whether to stop when option scores barely change but the state keeps moving in other directions. Semantic Freeze is the only candidate rule.',
  ],
  prediction: [
    'La prima uscita dovrebbe preservare le scelte corrette. Se la risposta anticipata è sbagliata, conta quante volte proseguire risolve l’errore.',
    'The first exit should preserve correct choices. When an early answer is wrong, measure how often continuing rescues it.',
  ],
  control: [
    'Confronta Originale, H2, tempo, sicurezza e margine a pari copertura, un piano casuale di pari rango e la regola senza movimento ortogonale. Conta anche accordi errati e casi irrisolti.',
    'Compare Original, H2, coverage-matched time, confidence and margin, a random plane of equal rank and the rule without orthogonal motion. Count wrong agreements and unknowns.',
  ],
  test: [
    'Scarta il termine aggiuntivo se la regola semplice pareggia sui dati indipendenti. Richiedi zero perdite, nessuna uscita errata o crescita degli errori per categoria, almeno il 15% di token emessi e il 10% di tempo risparmiati.',
    'Retire the added term on a tie with the simpler rule on independent data. Require zero losses, no wrong exits or increase in any error class, at least 15% fewer emitted tokens and 10% less time.',
  ],
  finding: !data
    ? ['Dati incompleti.', 'Incomplete data.']
    : [
        `Regola in osservazione su sei prefissi. Uscite proposte ${data.policies.freeze.exits}/6. Decisioni diverse senza il termine ortogonale ${data.policies.quiet.differences}/6. Mancano risposte complete e tempi della regola.`,
        `Shadow rule on six prefixes. Proposed exits ${data.policies.freeze.exits}/6. Decisions differing without the orthogonal term ${data.policies.quiet.differences}/6. Full branches and policy timing are missing.`,
      ],
  reopen: [
    'Prima riproduci cache e campionatore su 35 prefissi. Poi valuta i rami completi su tre semi con una nuova autorizzazione. Servono gruppi indipendenti e replica prima della revisione.',
    'First verify cache and sampler restoration on 35 prefixes. Then evaluate full branches over three seeds under separate approval. Require disjoint groups and replication before review.',
  ],
}
