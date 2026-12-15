import report from './first-divergence-v1.json' with { type: 'json' }
import { compareDivergence } from './firstDivergence.js'

const view = compareDivergence(report, 'H16.3', 'all')

export const divergenceTrial = {
  id: 'P119',
  revision: 'P119.v1',
  family: 'first-divergence-v1',
  split: 'development',
  parents: ['P116.v1', 'H16.3', 'H37'],
  reference: 'Original',
  needs: 'runtime',
  goal: 'quality',
  kind: 'future',
  target: 'gpqa',
  fit: [],
  supported: false,
  verdict: 'hold',
  implementation: report.implementation,
  archive: '374d444c81caa40782cd245e9afa0f383ee52f5927e617d34c8e38371fee2ce7',
  path: 'research/screen/FIRST-DIVERGENCE.md',
  source: 'https://arxiv.org/abs/2408.07978',
  title: ['Prima divergenza', 'First Divergence'],
  formula: 'τ = min{t ∣ xₜ ≠ yₜ}    ·    yτ = CLOSE → H16.3    ·    else → Original',
  how: [
    'Confronta Originale e H16.3 sullo stesso prefisso e con la stessa estrazione. Alla prima differenza segui H16.3 solo se chiude il ragionamento mentre Originale continua. In ogni altro caso mantieni Originale.',
    'Compare Original and H16.3 on a shared prefix with the same draw. At the first difference, follow H16.3 only if it ends reasoning while Original continues. Otherwise keep Original.',
  ],
  prediction: [
    'Evitare le deviazioni su token ordinari dovrebbe proteggere le risposte corrette e recuperare parte delle risposte incompiute.',
    'Avoiding ordinary token changes should preserve correct answers while recovering some unfinished ones.',
  ],
  control: [
    'Confronta Originale, H16.3, H16.2 e una selezione a pari costo, pannello e fascia temporale. Conta anche il costo di leggere entrambe le righe.',
    'Compare Original, H16.3, H16.2 and a selector matched on cost, panel and time band. Include the cost of reading both rows.',
  ],
  test: [
    'Scarta il vantaggio se scompare a parità di tempo di divergenza o se una risposta corretta viene persa. Misura il tempo totale su gruppi nuovi e ripeti.',
    'Reject the claimed advantage if time matching explains it or a correct answer is lost. Measure end-to-end time on new groups and repeat.',
  ],
  finding: view ? [
    `Replay esplorativo su domande GPQA già viste. P119 ottiene ${view.replay.correct}/${view.n} contro ${view.original.correct}/${view.n}. Anche tutte le selezioni abbinate per fascia temporale preservano le corrette. Tempi della regola assenti.`,
    `Exploratory replay on previously seen GPQA questions. P119 gets ${view.replay.correct}/${view.n} versus ${view.original.correct}/${view.n}. Every time-matched assignment also preserves all correct answers. Policy latency is unknown.`,
  ] : ['Replay non disponibile.', 'Replay unavailable.'],
  reopen: [
    'Congela la regola e verifica la corrispondenza dei prefissi con esecuzioni native su domande e semi nuovi. Separa correzioni, recuperi e regressioni.',
    'Freeze the rule and check prefix parity in native runs on fresh questions and seeds. Separate corrections, recoveries and losses.',
  ],
}
