import test from 'node:test'
import assert from 'node:assert/strict'
import { problem, reviewFile, reviewLabels, reviewReasons } from './confirmationReview.js'

const json = (value) => new File([JSON.stringify(value)], 'synthetic.json')
const digest = (n) => n.toString(16).padStart(64, '0')
const groups = (n) => Array.from({ length: 20 }, (_, i) => ({ id: 'group' + (i + n), group: digest(i + n) }))
const en = (it, english) => english

test('local review rejects malformed and oversized files without displaying private input', async () => {
  const malformed = new File(['sensitive-identifier'], 'private.json')
  await assert.rejects(reviewFile(malformed), (error) => problem(error, en) === 'Invalid JSON.')
  await assert.rejects(reviewFile({ size: 64 * 1024 * 1024 + 1 }), /size/)
  await assert.rejects(reviewFile(json({ version: 2 })), /version/)
})

test('the browser recomputes decisions, preserves missing coverage and refuses verdict files', async () => {
  const locked = await reviewFile(
    json({
      version: 3,
      id: 'Demo',
      registry: digest(1),
      exposure: digest(2),
      exposed: groups(100),
      validation: groups(200),
      repeat: groups(300),
      panels: { short: { cap: 1024, protocol: digest(3) }, long: { cap: 4096, protocol: digest(4) } },
      claims: [
        {
          source: 'Test',
          revision: 'Test.v1',
          parents: [],
          prediction: 'Faster',
          falsifier: 'Loss',
          discovery: digest(5),
          screen: digest(6),
          environment: digest(7),
          openEnded: true,
          targets: ['terminal'],
          plan: {
            id: 'Candidate',
            version: 1,
            reference: 'Original',
            control: 'Simple',
            implementation: digest(8),
            goal: 'speed',
            family: 'other',
            ablation: 'control',
            fit: [],
            cost: 'native',
            split: 'fresh',
            supported: true,
            setupMs: 0,
          },
        },
      ],
    }),
  )
  const { seal } = locked
  const attestation = { seal, digest: digest(9), registry: digest(1), exposure: digest(2) }
  const input = { seal, attestation, trials: [], results: [{ outcome: 'review' }] }
  const report = await reviewFile(json(input), locked)
  const [result] = report.results
  assert.equal(report.launch, false)
  assert.equal(result.adjusted, null)
  assert.equal(result.tests.length, 4)
  assert.equal(reviewLabels(en)[result.outcome], 'Inconclusive')
  assert.equal(reviewReasons(en)[result.reason], 'Incomplete measurements')
  assert.equal(JSON.stringify(report).includes('group100'), false)
  await assert.rejects(reviewFile(json(report), locked), /attestation|trials/)
  await assert.rejects(reviewFile(json({ ...input, seal: digest(0) }), locked), /seal/)
})
