export const label = (key, lang) =>
  ({
    all: ['Tutte', 'All entries'],
    method: ['Metodi e controlli', 'Methods & controls'],
    study: ['Studi', 'Studies'],
    proposal: ['Proposte', 'Proposals'],
    measured: ['Misurato', 'Measured'],
    scheduled: ['In programma', 'Scheduled'],
    offline: ['Solo offline', 'Offline only'],
    conditional: ['Condizionato', 'Conditional'],
    blocked: ['Bloccato', 'Blocked'],
    signal: ['Segnale', 'Signal'],
    control: ['Controllo', 'Control'],
    negative: ['Negativo', 'Negative'],
    mixed: ['Misto', 'Mixed'],
    open: ['Aperto', 'Open'],
    bounded: ['Sotto soglia', 'Below target'],
    region: ['Solo copertura', 'Coverage only'],
    advance: ['Approfondire', 'Investigate'],
    reference: ['Riferimento', 'Reference'],
    retire: ['Archiviare', 'Retire'],
    pending: ['In attesa', 'Pending'],
    short: ['Breve', 'Short'],
    long: ['Esteso', 'Long'],
  })[key]?.[lang === 'en' ? 1 : 0] ?? key
export const link = (id, lang) => '#hypotheses/' + (id ? encodeURIComponent(id) + '/' : '') + lang
export function evidenceLabel(record, lang) {
  if (record.screen?.family === 'first-passage-susceptibility-v1')
    return lang === 'it' ? 'Misure native · analisi offline' : 'Native probes · offline scoring'
  return label(record.status, lang)
}
export const format = (n, lang, decimals = 0) =>
  n.toLocaleString(lang === 'it' ? 'it-IT' : 'en-US', { maximumFractionDigits: decimals })
export const stamp = (data, lang) =>
  new Date(data.capturedAt).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', {
    timeZone: 'UTC',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' UTC'
