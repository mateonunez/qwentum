import report from './answer-stability-v1.json' with { type: 'json' }

export const stabilityTrials = [
  {
    id: 'P109',
    parents: ['P108.v1', 'R42', 'H36'],
    reference: 'Original',
    needs: 'runtime',
    title: ['Stabilità a parità di sicurezza', 'Stability at matched confidence'],
    how: [
      'Confronta risposte corrette ed errate con la stessa lettera e sicurezza simile. Misura lo spostamento dei quattro punteggi centrati dopo la modifica a 294°.',
      'Pair correct and wrong choices with the same letter and similar confidence. Measure movement of the four centered scores under the 294° edit.',
    ],
    formula: 's = −‖center(z₂₉₄ − z₀)‖₂',
    prediction: [
      'La scelta corretta dovrebbe muoversi meno in oltre metà delle coppie in entrambi i gruppi, anche a parità di seconda lettera.',
      'Correct choices should move less in over half the pairs on both sets, even with the same runner-up.',
    ],
    control: [
      'Sicurezza sulle quattro lettere, margine e distanza dal confine più vicino.',
      'Four-letter confidence, margin and nearest decision boundary.',
    ],
    test: [
      'Scartare se il vantaggio scompare controllando la seconda scelta.',
      'Drop if matching the runner-up removes the advantage.',
    ],
    finding: [
      '24/42 su Diamond e 37/64 su Main. Con le stesse due lettere si scende a 14/34 e 21/43. Servirebbe una seconda esecuzione per osservare la modifica.',
      '24/42 on Diamond and 37/64 on Main. Matching both letters yields 14/34 and 21/43. Observing the edit would require a second pass.',
    ],
    reopen: [
      'Usare una direzione disponibile durante la generazione naturale, come in P110.',
      'Use a direction already available during natural generation, as in P110.',
    ],
    source: 'https://arxiv.org/abs/2505.21772',
  },
  {
    id: 'P110',
    parents: ['P109.v1', 'P108.v1', 'H36'],
    reference: 'H16.3',
    needs: 'weights',
    title: ['Direzione verso il rivale', 'Motion toward the rival'],
    how: [
      'Proietta lo spostamento fra due finestre di 32 token sull’asse della risposta e del rivale. Verifica separatamente se il movimento da solo individua il rivale storico.',
      'Project movement across two 32-token windows onto the answer–rival axis. Separately test whether motion alone identifies the historical alternative.',
    ],
    formula: 'v = (wₐ − wᵦ)ᵀ (mean(h₂) − mean(h₁))',
    prediction: [
      'Ordinare le scelte meglio del margine finale anche togliendo la domanda migliore e recuperare più rivali della media nativa.',
      'Outrank the terminal margin even after removing the strongest question and recover more rivals than the native mean.',
    ],
    control: [
      'Sola finestra recente, spostamento senza direzione e margine finale.',
      'Recent window only, unsigned movement and final margin.',
    ],
    test: [
      'Scartare se il segnale dipende da una domanda o dalla coppia fornita alla fine.',
      'Drop if the signal depends on one question or on supplying the final pair.',
    ],
    finding: [
      '8/11 confronti favorevoli. Senza D1, 4/7 contro 6/7 del margine. Il movimento ritrova 8/24 rivali contro 10/24 della media nativa.',
      '8/11 favorable comparisons. Without D1, 4/7 versus the margin’s 6/7. Motion recovers 8/24 rivals versus 10/24 for native averaging.',
    ],
    reopen: [
      'Confrontare stati diversi che producono gli stessi punteggi relativi, su nuovi gruppi di sviluppo.',
      'Compare different states yielding the same relative scores on fresh development groups.',
    ],
    source: 'https://arxiv.org/abs/2602.02427',
  },
  {
    id: 'P111',
    parents: ['P110.v1', 'P104.v1'],
    reference: 'H16.3',
    needs: 'layers',
    title: ['Memoria nello spazio nullo', 'Memory in the null space'],
    how: [
      'Rimuovi dallo stato le tre direzioni che determinano i punteggi relativi A–D. Usa il residuo per correggere la stima del rivale storico.',
      'Remove the three directions that determine relative A–D scores. Use the residual state to correct a forecast of the historical rival.',
    ],
    formula: 'C = centerRows(W)   ·   h⊥ = (I − C⁺C) h',
    prediction: [
      'Recuperare più rivali dei soli punteggi e dei controlli disallineati anche escludendo la domanda migliore.',
      'Recover more rivals than scores alone and shifted controls even without the best question.',
    ],
    control: [
      'Regressione sui soli punteggi, media per istante e 44 permutazioni senza punti fissi per gruppo.',
      'Score-only regression, checkpoint mean and 44 derangements per fold.',
    ],
    test: [
      'Sospendere se il vantaggio si annulla togliendo una domanda.',
      'Hold if omitting one question erases the advantage.',
    ],
    finding: [
      '13/24 contro 12/24. Senza D1 entrambe le letture trovano 12 rivali su 20. Aumenta anche l’errore quadratico medio.',
      '13/24 versus 12/24. Without D1 both readouts find 12 rivals out of 20. Mean squared error also increases.',
    ],
    reopen: [
      'Riprovare su domande nuove con stati allineati e una misura separata della correttezza.',
      'Revisit with aligned states from fresh groups and a separate correctness measure.',
    ],
    source: 'https://arxiv.org/abs/2303.08112',
  },
].map((p) => ({
  ...p,
  kind: 'future',
  revision: p.id + '.v1',
  verdict: p.id === 'P111' ? 'hold' : 'drop',
  goal: 'quality',
  target: 'gpqa',
  family: report.family,
  split: report.split,
  fit: p.id === 'P111' ? report.groups.map((g) => g.id) : [],
  supported: false,
  implementation: report.sources['research/screen/stability.py'],
  archive: report.archive,
  path: 'research/screen/ANSWER-STABILITY.md',
}))
