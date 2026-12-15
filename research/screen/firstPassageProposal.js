import plan from '../../benchmark/first-passage-v1.json' with { type: 'json' }
import report from './first-passage-susceptibility-v1.json' with { type: 'json' }
import { readStudy } from './firstPassage.js'

const { short, long } = readStudy(report)?.lanes ?? {}
const drop = long?.decision === 'drop'

export const passageTrial = {
  id: 'P116',
  revision: plan.revision,
  family: plan.family,
  split: plan.split,
  parents: plan.parents,
  reference: 'H37',
  needs: 'runtime',
  goal: 'quality',
  kind: 'future',
  target: 'gpqa',
  fit: [],
  supported: false,
  verdict: drop ? 'drop' : 'hold',
  implementation: report.implementation,
  archive: 'ff3657976f539b8c697c7953c1aeb5b71413943e9b38aecc4392bc950b1974aa',
  path: 'research/screen/FIRST-PASSAGE.md',
  source: 'https://arxiv.org/abs/2611.00166',
  title: ['Suscettibilità al primo passaggio', 'First Passage Susceptibility'],
  formula: 'χ(t) = ‖P(zₜ − zₜ₋₁)‖₂ / (gap(zₜ) + 10⁻⁶)',
  how: [
    'Prima di chiudere il ragionamento, misura lo spostamento dei quattro punteggi A–D senza la componente comune. Dividilo per il margine fra i due più alti.',
    'Before closing reasoning, measure the movement of the four A–D scores after removing their common shift. Divide by the gap between the top two.',
  ],
  prediction: [
    'χ più alta al passo t dovrebbe anticipare un cambio di correttezza chiudendo a t + 1 anziché a t. Il segnale non indica quale delle due risposte sia giusta.',
    'Higher χ at step t should predict a change in correctness when closing at t + 1 instead of t. It does not identify which answer is right.',
  ],
  control: [
    'Stesso prefisso. Confronta movimento, inverso del margine e valore costante. Riproduci le 13 sequenze note prima dei 6 punti interni.',
    'Match the prefix. Compare motion, inverse gap and a constant. Reproduce the 13 known sequences before grading the 6 interior points.',
  ],
  test: [
    'Servono almeno tre domande con cambi e passi stabili nello stesso gruppo. Scarta se χ non supera tutti i controlli, anche escludendo una domanda per volta.',
    'Require at least three questions with both changes and stable steps in one panel. Drop if χ fails to beat every control, including when leaving out each question in turn.',
  ],
  finding: !long ? ['Dati incompleti.', 'Incomplete data.'] : [
    `Cambi fra passi consecutivi validi. Breve ${short.flips}/${short.pairs}, Esteso ${long.flips}/${long.pairs}. Domande informative in Esteso ${long.informative}/5. ${drop ? 'Il segnale non supera i controlli richiesti.' : long.decision === 'sparse' ? 'Dati insufficienti.' : 'Serve una verifica indipendente.'}`,
    `Flips between consecutive valid steps. Short ${short.flips}/${short.pairs}, Long ${long.flips}/${long.pairs}. Informative Long questions ${long.informative}/5. ${drop ? 'The signal fails the control comparison.' : long.decision === 'sparse' ? 'Insufficient evidence.' : 'Independent evaluation required.'}`,
  ],
  reopen: [
    'Fissa le finestre prima di vedere gli esiti su domande nuove. Per una verifica operativa conta anche i costi della lettura e delle risposte forzate.',
    'Freeze windows before observing outcomes on fresh questions. For an operational test, also charge for score access and forced responses.',
  ],
}
