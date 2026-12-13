import { extensionMethods, shortBatches } from './shortExtension.js'

// Separate from families(), which describes the frozen four-panel protocol.
export function shortFamilies(t) {
  const methods = extensionMethods(t)
  const group = (id, title, question, note, rule, names = [id]) => ({
    id,
    title,
    question,
    note,
    rule,
    scope: 'short',
    items: names.map((name) => [name, methods[name]]),
  })
  return [
    group(
      'H7.3',
      t('Prima chiusura', 'First stop'),
      t(
        'Possiamo evitare di chiudere prima della prima risposta corretta osservata?',
        'Can we prevent stopping before the first observed correct answer?',
      ),
      t(
        'La modifica protegge ogni passo precedente. In calibrazione centra 6 obiettivi su 6, ma escludendo una domanda alla volta ne centra 0 su 6. Qui misuriamo le risposte generate.',
        'The edit protects each earlier step. It hits 6 of 6 targets in calibration and 0 of 6 when each question is held out. Short measures generated answers.',
      ),
      'g′(t < T) ≤ −1.05   ·   g′(T) ≥ +1.05',
    ),
    group(
      'H16',
      t('Chiusura a norma minima', 'Minimum-norm stop'),
      t(
        'Aspettare una risposta corretta successiva richiede una modifica più piccola?',
        'Can waiting for a later correct answer reduce the size of the edit?',
      ),
      t(
        'Fra i punti corretti in calibrazione si sceglie la combinazione con la norma più piccola dopo Q8. Su Main 85 si protegge l’intero prefisso.',
        'Among correct calibration checkpoints, choose the combination with the smallest edit after Q8. Protect the entire prefix on Main 85.',
      ),
      'min ‖ΔC‖₂ ≈ 0.36781   ·   T = (128, 256, 128, 512, 512, ∅)',
    ),
    group(
      'H17',
      t('Potenza spettrale', 'Spectral power'),
      t(
        'Se le onde sono sfasate, emerge un periodo diverso?',
        'Does a different period emerge when waves are out of phase?',
      ),
      t(
        'Calcoliamo la potenza di ogni domanda prima di fare la media. Il picco passa da 44 a 95 token nelle sei traiettorie di sviluppo. Resta da verificare se sia utile.',
        'Compute power per question before averaging. The peak moves from 44 to 95 tokens on the six development traces. Its usefulness is still an open question.',
      ),
      'P(ω) = meanᵢ ‖Uᵢ(ω)‖²   ·   φ = 148°',
    ),
    group(
      'H18',
      t('Verso di rotazione', 'Rotation direction'),
      t(
        'Conta il verso in cui si attraversa il piano spettrale?',
        'Does direction of motion through the spectral plane matter?',
      ),
      t(
        'Confrontiamo rotazioni opposte della direzione Fisher nel piano a 44 token. H18-R usa un piano casuale come controllo.',
        'Compare opposite rotations of the Fisher direction in the 44-token plane. H18-R uses a random plane as a control.',
      ),
      'J = baᵀ − abᵀ   ·   ΔC ∝ ±Jv',
      ['H18+', 'H18-', 'H18-R'],
    ),
    group(
      'H19',
      t('Residuo lessicale', 'Lexical residual'),
      t(
        'Quanto dello spettro dipende dal token precedente?',
        'How much of the spectrum comes from the preceding token?',
      ),
      t(
        'Sottraiamo il contributo medio del token stimato sulle altre cinque domande, con almeno cinque occorrenze. Il primo stato resta invariato. Il picco dipende dalla soglia.',
        'Subtract the mean contribution of the previous token estimated on the other five questions, requiring five occurrences. Keep the first state intact. The peak depends on the threshold.',
      ),
      'rₜ = hₜ − μ₋ᵢ(tokenₜ₋₁)   ·   φ = 204°',
    ),
    group(
      'H23',
      t('Strati e chiusura', 'Layers and stopping'),
      t(
        'La modifica interna H8 amplifica l’effetto di H7.3?',
        'Does the internal H8 edit amplify the effect of H7.3?',
      ),
      t(
        'Confrontiamo i due interventi singoli e congiunti con l’originale sullo stesso prefisso. H23 copre anche il caso −− di H24.',
        'Compare the individual edits and their combination with Original on the same prefix. H23 also supplies the −− case for H24.',
      ),
      'Δ = z(H23) − z(H8) − z(H7.3) + z(Original)',
    ),
    group(
      'H24',
      t('Accoppiamento di fase', 'Relative phase coupling'),
      t(
        'Invertendo i segni dei due strati, il loro effetto sulla chiusura resta additivo?',
        'When we flip the signs of the two layers, do their effects on stopping still add up?',
      ),
      t(
        'Tre nuove combinazioni dopo H23 e prima di H11. Il confronto classico a due segni misura un’interazione locale. Un vantaggio sulle risposte richiede conferma indipendente.',
        'Three new combinations after H23 and before H11. This two-sign classical test measures a local interaction. Answer quality needs independent confirmation.',
      ),
      null,
      ['H24-A', 'H24-B', 'H24-C'],
    ),
    ...shortBatches.flatMap((batch) =>
      batch.configs.map(({ name, info }) => ({
        ...group(
          name,
          t(...info.title),
          t(
            `Conserva le risposte corrette di ${batch.baseline} con meno token e tempo attivo?`,
            `Can it keep ${batch.baseline}’s correct answers while using fewer tokens and less active time?`,
          ),
          t(...info.help),
          info.rule,
        ),
        batch,
      })),
    ),
  ]
}

