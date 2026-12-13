import plan from '../benchmark/gpqa-final-v1.json' with { type: 'json' }
import { h33Id } from './h33Lane.js'

export const finalId = 'cf7d77037052ad26a067a926bc274a8e4b707391c55ef009ac354ffa9a5e424c'
export const finalNames = plan.arms
export const finalDecoders = finalNames.filter((n) => n !== 'H37')
export function finalFamilies(t) {
  return [
    [
      'H34.1',
      t('Simmetria ciclica', 'Cyclic symmetry'),
      t(
        'Cambia la scelta se ruotiamo i testi delle opzioni?',
        'Does rotating the options change the decision?',
      ),
      [
        [
          'H34.1',
          t(
            'Ruota i testi in quattro ordini, riporta i logit alle opzioni originali e ne fa la media. Quattro chiusure di prova al passo zero. In parità resta H16.3.',
            'Rotate the option text four ways. Map scores back and average them across four forced stops at step zero. Ties keep H16.3.',
          ),
        ],
        [
          'H34-Control',
          t(
            'Quattro letture indipendenti in ordine invariato, stesso costo in richieste.',
            'Four independent reads with the original order and the same request count.',
          ),
        ],
      ],
    ],
    [
      'H36',
      t('Ragionamento ripetitivo', 'Repetitive reasoning'),
      t(
        'Possiamo chiedere una verifica solo quando il modello sembra ripetersi?',
        'Can we check an answer only when the model seems to repeat itself?',
      ),
      [
        [
          'H36',
          t(
            'Confronta due finestre di 32 token prima della chiusura. Attiva H33.1 solo con stati simili, una sequenza ripetuta di quattro token e poca variazione dei logit A–D.',
            'Compare two 32-token windows before closing. Trigger H33.1 only with similar states, a repeated four-token sequence and little change in A–D logits.',
          ),
        ],
      ],
    ],
    [
      'H37',
      t('Chiusura statica adattata', 'Adaptive stop weights'),
      t(
        'Anticipare le chiusure stabili aiuta anche su nuove domande?',
        'Does advancing stable stops transfer to new questions?',
      ),
      [
        [
          'H37',
          t(
            'Una sola riga Q8. Anticipa due casi sempre corretti in sviluppo e protegge i prefissi difficili. Nessun controllo aggiuntivo in inferenza.',
            'One Q8 row advances two consistently correct development cases and protects difficult prefixes. No extra inference checks.',
          ),
        ],
      ],
    ],
  ].map(([id, title, question, items]) => ({ id, title, question, items, scope: 'short' }))
}

export function pendingFamilies(t) {
  return [
    [
      'H20.1',
      t('Scambio selettivo degli esperti', 'Selective expert swap'),
      t(
        'Strato 38. Il prefisso di sviluppo coincide, ma il file di routing è vuoto. Mancano l’ingresso del router e la verifica degli otto esperti attivi.',
        'Layer 38. The development prefix matched, but the routing file was empty. Router input and validation of the eight active experts are missing.',
      ),
    ],
    [
      'H35',
      t('Proiezione delle interferenze', 'Feature projection'),
      t(
        'Mancano attivazioni interne abbinate per varianti equivalenti con esiti diversi e una matrice di scrittura compatibile.',
        'Needs paired internal activations on equivalent variants with different outcomes and a compatible write matrix.',
      ),
    ],
    [
      'H34',
      t('Controllo negativo offline', 'Offline negative control'),
      t(
        'La correzione globale riduce la copertura storica da 29 a 24 su 30 nella verifica esplorativa riportata. Esclusa dalla classifica.',
        'The reported exploratory global correction reduced historical coverage from 29 to 24 out of 30. Excluded from ranking.',
      ),
    ],
  ].map(([id, title, text]) => ({ id, title, items: [[id, text]], scope: 'research' }))
}

export function withFinal(matched, report) {
  if (
    !matched ||
    report?.plan !== finalId ||
    plan.h33 !== h33Id ||
    report.h33 !== h33Id ||
    report.parent !== plan.parent ||
    report.weights !== plan.weights ||
    report.shortRows !== plan.shortRows ||
    Object.entries(plan.profile).some(([k, v]) => report.profile?.[k] !== v) ||
    report.panels?.length !== 2
  )
    return null
  const { data, extra } = matched
  const base = [extra.panels[0], data.panels[1]]
  const panels = []
  for (const [i, p] of report.panels.entries()) {
    const source = base[i]
    const anchor = source.arms.find((a) => a.name === 'H16.3')
    if (
      !anchor ||
      p?.name !== plan.lanes[i].name ||
      p.budget !== source.budget ||
      p.n !== source.n ||
      p.ids?.length !== p.n ||
      p.ids.some((id, j) => id !== source.ids[j]) ||
      p.arms?.length !== finalNames.length ||
      p.arms.some(
        (a, j) =>
          a.name !== finalNames[j] ||
          a.rows?.length !== p.n ||
          a.rows.some((r, k) =>
            r
              ? !anchor.rows[k] || (j < 3 && r.sequence !== anchor.rows[k].sequence)
              : p.status === 'complete',
          ),
      ) ||
      (source.decoder.status !== 'complete' && p.status !== 'queued')
    )
      return null
    const next = source.decoder.status === 'complete'
    panels.push({
      ...source,
      arms: [...source.arms, ...p.arms],
      final: p,
      ...(next
        ? {
            active: p.active == null ? null : source.arms.length + p.active,
            item: p.item,
            status: p.status,
            generated: p.generated,
          }
        : {}),
    })
  }
  const short = panels[0]
  const current = report.status === 'running' || report.status === 'interrupted'
  const hold =
    short.decoder.status === 'complete' &&
    data.status === 'interrupted' &&
    data.error === 'KeyboardInterrupt' &&
    !panels[1].arms.some((a) => a.rows.some(Boolean))
  if (hold) Object.assign(panels[1], { active: null, item: null, generated: 0, status: 'queued' })
  const control = current
    ? {
        status: report.status,
        stage: 'score',
        updated: report.updated,
        resources: report.resources,
        error: report.error,
      }
    : {}
  return {
    extra: {
      ...extra,
      ...(current && report.stage === 'short' ? control : {}),
      status: short.status,
      panels: [short],
    },
    data: {
      ...data,
      ...(hold ? { status: 'queued', error: null } : {}),
      ...control,
      panels: [data.panels[0], panels[1], ...data.panels.slice(2)],
    },
  }
}
