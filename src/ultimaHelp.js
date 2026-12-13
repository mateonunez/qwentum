import { researchFamilies } from './shortFamilies.js'
import { temporalPlans } from './temporalGpqa.js'
import { families } from './unifiedGroups.js'
import { extensionMethods, queueVersions } from './shortExtension.js'

export function hypothesisHelp(t) {
  const hints = extensionMethods(t)
  for (const plan of temporalPlans) {
    for (const name of plan.arms) hints[name] = t(...plan.info[name].help)
  }
  for (const group of [...families(t), ...researchFamilies(t)]) {
    for (const [name, description] of group.items) {
      hints[name] = description
    }
  }
  for (const k of ['A', 'B', 'C', 'D']) {
    const key = 'H4-' + k
    hints[key] += t(
      '. Tre frequenze modellano il segnale di chiusura prima di fissare i pesi.',
      '. Three frequencies shape the stop signal before the weights are frozen.',
    )
  }
  for (const k of ['A', 'B', 'C']) {
    const key = 'H5.3-' + k
    hints[key] += t(
      '. Rimuove dalla direzione le componenti dei passi 0–16 e del passo finale di Diamond 66, poi applica il fattore indicato.',
      '. Removes components along steps 0–16 and the last Diamond 66 state before applying the stated multiplier.',
    )
    const cell = 'H24-' + k
    hints[cell] += t(
      '. Tiene fissa la chiusura di H7.3. H23 completa il confronto con − / −.',
      '. Keeps the H7.3 closing row fixed. H23 supplies the − / − case.',
    )
  }
  return {
    ...hints,
    ...Object.fromEntries(queueVersions.map(({ name, info }) => [name, t(...info.help)])),
    '347°': t(
      'Combina due colonne dello strato 39 con fase di 347°. La riga che chiude il ragionamento resta invariata.',
      'Mixes two columns of layer 39 at a phase of 347°. The row that ends reasoning stays unchanged.',
    ),
    Min: t(
      'La modifica più piccola che soddisfa i vincoli di chiusura su Diamond 66. È il centro delle due direzioni di H5.',
      'The smallest edit satisfying the stop constraints on Diamond 66. It sits between the two H5 directions.',
    ),
    Selective: t(
      'Combina i vettori di chiusura e apertura per modulare il momento in cui finisce il ragionamento.',
      'Combines the closing and opening vectors to shift when reasoning ends.',
    ),
    Timer: t(
      'Accetta la proposta di chiusura di H2 se arriva prima del token 200 e al più tardi insieme a H1. Altrimenti segue H1.',
      'Accepts H2’s stop if it comes before token 200 and no later than H1’s. Otherwise follows H1.',
    ),
    H1: t(
      'Rafforza il segnale di chiusura del ragionamento sottraendo parte del segnale di apertura.',
      'Strengthens the reasoning stop signal and subtracts part of the opening signal.',
    ),
    H2: t(
      'Amplifica il vettore di chiusura fino alla stessa lunghezza di H1, mantenendo la direzione originale.',
      'Scales the stop vector to the same length as H1 while keeping its original direction.',
    ),
    'H5-3D': t(
      'Cerca un’onda di periodo 315 token nei segnali di apertura, chiusura e fine messaggio. La usa per modificare la chiusura.',
      'Uses a 315-token wave in the opening, closing and message-end signals to adjust when reasoning stops.',
    ),
    'H5-315': t(
      'Usa un’onda di periodo 315 token sugli stati interni completi di Diamond 66 per modificare la chiusura. Il periodo non impone quando fermarsi.',
      'Uses a 315-token wave across the full internal states of Diamond 66 to edit the stop signal. The period sets no time limit.',
    ),
    'H5-Mirror': t(
      'Inverte la componente spettrale di H5-315 rispetto a Min, senza proteggere i primi passi.',
      'Reflects the spectral part of H5-315 around Min without protecting the early steps.',
    ),
    'H6-A': t(
      'Sposta la chiusura lungo la differenza tra gli stati medi delle risposte corrette ed errate.',
      'Moves the stop signal along the difference between average states for correct and incorrect answers.',
    ),
    'H6-B': t(
      'Usa il discriminante di Fisher per separare risposte corrette ed errate tenendo conto della variabilità degli stati.',
      'Uses Fisher’s discriminant to separate correct and incorrect answers while accounting for variation within each group.',
    ),
    'H7.1': t(
      'Combina H1 e H5-Mirror per controllare la chiusura in due punti scelti su E23 ed E26.',
      'Combines H1 and H5-Mirror to control stopping at two checkpoints on E23 and E26.',
    ),
    'H7-3D': t(
      'Aggiunge Min alle direzioni di H1 e H5-Mirror e calibra la chiusura sulle 14 domande da E13 a E26.',
      'Adds Min to the H1 and H5-Mirror directions and fits the stop signal on the 14 questions from E13 to E26.',
    ),
    'H7.2-D66': t(
      'Su Diamond 66 impone un margine negativo ai primi 134 passi e positivo al passo 134, partendo da zero.',
      'On Diamond 66, targets a negative stop margin at steps 0–133 and a positive one at step 134.',
    ),
    'H7.2': t(
      'Impara dove fermarsi da risposte ottenute forzando la chiusura. I passi intermedi restano liberi.',
      'Learns where to stop from forced answers at sampled checkpoints. Intermediate steps remain unconstrained.',
    ),
    'H7.3': t(
      'Protegge ogni passo prima del primo punto corretto osservato. Centra 6/6 tempi in calibrazione e 0/6 escludendo una domanda alla volta.',
      'Protects every step before the first observed correct checkpoint. Matches 6/6 stop times in calibration and 0/6 with one question held out.',
    ),
    H8: t(
      'Modifica una colonna negli strati 38 e 39, mantenendo la riga di chiusura originale.',
      'Edits one column in each of layers 38 and 39 while keeping the original closing row.',
    ),
    H9: t(
      'Prova una correzione di H6-B su E1–E4. Se la verifica fallisce, usa i pesi originali.',
      'Checks one adjustment to H6-B on E1–E4. If it fails the check, it uses the original weights.',
    ),
    H10: t(
      'Alla prima proposta di H2, passa a H2 se la correlazione ρ raggiunge 0,5. Altrimenti usa H1, anche quando manca la storia necessaria.',
      'At the first H2 proposal, choose H2 if correlation ρ reaches 0.5. Otherwise use H1, including when history is too short.',
    ),
    H11: t(
      'Confronta gli stati in cui il segnale di chiusura si ripete di più e di meno. Verifica se la differenza aiuta a fermarsi.',
      'Compares states where the stop signal repeats most and least. Tests whether that difference helps decide when to stop.',
    ),
    H12: t(
      'Cerca fra 360 fasi nel piano spettrale a 44 token la direzione più vicina a H6-B.',
      'Searches 360 phases in the 44-token spectral plane for the direction closest to H6-B.',
    ),
    'H12-S': t(
      'Ripete H12 a 44 token dopo aver mescolato gli stati di ogni domanda. Serve a capire quanto conti il loro ordine.',
      'Repeats H12 at 44 tokens after shuffling the states within each question to test whether their order matters.',
    ),
    'H12-R': t(
      'Ripete la ricerca di H12 in un piano casuale, con la stessa intensità di modifica prima della quantizzazione.',
      'Repeats the H12 search in a random plane with the same edit strength before quantization.',
    ),
    H16: t(
      'Fra 72 combinazioni di punti corretti in calibrazione, sceglie la modifica Q8 più piccola che conserva le prime chiusure previste.',
      'Of 72 combinations of correct calibration checkpoints, picks the smallest Q8 edit that preserves the target first stops.',
    ),
    H17: t(
      'Media la potenza delle sei traiettorie prima di scegliere il periodo. Il picco è a 95 token, contro i 44 di H12.',
      'Averages power across six traces before choosing a period. The peak is at 95 tokens, compared with 44 for H12.',
    ),
    'H18+': t(
      'Ruota di 90° la proiezione della direzione di Fisher nel piano a 44 token. H18− prova il verso opposto.',
      'Rotates the projected Fisher direction by 90° in the 44-token plane. H18− tests the opposite orientation.',
    ),
    'H18-': t(
      'Usa il verso opposto a H18+ nel medesimo piano a 44 token, a parità di intensità iniziale.',
      'Reverses H18+ in the same 44-token plane, with the same initial edit strength.',
    ),
    'H18-R': t(
      'Ripete la rotazione in un piano casuale per verificare quanto conta scegliere il piano spettrale.',
      'Repeats the rotation in a random plane to check whether the spectral plane matters.',
    ),
    H19: t(
      'Sottrae il contributo stimato del token precedente. Con almeno cinque occorrenze il picco si sposta a 99 token.',
      'Subtracts the estimated effect of the preceding token. With at least five occurrences the peak shifts to 99 tokens.',
    ),
    H23: t(
      'Combina gli strati di H8 e la chiusura di H7.3 per misurare se i due interventi si sommano. È anche il caso − / − di H24.',
      'Combines the H8 layers and H7.3 stop row to test whether their effects add up. Also the − / − case for H24.',
    ),
  }
}

