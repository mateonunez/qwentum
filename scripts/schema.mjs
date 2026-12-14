const string = { type: 'string', minLength: 1 }
const count = { type: 'integer', minimum: 0 }
const digest = { type: 'string', pattern: '^[a-f0-9]{64}$' }
const values = (...items) => ({ enum: items })
const nullable = (spec) => ({ anyOf: [spec, { type: 'null' }] })
const obj = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const ref = (key) => ({ $ref: '#/$defs/' + key })
const lang = ref('lang')
const metric = ref('metric')
const meta = { series: values('main', 'temporal'), source: string, n: count }
const delta = obj(
  Object.fromEntries(
    ['corrections', 'recovered', 'lost', 'newWrong', 'newInvalid', 'newUnfinished'].map((k) => [k, count]),
  ),
)
const base = {
  id: string,
  group: string,
  topic: lang,
  title: lang,
  summary: lang,
  rule: nullable(string),
  source: string,
  markdown: string,
}
const card = (kind, status, fields) =>
  obj({ ...base, kind: { const: kind }, status: values(...status), ...fields })
export default {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Qwentum research catalog v1',
  ...obj({
    version: { const: 1 },
    capturedAt: { type: 'string', format: 'date-time' },
    panels: obj({ short: ref('spec'), long: ref('spec') }),
    records: { type: 'array', minItems: 1, items: { oneOf: [ref('method'), ref('study'), ref('proposal')] } },
  }),
  $defs: {
    lang: obj({ en: string, it: string }),
    spec: obj({ n: count, budget: count, order: digest }),
    metric: {
      oneOf: [
        obj(meta),
        obj({
          ...meta,
          digest,
          correct: count,
          wrong: count,
          invalid: count,
          unfinished: count,
          reasoning: count,
          emitted: count,
          activeMs: count,
          paired: { type: 'object', additionalProperties: delta },
        }),
      ],
    },
    method: card('method', ['measured', 'scheduled', 'offline', 'blocked', 'conditional'], {
      panels: obj({ short: metric, long: metric }, []),
    }),
    study: card('study', ['signal', 'mixed', 'negative', 'open', 'control'], {
      runs: count,
      digest: nullable(digest),
      review: obj({ action: values('advance', 'reference', 'retire', 'pending'), reason: lang }),
    }),
    proposal: card('proposal', ['bounded', 'region', 'blocked', 'open', 'offline'], {
      test: lang,
      prerequisite: lang,
      inspiration: { type: 'string', pattern: '^https://' },
      screen: {
        oneOf: [
          obj({
            category: string,
            upperPct: nullable({ type: 'number' }),
            verificationCost: { type: 'number' },
            targetPct: { type: 'number' },
          }),
          obj({
            category: { const: 'future' },
            revision: string,
            parents: { type: 'array', items: string },
            goal: values('exact', 'speed', 'quality'),
            family: string,
            reference: string,
            split: { const: 'development' },
            fit: { type: 'array', items: string },
            implementation: digest,
            archive: digest,
            prediction: lang,
            control: lang,
            finding: lang,
            reopen: lang,
            verdict: values('drop', 'hold'),
            supported: { const: false },
          }),
        ],
      },
    }),
  },
}
