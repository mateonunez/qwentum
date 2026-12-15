// Development revisions. Each changes one mechanism and keeps the original evidence intact.
import { stabilityTrials } from './stabilityProposals.js'
import { phaseTrials } from './phaseProposals.js'
import { passageTrial } from './firstPassageProposal.js'
import { interferenceTrial } from './interferenceProposal.js'
import { divergenceTrial } from './firstDivergenceProposal.js'
import { convergenceTrial } from './convergenceProposal.js'
import { rivalTrials } from './rivalProposals.js'
import evidence from './future-weights-v1.json' with { type: 'json' }

export const futureTopic = ['Programmare il futuro nei pesi', 'Future-Weight Programming']
export const futurePath = 'research/screen/FUTURE-WEIGHTS.md'
const originalTrials = [
  {
    id: 'P101',
    revision: 'P101.v1',
    parents: ['P086', 'R104'],
    goal: 'exact',
    needs: 'layers',
    reference: 'Original',
    verdict: 'drop',
    title: ['Il valore dei prossimi quattro token', 'The value of the next four tokens'],
    formula: 'ŷₜ = bₛ + wᵀzₜ     ·     verify if ŷₜ > β',
    how: [
      'Dopo un suffisso ripetuto, una riga Q8 di 64 pesi stima quanti dei quattro token proposti saranno accettati. Vede solo il prefisso e lo stato corrente.',
      'After a repeated suffix, one 64-weight Q8 row estimates how many of up to four proposed tokens will be accepted. It sees only the prefix and current state.',
    ],
    prediction: [
      'A un passo per verifica, risparmiare almeno il 10% rispetto alla sequenza seriale e superare il filtro testuale. In esecuzione reale servono almeno il 10% in meno di tempo e sequenze identiche rispetto a entrambi.',
      'At one extra step per check, save at least 10% against serial and beat text gating. Native admission requires 10% less time and identical streams against both comparators.',
    ],
    control: [
      'Stesso suffisso con sola lunghezza e riga con obiettivi disallineati.',
      'Same suffix using length alone and a row fitted with shifted labels.',
    ],
    test: [
      'Scartare se il costo netto supera quello testuale o se cambia anche un token verificato.',
      'Reject if net cost exceeds text gating or any verified token changes.',
    ],
    finding: [
      'Il filtro spende 31 passi in più del testo nelle sei tracce.',
      'The gate spends 31 more step equivalents than text on six traces.',
    ],
    reopen: [
      'Riprovarla con il costo reale della verifica in blocco e prefissi nuovi.',
      'Revisit with measured block verification cost and fresh prefixes.',
    ],
    source: 'https://arxiv.org/abs/2606.05742',
  },
  {
    id: 'P102',
    revision: 'P102.v1',
    parents: ['H16.3', 'H37'],
    goal: 'speed',
    needs: 'weights',
    reference: 'H37',
    verdict: 'drop',
    title: ['Due punti per anticipare la chiusura', 'Two anchors for earlier stopping'],
    formula: 'δ = Aᵀ(AAᵀ)⁻¹(1 − g₈₀)     ·     w′ = Q8(w½ + δ)',
    how: [
      'Media le righe di chiusura decodificate di H16.3 e H37. Correggi la media con i soli stati al passo 80 delle due tracce stabili. In uso basta la riga statica.',
      'Average the decoded H16.3 and H37 stop rows. Correct the midpoint using only the two stable states at step 80. Inference uses one static row.',
    ],
    prediction: [
      'Chiudere entrambe le tracce al passo 80 e preservare le altre quattro dopo Q8.',
      'Close both anchor traces at step 80 and preserve all four others after Q8.',
    ],
    control: ['Media Q8 senza correzione, confrontata con H37.', 'Uncorrected Q8 midpoint, compared with H37.'],
    test: [
      'Basta una chiusura spostata rispetto al profilo di H37 per scartare la correzione.',
      'Reject the correction if any first stop moves away from the H37 schedule.',
    ],
    finding: [
      'Solo una chiusura su sei coincide. Cambiano anche le quattro tracce senza vincoli.',
      'Only one of six stops matches. All four unconstrained traces change.',
    ],
    reopen: [
      'Aggiungere protezioni ai prefissi precedenti, come in P103.',
      'Add protection for earlier prefixes, as in P103.',
    ],
    source: 'https://arxiv.org/abs/2611.25476',
  },
  {
    id: 'P103',
    revision: 'P103.v1',
    parents: ['P102.v1', 'H37'],
    goal: 'speed',
    needs: 'weights',
    reference: 'H37',
    verdict: 'hold',
    title: ['Proteggere il percorso fino alla chiusura', 'Protecting the path to the stop'],
    formula: 'min ‖δ‖²     ·     sᵢ(gᵢ + hᵢᵀδ) ≥ 1',
    how: [
      'Sostituisci i due punti di P102 con vincoli su tutti i prefissi fino alla prima chiusura di H37. La correzione statica vede i margini di sviluppo solo in fase di costruzione.',
      'Replace the two anchors of P102 with constraints on all prefixes through H37’s first stop. The static correction uses development margins only during construction.',
    ],
    prediction: [
      'Riprodurre sei chiusure su sei ai livelli dal 95% al 105% e conservarle omettendo a turno i vincoli di una traccia.',
      'Match six of six stops at each level from 95% to 105% and keep each stop when that trace’s correction constraints are omitted.',
    ],
    control: [
      'P102 a due punti e ablazione dei vincoli di una traccia per volta.',
      'Two-anchor P102 and removal of one trace’s constraints at a time.',
    ],
    test: [
      'Se la chiusura dipende dai vincoli della singola traccia, fermarsi prima di un test nativo.',
      'Stop before native testing if a stop depends on that trace’s own constraints.',
    ],
    finding: [
      'Sei su sei a 11 intensità. Solo due su sei togliendo le protezioni a turno. Nella verifica v2, zero su sei ricostruendo anche i pesi di partenza.',
      'Six of six at 11 strengths. Two of six survive removing protections in turn. In sensitivity v2, zero of six match when both parents are refitted too.',
    ],
    reopen: [
      'Prima di usare domande indipendenti, prevedere un intervallo di chiusure corrette su nuovi dati di sviluppo.',
      'Before independent testing, predict a range of correct stopping times on new development data.',
    ],
    source: 'https://arxiv.org/abs/2606.30852v3',
  },
].map((p) => ({
  ...p,
  kind: 'future',
  target: 'gpqa',
  family: 'future-weights-v1',
  split: evidence.split,
  fit: ['dev-1', 'dev-2', 'dev-3', 'dev-4', 'dev-5', 'dev-6'],
  supported: false,
  implementation: evidence.sources['research/screen/future_weights.py'],
  archive: evidence.archive,
}))

export const futureTrials = [
  ...originalTrials, ...rivalTrials, ...stabilityTrials, ...phaseTrials, passageTrial, interferenceTrial, convergenceTrial, divergenceTrial,
]
export const futureLink = (id, lang) => '#lab/future/' + id + '/' + lang