export function metricHelp(t) {
  return {
    version: t(
      'Ogni riga è una configurazione dello stesso modello. Passa sul nome per conoscere la modifica.',
      'Each row is a configuration of the same model. Hover or focus its name to see the edit.',
    ),
    graded: t(
      'Generazioni già valutate, comprese quelle della lane ancora in corso.',
      'Graded generations, including those from an unfinished panel.',
    ),
    correct: t(
      'Risposte valide e corrette sul totale confrontato. Anche limiti ed errori di formato contano nel denominatore.',
      'Correct, valid answers out of all compared questions. Limits and format errors count in the denominator.',
    ),
    efficiency: t(
      'Risparmio rispetto all’originale. Tempo attivo 50%, ragionamento 25%, token totali 25%. A parità di qualità vince il valore più alto.',
      'Savings vs Original. Active time 50%, reasoning 25%, total tokens 25%. Higher wins when quality is tied.',
    ),
    accuracy: t(
      'Percentuale di risposte corrette sulle domande confrontate, incluse quelle senza risposta valida.',
      'Percentage correct on compared questions, including those without a valid answer.',
    ),
    wrong: t(
      'Il modello ha restituito una sola lettera valida, ma diversa dalla soluzione.',
      'The model returned one valid answer letter that did not match the key.',
    ),
    unfinished: t(
      'Il ragionamento non si è chiuso entro il budget disponibile.',
      'Reasoning did not close within the available token budget.',
    ),
    invalid: t(
      'La risposta non rispetta il formato. Può contenere più chiusure, una fine mancante o una lettera ambigua.',
      'Invalid answer format. Possible causes include multiple stops, a missing end token or an ambiguous letter.',
    ),
    pending: t(
      'La risposta non è ancora valutata e non incide sui risultati.',
      'This answer has not been graded yet and does not affect scores.',
    ),
    pairs: t(
      'Domande valutate sia per la variante sia per il riferimento scelto. Solo queste contribuiscono alle variazioni.',
      'Questions graded for both this version and the selected reference. Only these contribute to deltas.',
    ),
    gains: t(
      'Domande diventate corrette rispetto al riferimento, anche dopo una risposta incompleta o non valida.',
      'Answers now correct that the reference got wrong or failed to return in a valid format.',
    ),
    losses: t(
      'Domande corrette per il riferimento e ora errate, incomplete o non valide. La classifica dà priorità alle perdite rispetto all’originale.',
      'Previously correct answers now wrong, incomplete or invalid. Ranking prioritizes losses against Original.',
    ),
    reasoning: t(
      'Token generati prima della prima chiusura del ragionamento. Se manca, si conta tutta la sequenza prima della fine.',
      'Tokens generated before the first reasoning stop. If none appears, all tokens before the end are counted.',
    ),
    tokens: t(
      'Tutti i token generati, inclusi ragionamento, risposta e token finali. Il prompt è escluso.',
      'All generated tokens, including reasoning, answer and end tokens. Excludes the prompt.',
    ),
    ms: t(
      'Tempo di lavoro del motore, inclusa la lettura dei punteggi. Esclude le pause programmate e il monitoraggio.',
      'Engine work time, including score readback. Excludes scheduled rest and monitoring.',
    ),
    pause: t(
      'Pause introdotte per rispettare il limite di attività. Non incidono sulla classifica.',
      'Scheduled rest to meet the duty target. It does not affect ranking.',
    ),
    throughput: t('Token generati divisi per i secondi di lavoro attivo, incluse le verifiche conteggiate.', 'Generated tokens divided by active seconds, including charged checks.'),
    ttft: t('Tempo attivo prima del primo token generato.', 'Active time until the first generated token.'),
    fixes: t('Risposte esplicitamente errate nel riferimento e ora corrette.', 'Explicit wrong answers in the reference that are now correct.'),
    recoveries: t('Risposte prima interrotte o non valide e ora corrette.', 'Previously unfinished or invalid answers that are now correct.'),
    elapsed: t(
      'Tempo trascorso durante le richieste, incluse pause e monitoraggio. Esclude il caricamento iniziale del modello.',
      'Wall time during requests, including rest and monitoring. Excludes initial model loading.',
    ),
    delta: t(
      'Token di ragionamento della variante meno quelli dell’originale sulla stessa domanda. Un numero negativo indica un risparmio.',
      'Variant reasoning tokens minus Original on this question. Negative values mean fewer tokens.',
    ),
    answer: t(
      'Esito della risposta generata e lettera scelta. Un formato non valido non ottiene punti.',
      'Graded outcome and chosen letter. Invalid answers receive no credit.',
    ),
    different: t(
      'Almeno due versioni valutate hanno esiti o lettere diversi.',
      'At least two graded versions differ in outcome or answer letter.',
    ),
    changedReasoning: t(
      'Almeno una variante usa più o meno token di ragionamento rispetto all’originale.',
      'At least one version uses more or fewer reasoning tokens than Original.',
    ),
    gain: t(
      'Almeno una variante risponde correttamente dove l’originale non ha risposto correttamente.',
      'At least one version gets a question right that Original did not.',
    ),
    loss: t(
      'Almeno una variante perde una risposta corretta dell’originale. Ogni domanda conta una volta.',
      'At least one version loses a correct Original answer. Each question counts once.',
    ),
    all: t(
      'Mostra tutte le domande della lane selezionata, incluse quelle in corso.',
      'Shows every question in the selected panel, including work in progress.',
    ),
    shared: t(
      'Domande completate da ogni versione già classificata. Le stime usano un sottoinsieme separato.',
      'Questions completed by every ranked version. The live projection uses a separate subset.',
    ),
    ranked: t(
      'Versioni con dati comparabili su almeno una lane completa. La ricerca non cambia questo conteggio.',
      'Versions with comparable results on at least one completed panel. Search leaves this count unchanged.',
    ),
    generations: t(
      'Una valutazione per versione e domanda. Le cinque strategie H33 condividono la generazione di partenza.',
      'One decision per version and question. Five H33 policies share a base generation.',
    ),
    reference: t(
      'Il riferimento cambia le differenze, i guadagni e le perdite. Il punteggio resta calcolato rispetto all’originale.',
      'The reference changes deltas, gains and losses. Scores still use Original.',
    ),
    sharedVersions: t(
      '59 versioni su Breve, 35 su Esteso. Il confronto complessivo usa le versioni comuni.',
      '59 Short versions and 35 Long versions. Overall comparisons use shared versions.',
    ),
    preview: t(
      'Stima sulle sole domande già valutate per la variante in corso. La classifica resta fissa fino al completamento della lane.',
      'Projection on questions already graded for the active version. It joins the ranking after completing this panel.',
    ),
    rho: t(
      'ρ misura quanto il segnale si ripete. τ è la distanza in token usata per il confronto. H10 torna a H1 se la storia è insufficiente.',
      'ρ measures repetition. τ is the lag in tokens. H10 falls back to H1 if there is too little history.',
    ),
    gpu: t(
      'Utilizzo istantaneo della GPU dell’intero Mac. Un picco al 100% è possibile anche con pause.',
      'Current GPU usage for the entire Mac. Peaks at 100% are possible even with rest.',
    ),
    ram: t(
      'Memoria stimata in uso su tutto il Mac, comprese le altre app.',
      'Estimated memory used across the Mac, including other apps.',
    ),
    swap: t(
      'Memoria spostata su disco da macOS per liberare RAM.',
      'Memory macOS has moved to disk to free RAM.',
    ),
    pressure: t(
      'Pressione sulla memoria del Mac. Il livello critico ferma la prova e conserva le risposte già registrate.',
      'Mac memory pressure. A critical reading stops the run and preserves completed answers.',
    ),
    duty: t(
      'Tempo attivo sulle richieste rispetto all’obiettivo. Al 100% non ci sono pause programmate tra token.',
      'Active share of request time versus target. At 100% there is no scheduled delay between tokens.',
    ),
    rate: t(
      'Token al secondo durante le richieste, comprese le pause. Il tempo attivo in classifica le esclude.',
      'Tokens per second over requests, including rest. The active time in the ranking excludes rest.',
    ),
    work: t(
      'Tempo di lavoro accumulato dalla sessione corrente del motore.',
      'Work time accumulated in the current engine session.',
    ),
    newWrong: t(
      'Risposte diventate esplicitamente errate, senza compensarle con quelle corrette.',
      'New explicit wrong answers before offsetting them against fixes.',
    ),
    newInvalid: t(
      'Nuovi errori di formato rispetto al riferimento, anche quando il riferimento aveva raggiunto il limite.',
      'New format errors compared with the reference, including cases where it reached the token limit.',
    ),
    interaction: t(
      'Contrasto con segno tra quattro combinazioni sullo stesso prefisso. Il segno indica il verso dello scostamento dall’additività.',
      'Signed contrast across four combinations at the same prefix. Its sign indicates the direction of departure from additivity.',
    ),
  }
}