export function researchFamilies(t) {
  const memory = {
    id: 'H33',
    title: t('Interferenza reversibile del ragionamento', 'Reversible thought interference'),
    scope: 'research',
    question: t(
      'Possiamo recuperare una risposta che il modello aveva quasi scelto?',
      'Can we recover an answer the model nearly chose?',
    ),
    items: [
      [
        'H33',
        t(
          'Memoria delle alternative. Alla prima scelta finale affianchiamo la rivale con il logit medio più alto ai checkpoint precedenti. Cinque configurazioni sulle stesse sei domande di sviluppo.',
          'Alternative memory. Pair the terminal winner with the rival that had the highest mean logit at earlier checkpoints. Five configurations share six development questions.',
        ),
      ],
      [
        'H33.1',
        t(
          'Inversione delle opzioni. Verifichiamo le due candidate in entrambi gli ordini sullo stesso prefisso. Cambiamo risposta solo se la rivale vince entrambe le volte.',
          'Order reversal. Verify both options in both orders on the same prefix. Switch only if the challenger wins twice.',
        ),
      ],
      [
        'H33.2',
        t(
          'Perturbazioni opposte. Applichiamo due variazioni di rango uno allo stesso strato interno e misuriamo quanto cambia lo stato. Richiede accesso alle attivazioni.',
          'Opposite perturbations. Apply two opposite rank-one edits to the same layer and measure the state change. Requires activation access.',
        ),
      ],
      [
        'H33.3',
        t(
          'Verifica solo se la rivale storica superava la scelta finale ad almeno un checkpoint precedente.',
          'Verify only when the historical rival led the final choice at an earlier checkpoint.',
        ),
      ],
      [
        'H33.4',
        t(
          'Usa i logit A–D durante il ragionamento per scegliere la rivale senza chiusure di prova. Restano le due verifiche.',
          'Choose the rival from native A–D logits without forced stops. Keep the two order checks.',
        ),
      ],
      [
        'H33.5',
        t(
          'Distillazione nei pesi. Solo dopo un vantaggio replicato, verifichiamo se una modifica statica conserva il beneficio senza letture intermedie.',
          'Static distillation. After replication, test whether a static edit keeps the gain without intermediate probes.',
        ),
      ],
    ],
  }
  return [
    memory,
    ...[
      [
        'H25',
        t('Rotazione spettrale', 'Spectral rotation'),
        t(
          'Ruotare H16 nel piano a 44 token riduce la perturbazione iniziale?',
          'Does rotating H16 in the 44-token plane reduce the early disturbance?',
        ),
        t(
          'Solo diagnostica. La rotazione a 315° supera il controllo a stati mescolati in 3 prove su 6. H25.3 cambia invece un obiettivo di chiusura.',
          'Diagnostic only. The 315° rotation beats the shuffled control in 3 of 6 folds. H25.3 changes a target stop time.',
        ),
      ],
      [
        'H20',
        t('Scambio di esperti', 'Expert swap'),
        t(
          'Scambiare l’ottavo e il nono esperto in uno strato cambia la risposta a parità di costo?',
          'Does swapping experts eight and nine in one layer affect the answer at the same cost?',
        ),
        t(
          'Serve accesso al router per eseguire uno scambio controllato e confrontarlo con uno casuale.',
          'Needs router access to compare a controlled swap with a random one.',
        ),
      ],
      [
        'H21.1',
        t('Ciclo o progresso', 'Cycle or progress'),
        t(
          'Il percorso degli stati aiuta a prevedere il margine successivo?',
          'Does the path of hidden states help predict the next answer margin?',
        ),
        t(
          'Verifica offline sui soli dati spettrali. Il controllo usa margine corrente, tempo e distanza dalla prossima osservazione. Mancano gli ID dei token per abbinare H19.',
          'Offline spectral replay only. The control uses current margin, time and the next sampling interval. Missing token IDs prevent combining it with H19.',
        ),
      ],
      [
        'H22',
        t('Trasferimento di direzione', 'Direction transfer'),
        t(
          'Una direzione utile si trasferisce da un altro modello?',
          'Can a useful direction transfer from another model?',
        ),
        t(
          'Servono un modello donatore e una mappa tra gli spazi delle attivazioni. Nessuna generazione in coda.',
          'Requires a donor model and a mapping between activation spaces. No generations queued.',
        ),
      ],
    ].map(([id, title, question, note]) => ({ id, title, question, items: [[id, note]], scope: 'research' })),
  ]
}
