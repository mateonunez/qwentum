// Years refer to the first arXiv submission. Links identify background reading for specific
// catalog records. Local outcomes and enrollment always come from the corresponding reports.
export const sources = [
  {
    id: 'sampling-coupling',
    title: 'Coupling without Communication and Drafter-Invariant Speculative Decoding',
    year: 2024,
    authors: 'Majid Daliri, Christopher Musco, Ananda Theertha Suresh',
    url: 'https://arxiv.org/abs/2408.07978',
    ids: ['P119'],
    supports: {
      en: 'Coupling two distributions determines how often paired draws agree. Shared randomness alone leaves the coupling unspecified.',
      it: 'L’accoppiamento di due distribuzioni determina quanto spesso le estrazioni coincidono. Usare lo stesso seme lascia aperta la scelta dell’accoppiamento.',
    },
    limit: {
      en: 'P119 uses the recorded sampler and changes the routing policy. The paper gives no accuracy or latency guarantee for this rule.',
      it: 'P119 usa il campionatore registrato e cambia la scelta del percorso. Lo studio non garantisce accuratezza o latenza per questa regola.',
    },
  },
  {
    id: 'oilbird',
    title: 'Oilbird: Training-Free Speculative Decoding with Keys the Verifier Already Computes',
    year: 2026,
    authors: 'Tao Jin et al.',
    url: 'https://arxiv.org/abs/2608.03839',
    ids: ['P117'],
    supports: {
      en: 'Oilbird retrieves continuations using hidden states computed during verification and combines them with text matches.',
      it: 'Oilbird cerca continuazioni usando gli stati interni calcolati durante la verifica e le combina con le corrispondenze testuali.',
    },
    limit: {
      en: 'P117 uses sign bits within one prompt. Its replay leaves Metal latency and sampling equivalence open.',
      it: 'P117 usa i bit di segno di una singola domanda. Restano da verificare la latenza su Metal e l’equivalenza del campionamento.',
    },
  },
  {
    id: 'stopping-audit',
    title: 'Early Stopping in Large Reasoning Models: A Survey and Empirical Audit of Efficiency and Reliability',
    year: 2026,
    authors: 'Quang Hung Nguyen et al.',
    url: 'https://arxiv.org/abs/2611.00166',
    ids: ['P112', 'P116', 'P118'],
    supports: {
      en: 'The audit counts verification and answer tokens and finds that reasoning can continue after a forced stop.',
      it: 'Lo studio conta verifica e risposta e rileva casi in cui il ragionamento prosegue dopo una chiusura forzata.',
    },
    limit: {
      en: 'The audit tests neither Qwen4 row restoration nor our susceptibility score.',
      it: 'Lo studio lascia aperti sia il ripristino della riga di Qwen4 sia il valore predittivo di χ.',
    },
  },
  {
    id: 'predictive-geometry',
    title: 'Predictive Geometry of Hidden Trajectories in Transformers',
    year: 2026,
    authors: 'Timur Mudarisov, Mikhail Burtsev, Tatiana Petrova, Radu State',
    url: 'https://arxiv.org/abs/2609.37717',
    ids: ['P113'],
    supports: {
      en: 'The authors identify directions in hidden states with different effects on model predictions.',
      it: 'Gli autori identificano direzioni negli stati nascosti che incidono in modo diverso sulle previsioni.',
    },
    limit: {
      en: 'Our fixed coordinate sample does not estimate the paper’s Fisher operator.',
      it: 'Il nostro campione di coordinate fisse non stima l’operatore di Fisher dello studio.',
    },
  },
  {
    id: 'kvshot',
    title: 'When Hidden States Drift: Can KV Caches Rescue Long-Range Speculative Decoding?',
    year: 2026,
    authors: 'Tianyu Liu et al.',
    url: 'https://arxiv.org/abs/2604.26412',
    ids: ['P114'],
    supports: {
      en: 'KV reuse improved longer draft acceptance on Qwen3-8B with limited end-to-end speed gains.',
      it: 'Su Qwen3-8B la cache KV aiuta ad accettare sequenze più lunghe, con guadagni di velocità limitati.',
    },
    limit: {
      en: 'Qwen4 needs aligned attention data, read costs and a matched text-only comparison.',
      it: 'Per Qwen4 servono dati di attenzione allineati, costi di lettura e un confronto a parità di budget con il solo testo.',
    },
  },
  {
    id: 'adapld',
    title: 'AdaPLD: Adaptive Retrieval and Reuse for Efficient Model-Free Speculative Decoding',
    year: 2026,
    authors: 'Runheng Liu, Jincheng Xie, Wen Hu, Xingchen Xiao, Heyan Huang',
    url: 'https://arxiv.org/abs/2606.05742',
    ids: ['P115'],
    supports: {
      en: 'AdaPLD combines lexical and semantic retrieval to propose continuations for verification.',
      it: 'AdaPLD unisce ricerca testuale e semantica per proporre continuazioni da verificare.',
    },
    limit: {
      en: 'Our phase switch and the incremental value of attention memory require separate controls.',
      it: 'Il cambio di fase e il contributo della memoria dell’attenzione richiedono controlli distinti.',
    },
  },
  {
    id: 'stratedit',
    title: 'StratEdit: Curing Overthinking via 0.3% Weight Edits Without RL',
    year: 2026,
    authors: 'Qihong Lin, Xinyu Xie, Huabing Yan',
    url: 'https://arxiv.org/abs/2612.04220',
    ids: ['H37'],
    supports: {
      en: 'StratEdit studies how changing weights using easy examples can shorten reasoning while leaving more time for hard problems.',
      it: 'StratEdit studia come modificare i pesi usando esempi facili per abbreviare il ragionamento e lasciare più tempo ai problemi difficili.',
    },
    limit: {
      en: 'H37 changes one Q8 stopping row. Its savings and lost answers need separate measurement on Qwen4 Compact.',
      it: 'H37 modifica una sola riga Q8 di chiusura. Risparmio e risposte perse vanno misurati separatamente su Qwen4 Compact.',
    },
  },
  {
    id: 'stopping-risk',
    title: 'When Does Learning to Stop Help? Configuring Risk-Controlled Early Exit for Reasoning-Model Services',
    year: 2026,
    authors: 'Zhe Dong, Fang Qin, Manish Shah',
    url: 'https://arxiv.org/abs/2606.30852v3',
    ids: [
      'H7.3', 'H16', 'H16.1', 'H16.2', 'H16.3', 'H16.4', 'H16.5',
      'H29', 'H31', 'H31.1', 'H31.2', 'H31.3', 'H31.4', 'H37', 'P103',
    ],
    supports: {
      en: 'The authors compare a learned stopping rule with a fixed budget. Both face the same limit on lost correct answers.',
      it: 'Gli autori confrontano una regola di arresto appresa e un budget fisso. Il limite di risposte corrette perse è identico.',
    },
    limit: {
      en: 'Protecting a few calibration examples cannot guarantee the same loss rate on new questions. Compare each answer with the baseline.',
      it: 'Proteggere alcuni esempi di calibrazione non garantisce lo stesso tasso di perdita su domande nuove. Confronta ogni risposta con il riferimento.',
    },
  },
  {
    id: 'decoding-reach',
    title: 'Steering Out of the Loop: Does Weight-Space Programming Add Reasoning Ability?',
    year: 2026,
    authors: 'Xinye Yang, Yuli Wang, Harrison Bai',
    url: 'https://arxiv.org/abs/2611.38097',
    ids: ['Original', 'H1', 'H2', 'Timer', 'H16.3', 'H31', 'H36', 'H37'],
    supports: {
      en: 'For a Qwen3.5 edit, changing decoding alone recovered most of the gain. This motivates testing what the unchanged model can already solve.',
      it: 'Su Qwen3.5, cambiare solo la decodifica ha recuperato gran parte del guadagno. Conviene verificare cosa sa già risolvere il modello originale.',
    },
    limit: {
      en: 'Count newly completed answers separately from corrected mistakes. A model can finish more often without solving harder problems.',
      it: 'Conta le nuove risposte complete separatamente dagli errori corretti. Un modello può concludere più spesso senza risolvere problemi più difficili.',
    },
  },
  {
    id: 'gpqa',
    title: 'GPQA: A Graduate-Level Google-Proof Q&A Benchmark',
    year: 2023,
    authors: 'David Rein et al.',
    url: 'https://arxiv.org/abs/2311.12022',
    ids: ['Original'],
    supports: {
      en: 'The authors describe how domain experts wrote and checked the multiple-choice questions in biology, physics and chemistry used in GPQA.',
      it: 'Gli autori descrivono come gli esperti hanno scritto e verificato le domande a scelta multipla di biologia, fisica e chimica di GPQA.',
    },
    limit: {
      en: 'Qwentum uses selected questions and local generation limits. Report each panel separately from published benchmark scores.',
      it: 'Qwentum usa domande selezionate e limiti di generazione locali. Tieni separati i risultati di ogni gruppo dai punteggi pubblicati.',
    },
  },
  {
    id: 'wsp',
    title: 'Exploring Weight-Space Programming: Capabilities, Generalization, and Limitations',
    year: 2026,
    authors: 'Junru Hu et al.',
    url: 'https://arxiv.org/abs/2611.09382',
    ids: ['H1', 'H2', 'H3', 'H8', 'H16.3', 'H23'],
    supports: {
      en: 'The authors tested targeted edits on two Qwen3.5 models. Improvements varied across tasks, motivating separate tests for each benchmark.',
      it: 'Gli autori hanno provato modifiche mirate su due modelli Qwen3.5. I miglioramenti variavano da un compito all’altro.',
    },
    limit: {
      en: 'Qwentum uses different weights and precision. Each edit needs its own comparison with Original under identical conditions.',
      it: 'Qwentum usa pesi e precisione diversi. Ogni modifica richiede un confronto con Originale nelle stesse condizioni.',
    },
  },
  {
    id: 's1',
    title: 's1: Simple test-time scaling',
    year: 2025,
    authors: 'Niklas Muennighoff et al.',
    url: 'https://arxiv.org/abs/2501.19393',
    ids: [
      'Timer', 'H7.1', 'H7-3D', 'H7.2-D66', 'H7.2', 'H7.3', 'H16', 'H16.3',
      'H25.3-E', 'H25.3-L', 'H31', 'H31.1', 'H33-Review',
    ],
    supports: {
      en: 'The researchers changed reasoning time by forcing an early end or asking the model to continue when it tried to finish.',
      it: 'I ricercatori hanno variato il tempo di ragionamento imponendo una chiusura anticipata o chiedendo al modello di continuare quando voleva concludere.',
    },
    limit: {
      en: 'A forced answer at a checkpoint can differ from what the edited model generates freely. Check the final answer too.',
      it: 'Una risposta forzata a un istante preciso può differire da quella prodotta liberamente dal modello modificato. Controlla anche la risposta finale.',
    },
  },
  {
    id: 'alphaedit',
    title: 'AlphaEdit: Null-Space Constrained Knowledge Editing for Language Models',
    year: 2024,
    authors: 'Junfeng Fang et al.',
    url: 'https://arxiv.org/abs/2410.02355',
    ids: ['H5.3-A', 'H5.3-B', 'H5.3-C', 'H16.2'],
    supports: {
      en: 'AlphaEdit projects an edit away from selected directions to preserve previously learned knowledge. Qwentum applies related geometry to early reasoning states.',
      it: 'AlphaEdit rimuove dalla modifica alcune direzioni per preservare conoscenze apprese. Qwentum applica una geometria simile agli stati iniziali del ragionamento.',
    },
    limit: {
      en: 'An edit that leaves selected states unchanged before quantization can still change later decisions or affect unseen questions.',
      it: 'Una modifica che preserva alcuni stati prima della quantizzazione può comunque cambiare decisioni successive o influire su domande nuove.',
    },
  },
  {
    id: 'zeta-zeros',
    title: 'The Riemann hypothesis is true up to 3 × 10¹²',
    year: 2020,
    authors: 'Dave Platt, Tim Trudgian',
    url: 'https://arxiv.org/abs/2004.09765',
    ids: ['H4-A'],
    supports: {
      en: 'The authors verified zeta zeros up to a finite height. H4-A uses the first three positive imaginary parts as frequencies.',
      it: 'Gli autori verificano gli zeri della zeta entro un limite finito. H4-A usa le prime tre parti immaginarie positive come frequenze.',
    },
    limit: {
      en: 'This number theory result gives no reason to favor those frequencies in Qwen4. H4-B, H4-C and H4-D test alternatives.',
      it: 'Questo risultato di teoria dei numeri non dimostra vantaggi per quelle frequenze in Qwen4. H4-B, H4-C e H4-D verificano le alternative.',
    },
  },
  {
    id: 'sampling',
    title: 'Understanding the Lomb-Scargle Periodogram',
    year: 2017,
    authors: 'Jacob T. VanderPlas',
    url: 'https://arxiv.org/abs/1703.09824',
    ids: ['H4-A', 'H4-B', 'H4-C', 'H4-D', 'H5-315', 'H12', 'H12-S', 'H17'],
    supports: {
      en: 'This methods guide explains how the timing of observations can create misleading peaks when searching for periodic signals.',
      it: 'Questa guida spiega come la scelta degli istanti di osservazione possa generare picchi ingannevoli nella ricerca di segnali periodici.',
    },
    limit: {
      en: 'Qwentum uses its own frequency fits. A peak on six traces needs a check on new questions and against shuffled data.',
      it: 'Qwentum stima le frequenze con metodi propri. Un picco su sei tracce richiede controlli su domande nuove e dati rimescolati.',
    },
  },
  {
    id: 'option-bias',
    title: 'One Bias Score, Two Factors: How Mitigations Affect Option Bias in Multiple-Choice Evaluation',
    year: 2026,
    authors: 'Hyunjong Ok, Minjae Park, Jaeho Lee',
    url: 'https://arxiv.org/abs/2610.20993',
    ids: ['H33.1', 'H33-Top2', 'H34', 'H34.1', 'H34-Control'],
    supports: {
      en: 'Changing the order can flip answers. The study distinguishes how often choices change from how strongly a model favors certain positions.',
      it: 'Cambiare ordine può cambiare la risposta. Lo studio distingue la frequenza dei cambiamenti dalla preferenza del modello per certe posizioni.',
    },
    limit: {
      en: 'Agreement across orders can still mean repeating a mistake. Check correctness after mapping each option back to its original meaning.',
      it: 'Il modello può ripetere lo stesso errore in ordini diversi. Verifica la correttezza dopo aver ricondotto ogni opzione al contenuto originale.',
    },
  },
  {
    id: 'circular-reasoning',
    title: 'Circular Reasoning: Understanding Self-Reinforcing Loops in Large Reasoning Models',
    year: 2026,
    authors: 'Zenghao Duan et al.',
    url: 'https://arxiv.org/abs/2601.05693',
    ids: ['H10', 'H11', 'H21.1', 'H36'],
    supports: {
      en: 'The authors found cases where a model repeats an idea before repeating the same words. This motivates checking more than repeated text.',
      it: 'Gli autori hanno osservato casi in cui il modello ripete un concetto prima delle stesse parole. Conviene controllare anche altri segnali.',
    },
    limit: {
      en: 'A repeated pattern can also reflect useful verification. Test whether intervening preserves correct answers and reduces unfinished ones.',
      it: 'Una ripetizione può anche indicare una verifica utile. Misura se intervenire preserva le risposte corrette e riduce quelle incomplete.',
    },
  },
  {
    id: 'moe-routing',
    title: 'Routes of Reasoning: Reading and Reshaping Test-Time Compute in MoE Models',
    year: 2026,
    authors: 'Shengjie Wang, Mohsen Fayyaz, Nanyun Peng',
    url: 'https://arxiv.org/abs/2611.05919',
    ids: ['H20', 'H20.1'],
    supports: {
      en: 'Scores used to select experts helped the authors distinguish reasoning behaviors such as planning and checking an answer.',
      it: 'I punteggi usati per selezionare gli esperti hanno aiutato gli autori a distinguere attività come pianificare e verificare una risposta.',
    },
    limit: {
      en: 'This association leaves the benefit of swapping two experts open. Qwentum needs the actual router input to test this.',
      it: 'Questa associazione non dimostra che scambiare due esperti sia utile. Per verificarlo serve l’ingresso effettivo del selettore degli esperti.',
    },
  },
  {
    id: 'sweet',
    title: 'SWEET: Mitigating Spurious Feature Reliance in LLM Reasoning via Weight Editing',
    year: 2026,
    authors: 'Zhizhang Fu et al.',
    url: 'https://arxiv.org/abs/2611.10974',
    ids: ['H35'],
    supports: {
      en: 'SWEET compares a problem with altered versions to identify internal signals linked to distractions. Weight edits then weaken their influence.',
      it: 'SWEET confronta varianti dello stesso problema per identificare segnali interni legati a distrazioni. Poi ne attenua l’effetto modificando i pesi.',
    },
    limit: {
      en: 'H35 needs paired internal measurements and a compatible matrix. A change in the final answer alone cannot identify the responsible features.',
      it: 'H35 richiede misure interne appaiate e una matrice compatibile. Il solo cambiamento della risposta finale non identifica le caratteristiche responsabili.',
    },
  },
  {
    id: 'speculative-decoding',
    title: 'Fast Inference from Transformers via Speculative Decoding',
    year: 2022,
    authors: 'Yaniv Leviathan, Matan Kalman, Yossi Matias',
    url: 'https://arxiv.org/abs/2211.17192',
    ids: ['R75', 'R104', 'P091', 'P098', 'P099', 'P100'],
    supports: {
      en: 'A cheaper model proposes tokens. The target model checks several together, preserving its sampling distribution under the paper’s verification rule.',
      it: 'Un modello più economico propone token. Il modello principale ne controlla diversi insieme, preservando la distribuzione con la regola di verifica pubblicata.',
    },
    limit: {
      en: 'Fewer simulated rounds can still cost more time. Measure proposal, verification and rollback costs on the target hardware.',
      it: 'Meno passaggi simulati possono comunque richiedere più tempo. Misura sul dispositivo il costo delle proposte, delle verifiche e dei ripristini.',
    },
  },
  {
    id: 'weightcode',
    title: 'WeightCode: Installing New Capabilities into Neural Networks via Weight-Space Programming',
    year: 2026,
    authors: 'Bo Li et al.',
    url: 'https://arxiv.org/abs/2611.25476',
    ids: ['P102'],
    supports: {
      en: 'WeightCode uses a frozen language model to write programs that change network weights. The edited network then runs independently.',
      it: 'WeightCode usa un modello linguistico a pesi fissi per scrivere programmi che modificano altre reti. La rete modificata funziona poi autonomamente.',
    },
    limit: {
      en: 'P102 proposes combining two stopping rows. Whether the resulting row preserves correct answers requires a separate test.',
      it: 'P102 propone di combinare due righe di chiusura. Serve una prova dedicata per capire se la nuova riga preserva le risposte corrette.',
    },
  },
  {
    id: 'tuned-lens',
    title: 'Eliciting Latent Predictions from Transformers with the Tuned Lens',
    year: 2023,
    authors: 'Nora Belrose et al.',
    url: 'https://arxiv.org/abs/2303.08112',
    ids: ['P104', 'P107', 'P111'],
    supports: {
      en: 'The researchers train a separate readout at each layer to follow how predictions change inside a frozen model.',
      it: 'I ricercatori addestrano un lettore per ogni strato per seguire come cambiano le previsioni all’interno di un modello a pesi fissi.',
    },
    limit: {
      en: 'Qwentum asks whether a rival answer can be recovered across reasoning steps. Reading predictions across layers addresses a different question.',
      it: 'Qwentum cerca di recuperare una risposta alternativa tra passi di ragionamento. Leggere le previsioni tra strati risponde a una domanda diversa.',
    },
  },
  {
    id: 'square-root',
    title: 'On Quantum Detection and the Square-Root Measurement',
    year: 2000,
    authors: 'Yonina C. Eldar, G. David Forney Jr.',
    url: 'https://arxiv.org/abs/quant-ph/0005132',
    ids: ['P011', 'P014', 'P019'],
    supports: {
      en: 'The authors study how to distinguish quantum states that overlap. The geometric construction inspires a way to compare candidate tokens.',
      it: 'Gli autori studiano come distinguere stati quantistici che si sovrappongono. La costruzione geometrica suggerisce un modo per confrontare token candidati.',
    },
    limit: {
      en: 'Qwentum uses classical vector operations. The quantum detection result establishes neither better token prediction nor a speedup here.',
      it: 'Qwentum usa operazioni classiche su vettori. Il risultato quantistico non dimostra maggiore precisione nella previsione dei token o vantaggi di velocità.',
    },
  },
]
