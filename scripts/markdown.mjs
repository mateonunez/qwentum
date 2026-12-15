import { evidenceLabel, label, link as route } from '../src/library/Labels.js'

const code = (s) => '\x60' + s + '\x60'
const link = (text, url) => '[' + text + '](' + url + ')'
const md = (s) => s.replace(/[\\[\]<>*_~|]/g, '\\$&')
const refs = (id) => (id === 'H37' ? ['H16.3', 'H31', 'Original'] : ['Original', 'H16.3'])

// Keep existing English permalinks. Each translation sits beside its source.
export function markdown(lang) {
  const it = lang === 'it'
  const t = (en, italian) => (it ? italian : en)
  const statusText = (r) => r.screen?.family === 'first-passage-susceptibility-v1'
    ? evidenceLabel(r, lang) : t(r.status, label(r.status, lang))
  const text = (field) => md(field[lang])
  const file = (path) => (it ? path.replace(/\.md$/, '.it.md') : path)
  const indexName = t('README.md', 'index.it.md')
  const methods = t('METHODS.md', 'it/metodi.md')
  const guide = t('HYPOTHESES.md', 'it/ipotesi.md')
  const decimal = (n, precision) => {
    const value = precision === undefined ? String(n) : n.toFixed(precision)
    return it ? value.replace('.', ',') : value
  }
  const switcher = (en, italian) =>
    t('**English** · ' + link('Italiano', italian), link('English', en) + ' · **Italiano**')

  function results(r, c) {
    const lines = []
    for (const k of ['short', 'long']) {
      const s = r.panels[k],
        p = c.panels[k]
      if (!s) continue
      lines.push('## GPQA ' + label(k, lang) + ' · ' + p.budget + t(' tokens', ' token'), '')
      if (!s.digest) {
        lines.push(
          t(
            s.n + ' of ' + p.n + ' rows at capture. Scores appear only for a complete panel.',
            s.n +
              ' righe su ' +
              p.n +
              ' al momento del salvataggio. I punteggi compaiono solo a gruppo completo.',
          ),
          '',
        )
        continue
      }
      lines.push(
        t(
          '| Correct | Wrong | Invalid | Unfinished | Reasoning | Output tokens | Active |',
          '| Corrette | Errate | Non valide | Incomplete | Ragionamento | Token totali | Tempo attivo |',
        ),
        '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
        '| ' +
          [
            s.correct + '/' + s.n,
            s.wrong,
            s.invalid,
            s.unfinished,
            s.reasoning,
            s.emitted,
            decimal(s.activeMs / 1000, 2) + ' s',
          ].join(' | ') +
          ' |',
        '',
      )
      const ids = refs(r.id).filter((id) => s.paired[id])
      if (ids.length && r.id !== 'Original') {
        lines.push(
          t(
            '| Compared with | Wrong → correct | Invalid or unfinished → correct | Correct lost | New wrong | New invalid | New unfinished |',
            '| Riferimento | Errata → corretta | Non valida o incompleta → corretta | Corrette perse | Nuove errate | Nuove non valide | Nuove incomplete |',
          ),
          '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
        )
        for (const id of ids) {
          const d = s.paired[id]
          lines.push(
            '| ' +
              [
                link(id, file(id + '.md')),
                d.corrections,
                d.recovered,
                d.lost,
                d.newWrong,
                d.newInvalid,
                d.newUnfinished,
              ].join(' | ') +
              ' |',
          )
        }
        lines.push('')
      }
      lines.push(t('Row SHA-256 ', 'SHA-256 delle righe ') + code(s.digest), '')
    }
    return lines
  }

  function page(r, c) {
    const name = r.markdown.split('/').at(-1)
    const lines = [
      '# ' + r.id + ' · ' + text(r.title),
      '',
      switcher(name, name.replace(/\.md$/, '.it.md')),
      '',
      text(r.topic) + ' · **' + statusText(r) + '** · ' + t(r.kind, label(r.kind, lang)),
      '',
      text(r.summary),
      '',
    ]
    if (r.rule) lines.push(t('## Notation', '## Notazione'), '', code(r.rule), '')
    if (r.kind === 'method') {
      lines.push(...results(r, c))
      lines.push(
        r.status === 'measured'
          ? t(
              'These are exploratory panel totals on Qwen4 Compact. Long sampled prior disagreements. Costs depend on the execution profile. Compare the same questions within a panel. A new wrong answer can also be a lost correct answer.',
              'Totali esplorativi su Qwen4 Compact. Esteso usa casi con risultati precedenti discordanti. I costi dipendono dalle condizioni di esecuzione. Confronta le stesse domande nello stesso gruppo. Un nuovo errore può anche essere una risposta corretta persa.',
            )
          : t(
              'No complete GPQA panel for this method in this edition.',
              'In questa edizione manca un gruppo GPQA completo per il metodo.',
            ),
        '',
      )
    } else if (r.kind === 'study') {
      lines.push(
        t('## Review · ', '## Valutazione · ') + t(r.review.action, label(r.review.action, lang)),
        '',
        text(r.review.reason),
        '',
        r.runs
          ? r.runs +
              t(
                ' archived code blocks. Evidence file SHA-256 ',
                ' blocchi di codice conservati. SHA-256 del file di evidenza ',
              ) +
              code(r.digest)
          : t(
              'Catalog entry only. No replay file is attached.',
              'È disponibile la sola voce di catalogo, senza un file di replay.',
            ),
        '',
        t(
          'The review records a proposed next step. It does not enroll the study in a benchmark.',
          'La valutazione propone il prossimo passo. L’ammissione a un benchmark richiede una decisione separata.',
        ),
        '',
      )
    } else if (r.screen.category === 'future') {
      const s = r.screen
      lines.push(
        s.family === 'first-passage-susceptibility-v1'
          ? t('## Development microbenchmark', '## Microbenchmark di sviluppo')
          : s.family === 'phase-memory-v1'
          ? t('## Preliminary screen', '## Verifica preliminare')
          : t('## Development replay', '## Replay sui dati di sviluppo'),
        '',
        code(s.revision) +
          ' · ' +
          s.parents.map(code).join(' + ') +
          ' · ' +
          t(
            s.goal,
            { exact: 'Sequenza identica', speed: 'Velocità', quality: 'Correttezza' }[s.goal] ?? s.goal,
          ) +
          ' · ' +
          t(s.verdict, { drop: 'Scartata', hold: 'In sospeso' }[s.verdict] ?? s.verdict),
        '',
        text(s.prediction),
        '',
        t('Reference ', 'Riferimento ') + code(s.reference) + '. ' + text(s.control),
        '',
        text(r.test),
        '',
        t('Requires ', 'Prerequisito · ') + text(r.prerequisite) + '.',
        '',
        text(s.finding),
        '',
        text(s.reopen),
        '',
        s.family === 'first-passage-susceptibility-v1'
          ? t('19 forced stops on six previously seen questions. No independent validation.',
              '19 chiusure forzate su sei domande già viste. Nessuna validazione indipendente.')
          : s.family === 'phase-memory-v1'
          ? t('Exposed data only. No native trial or new grades.', 'Solo dati già visti. Nessuna prova nativa o nuova valutazione.')
          : s.family === 'answer-stability-v1'
          ? t(
              'Exploratory analysis of previously seen questions. No new native timing or grades.',
              'Analisi esplorativa su domande già viste. Nessun nuovo tempo o punteggio nativo.',
            )
          : s.family === 'historical-rival-v1'
            ? t(
                'Six development groups and both historical GPQA panels are exposed. No new grades or native timing.',
                'I sei gruppi di sviluppo e i due gruppi GPQA storici sono già stati osservati. Mancano nuove risposte e tempi reali.',
              )
            : t(
                'All six development groups are exposed. No native timing or independent validation.',
                'Tutti e sei i gruppi di sviluppo sono già stati osservati. Mancano tempi reali e validazione indipendente.',
              ),
        '',
        link(t('Replay evidence', 'Dati del replay'), '../../../../research/screen/' + s.family + '.json') +
          (r.id === 'P103'
            ? ' · ' +
              link(
                t('Refit sensitivity', 'Sensibilità alla ricalibrazione'),
                '../../../../research/screen/future-refit-v2.json',
              )
            : '') +
          ' · ' +
          link(t('Source of inspiration', 'Ispirazione'), r.inspiration),
        '',
      )
    } else {
      const { upperPct, verificationCost, targetPct, category } = r.screen
      lines.push(
        t('## How to challenge it', '## Come metterla alla prova'),
        '',
        text(r.test),
        '',
        t('Requires ', 'Prerequisito · ') + text(r.prerequisite) + '.',
        '',
        t('Screen class ', 'Categoria ') +
          code(category) +
          t(' · verification cost ', ' · costo della verifica ') +
          decimal(verificationCost) +
          t(' · time saving target ', ' · obiettivo di risparmio di tempo ') +
          decimal(targetPct) +
          '%.',
        '',
        upperPct === null
          ? t('No numerical ceiling available.', 'Manca una stima del limite superiore.')
          : t(
              'Conditional upper bound on savings across the development traces was ',
              'Nelle condizioni ipotizzate il risparmio massimo sulle tracce di sviluppo è del ',
            ) +
              decimal(upperPct, 3) +
              '%.',
        t(
          'This is a screening assumption. Actual latency requires a native measurement.',
          'Questa stima serve alla selezione preliminare. Per la latenza effettiva occorre una misura sul sistema reale.',
        ),
        '',
        link(t('Source of inspiration', 'Ispirazione'), r.inspiration) +
          t(
            ' · The proposed adaptation is specific to Qwentum.',
            ' · L’adattamento proposto è specifico di Qwentum.',
          ),
        '',
      )
    }
    lines.push(
      t('## Traceability', '## Tracciabilità'),
      '',
      t('GPQA snapshot ', 'Edizione GPQA ') + c.capturedAt + ' · ' + code(route(r.id, lang)),
      '',
      link(t('Source in repository', 'Fonte nel repository'), '../../../../' + r.source) +
        ' · ' +
        link(t('Methods and limits', 'Metodi e limiti'), '../../../../docs/' + methods) +
        ' · ' +
        link(t('Catalog', 'Catalogo'), '../../' + indexName) +
        ' · ' +
        link('JSON', '../../catalog.json'),
      '',
    )
    return lines.join('\n')
  }

  function index(c) {
    const lines = [
      t('# Hypotheses', '# Ipotesi'),
      '',
      switcher('README.md', 'index.it.md'),
      '',
      t(
        'Start with [a worked comparison](../../docs/METHODS.md), [a simulated result](cards/study/R104.md) or [a proposal](cards/proposal/P001.md).',
        'Parti da [un confronto](../../docs/it/metodi.md), [una simulazione](cards/study/R104.it.md) o [una proposta](cards/proposal/P001.it.md).',
      ),
      '',
      link(t('Reader and agent guide', 'Guida per persone e agenti'), '../../docs/' + guide) +
        t(
          ' · [JSON catalog](catalog.json) · [JSON Schema](schema.json)',
          ' · [Catalogo JSON](catalog.json) · [Schema JSON](schema.json)',
        ),
      '',
      t('GPQA snapshot ', 'Edizione GPQA ') +
        c.capturedAt +
        t(
          '. Counts refer to entries. Only complete panels carry scores.',
          '. I conteggi indicano il numero di schede. Solo i gruppi completi hanno un punteggio.',
        ),
      '',
    ]
    for (const [kind, title] of [
      ['method', 'Methods and controls'],
      ['study', 'Research'],
      ['proposal', 'Proposals'],
    ]) {
      const list = c.records.filter((r) => r.kind === kind)
      lines.push(
        '## ' + t(title, label(kind, lang)) + ' · ' + list.length,
        '',
        t('| ID | Name | ', '| ID | Nome | ') +
          (kind === 'study' ? t('Review', 'Valutazione') : t('Topic', 'Tema')) +
          t(' | Status |', ' | Stato |'),
        '| --- | --- | --- | --- |',
      )
      for (const r of list) {
        const topic = r.review ? t(r.review.action, label(r.review.action, lang)) : text(r.topic)
        lines.push(
          '| ' +
            [link(r.id, file(r.markdown)), text(r.title), topic, statusText(r)].join(
              ' | ',
            ) +
            ' |',
        )
      }
      lines.push('')
    }
    return lines.join('\n')
  }
  return { file, page, index, indexName }
}
