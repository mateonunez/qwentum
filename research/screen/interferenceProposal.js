import report from './interference-memory-v1.json' with { type: 'json' }
import { readMemory } from './interferenceMemory.js'

const { ambiguous: a, nonOverlap: n } = readMemory(report)?.replay ?? {}

export const interferenceTrial = {
  id: 'P117',
  revision: 'P117.v1',
  family: 'interference-memory-v1',
  split: 'development',
  parents: ['P113.v1', 'P114.v1', 'R104'],
  reference: 'Original',
  needs: 'runtime',
  goal: 'exact',
  kind: 'future',
  target: 'gpqa',
  fit: ['dev-1', 'dev-2', 'dev-3', 'dev-4', 'dev-5', 'dev-6'],
  supported: false,
  verdict: 'hold',
  implementation: report.sources['interference_study.py'],
  archive: '5b8e60d5b2a97acbca40b4388a482f81ddda9f167464b70dbdab626272d198a2',
  path: 'research/screen/INTERFERENCE-MEMORY.md',
  source: 'https://arxiv.org/abs/2608.03839',
  title: ['Memoria per interferenza', 'Interference Memory'],
  formula: 'bₜ = 𝟙[hₜ ≥ 0]   ·   s* = argminₛ (popcount(bₜ XOR bₛ), −s)',
  how: [
    'Su Qwen4 Unsloth UD-IQ3_XXS, cerca il suffisso più lungo già visto con quattro token successivi disponibili. A parità di testo scegli lo stato con più segni in comune e proponi quei quattro token.',
    'On Qwen4 Unsloth UD-IQ3_XXS, find the longest earlier suffix with four known tokens after it. Break ties by matching state signs and propose those four tokens.',
  ],
  prediction: [
    'Se lo stesso testo precede continuazioni diverse, la chiave dello stato dovrebbe recuperare più blocchi esatti del solo testo.',
    'Where identical text precedes different continuations, the state key should retrieve more exact blocks than text alone.',
  ],
  control: [
    'Confronta recenza, 32 token di contesto, coseno, chiavi sfasate e permutate. Conta i tentativi falliti e il costo per ripristinare lo stato.',
    'Compare recency, 32 preceding tokens, cosine, lagged keys and shuffled keys. Charge failed checks and state restoration.',
  ],
  test: [
    'Scarta al primo token o arresto divergente. Su nuovi gruppi richiedi almeno il 10% di tempo in meno rispetto al seriale e un vantaggio sul miglior controllo testuale a pari budget.',
    'Reject any token or stop mismatch. On fresh groups require at least 10% less time than serial and a gain over the best text control at equal budget.',
  ],
  finding: !a
    ? ['Dati incompleti.', 'Incomplete data.']
    : [
        `Su ${a.anchors} casi ambigui, blocchi esatti da ${a.textExact} a ${a.binaryExact}. A parità di lunghezza si risparmiano ${n.fullSavedRounds} turni simulati su ${n.text.fullRounds}. Nessuna misura di velocità.`,
        `On ${a.anchors} ambiguous cases, exact blocks rise from ${a.textExact} to ${a.binaryExact}. Equal-length replay saves ${n.fullSavedRounds} of ${n.text.fullRounds} simulated rounds. Speed is unmeasured.`,
      ],
  reopen: [
    'Prima verifica la lettura degli stati, il campionamento e il ripristino della cache. Servono domande e semi nuovi, poi una replica indipendente.',
    'First verify state access, sampling and cache restoration. Require new prompts and seeds, then an independent repeat.',
  ],
}
