import test from 'node:test'
import assert from 'node:assert/strict'
import { recipe, previewDraft, sealEntries, restoreDraft } from './gpqaDraft.js'
import { nativePlan, runJobs, runArms, identity } from './gpqaRun.js'

test('Home creates a plan with a common reference and a full-strength control', async () => {
  const drafts = [recipe(null), recipe('H29', 'H16.3')]
  const p = await nativePlan(await sealEntries(previewDraft(drafts, [])), 'speed')
  assert.deepEqual(runArms(p.entries), ['Original', 'H37', 'Mix-H37-75', 'H16.3', 'H29'])
  assert.equal(runJobs(p).length, 155)
  assert.equal(recipe('H16.3', 'H16.3').reference, 'Original')
  assert.equal(previewDraft([recipe('H33.1')], []).valid, false)
})
test('Local proposals require an explicit implementation and retain their reference and revision', async () => {
  const id = 'P-local-123456ab.v3'
  const template = { reference: 'H16.3', criterion: 'fixed' }
  const rows = [{ id, template }]
  const mapping = { ...recipe(id), control: 'H37' }
  for (const invalid of [[recipe(id)], [{ ...mapping, control: 'H16.3' }], [recipe(null), mapping]]) {
    await assert.rejects(sealEntries(previewDraft(invalid, rows)))
  }
  const [entry] = await sealEntries(previewDraft([mapping], rows))
  assert.equal(entry.revision, await identity(template))
  assert.equal(entry.reference, 'H16.3')
  assert.equal(previewDraft([mapping], [{ id, template: { reference: 'H38' } }]).forms[0].issue, 'reference')
  assert.equal(previewDraft([mapping], []).valid, false)
})

test('Draft recovery is scoped to the same selection and never accepts missing or altered candidates', () => {
  const drafts = [{ ...recipe(null), strength: 44 }, recipe('H29')]
  const stored = JSON.stringify({ seed: 'mix', drafts })
  const catalog = [{ id: 'H29' }]
  assert.deepEqual(restoreDraft(stored, 'mix', catalog), drafts)
  assert.equal(restoreDraft(stored, 'mix', []), null)
  assert.equal(restoreDraft(stored, 'list', catalog), null)
  assert.equal(restoreDraft(stored.replace('44', '104'), 'mix', catalog), null)
  assert.equal(restoreDraft('invalid', 'mix', catalog), null)
})
