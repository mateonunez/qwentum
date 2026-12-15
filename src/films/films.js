// Editorial metadata only. A film never changes a record, a score or a decision.
export const films = [
  {
    slug: 'residual-horizon',
    refs: ['P117.v1'],
    title: ['Residual Horizon', 'Residual Horizon'],
    scope: ['Dopo P117 · Replay esplorativo', 'After P117 · Exploratory replay'],
    frames: 3919,
    question: ['Possiamo indovinare il secondo token anche quando sbagliamo il primo?', 'Can we predict the second token even when we miss the first?'],
    finding: [
      'P117 propone blocchi di quattro token. Qui ne studiamo due. Cambiando seme sulle stesse sei domande, lo stato interno indovina 7 coppie su 554, il testo nessuna. Il 3,38% indica la copertura massima a posteriori.',
      'P117 drafts four tokens. Here we study two. With two more seeds on the same six questions, the state matches 7 of 554 pairs and text matches none. The 3.38% coverage ceiling uses hindsight.',
    ],
    next: ['Su domande nuove, prevedere due token dal residuo fa risparmiare tempo anche contando la verifica?', 'Does the residual help predict two tokens on new questions once we count verification time?'],
    chapters: [
      [0, 'Quanto futuro c’è in un token?', 'How far ahead can we see?'],
      [240, 'Due frasi, lo stesso token', 'Two sentences, one token'],
      [518, 'Indovinare il secondo passo', 'Predicting the second step'],
      [839, 'La proiezione sui pesi', 'Projecting onto a weight vector'],
      [1220, 'Il residuo', 'The residual'],
      [1517, 'Come scegliamo il precedente', 'Finding a match'],
      [2050, 'Il replay su 657 posizioni', 'Replay on 657 positions'],
      [2481, 'Lo stato intero e il residuo', 'Full state and residual'],
      [2854, 'Cambiare il seme', 'Changing the seed'],
      [3220, 'Il limite del 3,38%', 'The 3.38% ceiling'],
      [3618, 'La prova che manca', 'The missing test'],
    ],
  },
  {
    slug: 'first-agreement',
    refs: ['P118.v1'],
    title: ['Tre risposte. Un errore?', 'Three answers. One mistake?'],
    scope: ['Dopo P118 · Replay esplorativo', 'After P118 · Exploratory replay'],
    frames: 2041,
    question: ['Se tre risposte coincidono, possiamo smettere di ragionare?', 'If three answers agree, is it safe to stop reasoning?'],
    finding: [
      'Su sei domande, le tre continuazioni concordano in 20 punti su 35. In 10 di quei 20 casi concordano su un errore. Fermarsi al primo accordo è una regola distinta da P118.',
      'Across six questions, all three continuations agree at 20 of 35 checkpoints. In 10 of those 20 they agree on a wrong answer. Stopping at first agreement is a separate rule from P118.',
    ],
    next: ['Possiamo prevedere quando continuare correggerà un errore?', 'Can we tell when more reasoning will correct a mistake?'],
    chapters: [
      [0, 'Tre risposte. Un errore?', 'Three answers. One mistake?'],
      [266, 'Tre continuazioni per punto', 'Three branches per checkpoint'],
      [608, 'Accordo e correttezza', 'Agreement and correctness'],
      [887, 'D5, da 128 a 512 token', 'D5, from 128 to 512 tokens'],
      [1393, 'Fermarsi al primo accordo', 'Stopping at first agreement'],
      [1723, 'Quando conviene aspettare?', 'When should we wait?'],
    ],
  },
  {
    slug: 'one-point',
    refs: ['H37', 'H16.3'],
    title: ['Il prezzo di un punto', 'The cost of one point'],
    scope: ['GPQA Esteso · Confronto registrato', 'GPQA Long · Recorded comparison'],
    frames: 2326,
    question: ['Quanto costa una risposta corretta in più?', 'What does one extra correct answer cost?'],
    finding: [
      'H37 risolve 6 domande su 20, H16.3 ne risolve 5. Una correzione e un recupero compensano una perdita. E33 pesa per +3.202 token di ragionamento, le altre 19 insieme per −728. Il totale include tutte le domande.',
      'H37 solves 6 out of 20 questions and H16.3 solves 5. One fix and one recovery outweigh one loss. E33 adds 3,202 reasoning tokens and the other 19 save 728 combined. Every question counts.',
    ],
    next: ['Su domande nuove possiamo evitare di esaurire i token senza perdere risposte corrette?', 'Can we avoid hitting the limit on new questions while preserving every correct answer?'],
    chapters: [
      [0, 'Il prezzo di un punto', 'The cost of one point'],
      [291, 'Le stesse 20 domande', 'The same 20 questions'],
      [665, 'Correzione, recupero, perdita', 'Fix, recovery, loss'],
      [1104, 'I token di ragionamento', 'Reasoning tokens'],
      [1449, 'Quanto pesa E33?', 'How much does E33 matter?'],
      [1912, 'La verifica su domande nuove', 'Testing on new questions'],
    ],
    comparison: ['long', 'H16.3', 'reasoning', 'E33'],
  },
]

export const fps = 30
export const filmUrl = (film, lang) => '#hypotheses/video-' + film.slug + '/' + lang
export const filmForPage = (page) => films.find((film) => page === 'video-' + film.slug)
export const recordId = (ref) => ref.replace(/\.v\d+$/, '')
export const filmsFor = (record) =>
  films.filter((film) => film.refs.includes(record.screen?.revision ?? record.id))

export function timecode(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

export function chapterIndex(film, seconds) {
  return film.chapters.findLastIndex(([frame]) => frame <= seconds * fps + 0.001)
}
