import report from './historical-rival-v1.json' with { type: 'json' }

export const rivalPath = 'research/screen/HISTORICAL-RIVAL.md'
const folds = report.development.map((r) => r.group)
const matches = (id) => report.development.filter((r) => r.matches[id]).length + '/' + folds.length
const panels = Object.values(report.diagnostic)
const coverage = (panel) => panel.comparisons.filter((r) => r.P106).length + '/' + panel.comparisons.length
const [short, long] = panels.map(coverage)
const meanLosses = panels.flatMap((p) => p.comparisons).filter((r) => r.baseCorrect && r.teacherMean > 0).length

export const rivalTrials = [
  {
    id: 'P104',
    parents: ['H33.1', 'H33.4'],
    title: ['Distillare il rivale storico', 'Historical Rival Distillation'],
    how: [
      'Quattro righe Q8 ausiliarie stimano i punteggi dopo una chiusura forzata. Applica le righe allo stato medio di cinque prefissi ed escludi la risposta del modello.',
      'Four auxiliary Q8 rows estimate forced-close scores. Apply them to the mean state of five prefixes and exclude the model’s answer.',
    ],
    formula: 's = Q8(W + Δ) · mean(h₀, h₆₄, h₁₂₈, h₂₅₆, h₅₁₂)',
    prediction: [
      'Ritrovare il rivale di H33.1 più spesso della media nativa e del secondo finale, senza nuove richieste.',
      'Recover the H33.1 rival more often than native averaging and the final runner-up with no new requests.',
    ],
    control: [
      'Stessi stati con pesi originali o obiettivi ruotati tra domande.',
      'Same states with original weights or targets rotated across questions.',
    ],
    test: [
      'Scartare se il controllo disallineato eguaglia il recupero.',
      'Drop if the shifted control matches recovery.',
    ],
    finding: [
      `Rivale recuperato in ${matches('P104')}, contro ${matches('native')} senza modifica e ${matches('P104Shift')} con obiettivi ruotati.`,
      `Rival recovered on ${matches('P104')}, versus ${matches('native')} unmodified and ${matches('P104Shift')} with rotated targets.`,
    ],
    reopen: [
      'Servono più domande con rivali fuori dai primi due e stati allineati.',
      'Collect more aligned development groups with rivals outside the top two.',
    ],
    source: 'https://arxiv.org/abs/2303.08112',
  },
  {
    id: 'P105',
    parents: ['P104.v1'],
    title: ['La storia in un solo stato', 'History from one state'],
    how: [
      'Usa il solo stato al passo 512 per stimare con quattro righe Q8 la media dei cinque punteggi storici.',
      'Read only the state at step 512 through four Q8 rows trained on mean scores over five checkpoints.',
    ],
    formula: 's = Q8(W + Δ) · h₅₁₂',
    prediction: [
      'Superare P104 e la lettura nativa al passo 512 senza richieste extra.',
      'Beat P104 and the native step-512 readout with no extra requests.',
    ],
    control: [
      'Pesi originali al passo 512 e obiettivi ruotati.',
      'Original step-512 weights and rotated targets.',
    ],
    test: [
      'Scartare se la compressione riduce il recupero rispetto a P104.',
      'Drop if compression reduces recovery relative to P104.',
    ],
    finding: [
      `Solo ${matches('P105')} contro ${matches('last')} con i pesi originali e ${matches('P105Shift')} con obiettivi ruotati.`,
      `Only ${matches('P105')} against ${matches('last')} with original weights and ${matches('P105Shift')} with rotated targets.`,
    ],
    reopen: [
      'Rivedere con stati subito prima della chiusura naturale.',
      'Revisit with states immediately before natural closure.',
    ],
    source: 'https://arxiv.org/abs/2311.04897',
  },
  {
    id: 'P106',
    parents: ['H33.1', 'H33.4', 'H33-Top2'],
    needs: 'runtime',
    verdict: 'hold',
    title: ['La quarta alternativa', 'The fourth option'],
    how: [
      'Escludi la risposta, il secondo finale e il rivale nativo. Se gli ultimi due coincidono, tieni il secondo. Qui la chiusura forzata simula il punteggio finale che manca.',
      'Exclude the answer, final runner-up and native rival. If the last two agree, keep the runner-up. The archived forced close stands in for missing natural scores.',
    ],
    formula: 'r = b  if b = c,  else  {A,B,C,D} ∖ {a,b,c}',
    prediction: [
      'Ritrovare più rivali del secondo finale in entrambi i gruppi, leggendo i punteggi della generazione naturale.',
      'Recover more rivals than the runner-up on both panels using only natural generation scores.',
    ],
    control: [
      'Secondo finale, rivale nativo e scelta casuale tra secondo e complemento.',
      'Terminal runner-up, native rival and a fair draw between runner-up and complement.',
    ],
    test: [
      'Nessun cambio automatico. Fermarsi se il recupero cala o richiede una lettura forzata.',
      'No automatic switch. Stop if recovery falls or requires a forced read.',
    ],
    finding: [
      `Con il dato sostitutivo, ${long} in Esteso e ${short} in Breve. E32 e E39 mostrano lo stesso schema e richiedono decisioni opposte.`,
      `With the proxy, ${long} on Long and ${short} on Short. E32 and E39 share the pattern and need opposite decisions.`,
    ],
    reopen: [
      'Solo osservazione su nuovi esempi, se i punteggi finali sono già disponibili.',
      'Observation only on fresh examples if natural terminal scores are already available.',
    ],
    source: 'https://arxiv.org/abs/2311.04897',
  },
  {
    id: 'P107',
    parents: ['P106.v1', 'P105.v1'],
    title: ['Il complemento dai soli pesi', 'Complement from raw rows'],
    how: [
      'Sostituisci il secondo finale di P106 con la migliore alternativa letta al passo 512. La media e lo stato singolo usano le righe Q8 originali.',
      'Replace the P106 runner-up with the strongest alternative at step 512. Both the mean and single state use original Q8 rows.',
    ],
    formula: 'b = argmaxᵢ≠ₐ (W h₅₁₂)ᵢ   ·   r = P106(a,b,c)',
    prediction: [
      'Superare la media nativa e conservare il rivale scartato senza leggere i punteggi finali.',
      'Beat native averaging and retain the discarded rival without reading final runner-up scores.',
    ],
    control: ['Media dei cinque stati e sola lettura al passo 512.', 'Five-state average and step 512 alone.'],
    test: [
      'Scartare se si perde il solo rivale fuori dai primi due.',
      'Drop if the only rival outside the top two is lost.',
    ],
    finding: [
      `${matches('P107')} contro ${matches('native')} della media. Manca il rivale di D6.`,
      `${matches('P107')} versus ${matches('native')} for the mean. It misses the D6 rival.`,
    ],
    reopen: [
      'Servono stati vicini alla decisione su altre domande.',
      'Requires states closer to the decision on new questions.',
    ],
    source: 'https://arxiv.org/abs/2303.08112',
  },
  {
    id: 'P108',
    parents: ['P106.v1', 'H33.1'],
    needs: 'layers',
    verdict: 'hold',
    title: ['Distillare il margine più debole', 'Distill the weaker margin'],
    how: [
      'Due letture stimano il vantaggio medio del rivale e quanto dipende dall’ordine. Sottrai la sensibilità all’ordine e mantieni la risposta se resta incertezza.',
      'Two readouts estimate the rival’s mean advantage and order sensitivity. Subtract the order effect and retain the answer under uncertainty.',
    ],
    formula: 'm = (f + g)/2 − |f − g|/2 = min(f,g)   ·   switch if m̂ > ε',
    prediction: [
      'Con rivali scelti senza sonde, correggere almeno due errori espliciti senza perdite né richieste extra, entro il 10% di tempo in più.',
      'With probe-free rivals, fix at least two explicit errors with no losses or extra requests and at most 10% extra time.',
    ],
    control: [
      'Media senza penalità, risposta invariata e H33.1 come confronto di costo.',
      'Mean without penalty, unchanged answer and H33.1 as a cost comparison.',
    ],
    test: [
      'Sospendere se mancano coppie di sviluppo allineate o se un vantaggio sparisce togliendo la domanda migliore.',
      'Hold if aligned development pairs are missing or an advantage vanishes without the best question.',
    ],
    finding: [
      `Solo margini del verificatore storico. La media da sola perderebbe ${meanLosses} risposte corrette. Nessun peso addestrato per P108.`,
      `Archived verifier margins only. The mean alone would lose ${meanLosses} correct answers. No P108 weights fitted.`,
    ],
    reopen: [
      'Raccogliere stati e margini per lo stesso rivale su gruppi di sviluppo separati. Calibrare ε prima di valutare.',
      'Collect matched states and margins for the same rival on separate development groups. Calibrate ε before evaluation.',
    ],
    source: 'https://arxiv.org/abs/2305.17926',
  },
].map((p) => ({
  kind: 'future',
  verdict: 'drop',
  needs: 'weights',
  ...p,
  revision: p.id + '.v1',
  goal: 'quality',
  reference: 'H16.3',
  target: 'gpqa',
  family: report.family,
  split: report.split,
  fit: report.fit.includes(p.id) ? folds : [],
  supported: false,
  implementation: report.sources['research/screen/historical_rival.py'],
  archive: report.archive,
  path: rivalPath,
}))
