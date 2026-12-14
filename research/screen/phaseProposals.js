import report from './phase-memory-v1.json' with { type: 'json' }
import { summary } from './phaseMemory.js'

const { short, long } = report.close
const all = summary(report.all)
const cut = summary(report.capped)
const half = summary(report.capped, 0.5)
const worst = Math.min(...report.capped.map((g) =>
  summary(report.capped.filter((row) => row.group !== g.group)).upperPct))
const pct = (n, it) => (it ? n.toFixed(2).replace('.', ',') : n.toFixed(2)) + '%'

export const phaseTrials = [
  {
    id: 'P112',
    parents: ['H37', 'H25.3-E', 'H16.3'],
    reference: 'H37',
    needs: 'runtime',
    goal: 'quality',
    verdict: 'hold',
    title: ['Ripristino dopo la prima chiusura', 'Restore the row after the first close'],
    formula: 'w(t) = w₀ + 𝟙[no CLOSE in current turn before t] · Δw',
    how: [
      'Usa la riga CLOSE di H37 fino alla prima chiusura di ogni turno, poi ripristina la riga originale. Mantieni intatti i token già emessi.',
      'Use H37’s CLOSE row until the first close of each turn, then restore the original row. Keep every emitted token unchanged.',
    ],
    control: [
      'H37 permanente, Original e H37 con il secondo CLOSE vietato. Stesso prefisso fino alla prima chiusura fra le versioni di H37, stessi limiti e parser.',
      'Permanent H37, Original and H37 with repeat CLOSE masked. Match the first-close prefix across H37 conditions, limits and parser.',
    ],
    prediction: [
      'Prima verificare due recuperi di formato su domande nuove. Per qualificare la qualità servono almeno due errori espliciti corretti, zero perdite e al massimo il 10% di tempo attivo extra, cambio incluso.',
      'First check for two format recoveries on fresh questions. Quality qualification requires at least two explicit wrong-to-correct fixes, zero losses and at most 10% extra active time including switching.',
    ],
    test: [
      'Scarta se si perde una soluzione, il semplice divieto pareggia a costo minore o il vantaggio dipende da una domanda. Con pochi casi resta in attesa.',
      'Drop if a solution is lost, the cheaper mask ties or one question explains the benefit. Hold if too few events occur.',
    ],
    finding: [
      `Doppie chiusure fra i formati invalidi delle versioni disponibili in Bench, Breve ${short.repeated}/${short.invalid}, Esteso ${long.repeated}/${long.invalid}. A pari durata del ragionamento diverge un solo gruppo su ${long.shared} nell’Esteso, E91. Ripristino mai eseguito.`,
      `Repeated closes among invalid outputs of available Bench variants, Short ${short.repeated}/${short.invalid}, Long ${long.repeated}/${long.invalid}. At equal reasoning length only one of ${long.shared} Long groups diverges, E91. Restoration has never run.`,
    ],
    reopen: [
      'Prima osservare chiusure ripetute su nuovi turni e verificare il cambio di riga per sessione. Bench v3 accetta solo righe statiche.',
      'First observe repeated closes on fresh turns and verify session-local row switching. Bench v3 accepts static rows only.',
    ],
    source: 'https://arxiv.org/abs/2611.00166',
  },
  {
    id: 'P113',
    parents: ['P086', 'R76', 'R104'],
    reference: 'Original',
    needs: 'prefix',
    goal: 'exact',
    verdict: 'drop',
    title: ['Spareggio geometrico a 64 coordinate', 'A 64-coordinate suffix tie-break'],
    formula: 'zₜ = unit(hₜ[16 + 32k])   ·   k = 0…63   ·   score(j) = zₜᵀzⱼ',
    how: [
      'Per suffissi di almeno tre token, scegli fra i precedenti più lunghi quello con stato più simile. Copia al massimo quattro token già osservati e verifica il prefisso esatto.',
      'For suffixes of at least three tokens, break longest-match ties by state similarity. Copy up to four previously seen tokens and verify the exact prefix.',
    ],
    control: [
      'Stessi suffissi, stessa finestra e stesso costo. Scegli il precedente più recente nei pareggi. Conta anche estrazione, ricerca, verifica e ripristino.',
      'Same suffixes, window and price. Pick the most recent tie. Charge extraction, search, verification and rollback.',
    ],
    prediction: [
      'Superare il testo nei passi netti sia sulle sei tracce sia sui prefissi H37, anche togliendo una domanda per volta. Preservare la sequenza.',
      'Beat text on net steps on both the six traces and the H37 prefixes, including every one-question exclusion. Preserve the sequence.',
    ],
    test: [
      'Scarta se anche a lettura gratuita il vantaggio netto è nullo o negativo in uno dei due gruppi.',
      'Drop if either set fails to show a positive net gain even with free feature access.',
    ],
    finding: [
      `Al prezzo di un passo per verifica, ${all.compact} passi netti contro ${all.text} del testo. Sui prefissi H37, ${cut.compact} contro ${cut.text}. Questa proiezione campiona coordinate fisse.`,
      `At one step per check, ${all.compact} net steps versus ${all.text} for text. On H37 prefixes, ${cut.compact} versus ${cut.text}. This projection samples fixed coordinates.`,
    ],
    reopen: [
      'Riaprire con una nuova revisione solo se cambia il meccanismo di selezione o il costo misurato.',
      'Reopen with a new revision only if the selection mechanism or measured cost changes.',
    ],
    source: 'https://arxiv.org/abs/2609.37717',
  },
  {
    id: 'P114',
    parents: ['P113.v1', 'R104'],
    reference: 'Original',
    needs: 'layers',
    goal: 'exact',
    verdict: 'hold',
    title: ['Memoria dell’attenzione per scegliere il seguito', 'Attention memory for continuation selection'],
    formula: 'J = {suffix, 3 nearest}   ·   mₜ = Σⱼ∈J softmax(qₜᵀkⱼ₊₁ / √d)ⱼ vⱼ₊₁',
    how: [
      'Fra il miglior suffisso e altri tre precedenti dello stesso token scelti in 64D, usa chiavi e valori già in cache per scegliere un seguito o astenerti. Verifica fino a quattro token.',
      'From the strongest suffix and three other same-token visits selected in 64D, use cached keys and values to choose a continuation or abstain. Verify up to four tokens.',
    ],
    control: [
      'Quattro suffissi testuali, sola geometria, sole chiavi e valori scambiati fra posizioni passate. Stessa finestra e soglie congelate.',
      'Four text suffixes, geometry alone, keys alone and values shuffled across past positions. Same window and frozen thresholds.',
    ],
    prediction: [
      'Preservare la sequenza e ridurre il tempo attivo di almeno il 10% rispetto sia al testo sia a Original su dati nuovi, includendo letture KV e ripristino.',
      'Match the sequence and cut active time by at least 10% against both text and Original on fresh data including KV reads and rollback.',
    ],
    test: [
      'Scarta se la cache disallineata pareggia, cambia un token o il costo supera il margine disponibile. Dati KV assenti significano prova in attesa.',
      'Drop if misaligned memory ties, any token changes or costs consume the headroom. Missing KV data means pending.',
    ],
    finding: [
      `Sulle sei tracce il massimo ideale è ${all.ceiling} passi contro ${all.lexical} con quattro precedenti testuali. I valori KV mancano. Il massimo usa il futuro noto.`,
      `Across six traces the ideal maximum is ${all.ceiling} steps versus ${all.lexical} with four text donors. KV values are unavailable. The maximum uses hindsight.`,
    ],
    reopen: [
      'Prima misurare il costo di lettura di chiavi e valori allineati e della verifica con ripristino su nuovi gruppi di sviluppo.',
      'First measure aligned key/value access and verification with rollback on fresh development groups.',
    ],
    source: 'https://arxiv.org/abs/2604.26412',
  },
  {
    id: 'P115',
    parents: ['P112.v1', 'P114.v1', 'H37'],
    reference: 'H37',
    needs: 'runtime',
    goal: 'exact',
    verdict: 'hold',
    title: ['Memoria compressa durante il ragionamento', 'Compressed memory during reasoning'],
    formula: 'draftₜ = 𝟙[before CLOSE] · P114   ·   Δwₜ = 𝟙[before CLOSE] · Δw₃₇',
    how: [
      'Combina il ripristino di P112 con il selettore 64D e KV di P114. Verifica ogni blocco, ferma le proposte al primo CLOSE e prosegui con la riga originale fino al turno successivo.',
      'Combine P112 restoration with the 64D and KV selector in P114. Verify each block, stop drafting at first CLOSE and use the original row until the next turn.',
    ],
    control: [
      'Incrocia H37 permanente e P112 con generazione seriale, copia testuale e P114. Verifica identità rispetto alla versione seriale della stessa politica. Misura la qualità rispetto a H37 e Original.',
      'Cross permanent H37 and P112 with serial decoding, text copying and P114. Require identity to the same policy run serially. Measure quality versus H37 and Original.',
    ],
    prediction: [
      'Massimo quattro token. A parità di fase e sequenza, almeno il 10% di tempo in meno rispetto a testo e seriale, nessuna perdita e vantaggio stabile togliendo una domanda per volta.',
      'At most four tokens. At identical phase and sequence, cut time by at least 10% against text and serial decoding, with zero losses and a gain robust to each question exclusion.',
    ],
    test: [
      'Niente Bench se il limite ideale scende sotto il 10% togliendo una domanda, se manca una capacità o se una variante più semplice pareggia a costo minore.',
      'Hold out of Bench if removing one question lowers the ideal bound below 10%, any capability is missing or a simpler variant ties at lower cost.',
    ],
    finding: [
      `Cinque prefissi H37. Risparmio ideale sul testo ${pct(cut.upperPct, true)}, minimo ${pct(worst, true)} togliendo una traccia. A metà prezzo il massimo è ${pct(half.upperPct, true)}. Nessuna cache o risposta simulata dopo CLOSE.`,
      `Five H37 prefixes. Ideal saving over text ${pct(cut.upperPct)}, minimum ${pct(worst)} after one exclusion. At half price the bound is ${pct(half.upperPct)}. No cache or post-CLOSE answer was simulated.`,
    ],
    reopen: [
      'Richiede P112 e P114 verificate separatamente, costo reale per blocco e nuovi esempi. La sesta traccia resta aperta dopo 512 token.',
      'Requires separate P112 and P114 evidence, measured block cost and fresh groups. Trace six remains open through 512 tokens.',
    ],
    source: 'https://arxiv.org/abs/2606.05742',
  },
].map((p) => ({
  ...p,
  kind: 'future',
  revision: p.id + '.v1',
  target: 'gpqa',
  family: report.family,
  split: report.split,
  fit: [],
  supported: false,
  implementation: report.implementation,
  archive: report.archive,
  path: 'research/screen/PHASE-MEMORY.md',
}))
