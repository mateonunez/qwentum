import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionBoard, matchAssessments, visibleIdeas } from './decisionBoard.js'
import { identity } from './gpqaRun.js'
import { proposals } from '../../research/screen/proposals.js'
import { routeFor } from '../routes.js'

const en = (_, s) => s
const it = (s) => s
const title = { en: 'Test proposal', it: 'Proposta di qualità' }
const note = {
  id: 'fixture.v1',
  parent: 'H16.3',
  title,
  mechanism: title,
  cost: title,
  reference: 'Original',
  prediction: title,
  control: title,
  falsifier: title,
  source: 'https://arxiv.org/abs/2408.07978',
}
test('Research provenance, localized search and stable links stay independent of registrations', () => {
  for (const t of [en, it]) {
    const rows = decisionBoard(t)
    assert.equal(rows.length, proposals.length)
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
    assert.deepEqual(
      visibleIdeas(rows, '', 'screen').map((r) => r.id),
      ['P119', 'P112'],
    )
    assert.equal(visibleIdeas(rows, 'H39.1', '')[0].id, 'P112')
    const idea = visibleIdeas(rows, 'p118', '')[0]
    assert.equal(idea.state, 'hold')
    assert.ok(idea.finding && idea.next)
    for (const id of ['P112', 'gpqa', 'confirmation', note.id]) {
      const url = 'home/decisions/' + id + '/' + t('it', 'en')
      assert.equal(routeFor('#' + url), url)
    }
  }
})
test('Private assessments follow the exact revision and cannot overwrite a GPQA contract', async () => {
  const personal = { ...note, id: 'P-local-12345678', revision: 1, kind: 'hypothesis' }
  const entries = [personal, ...proposals.filter(p => ['P085', 'P119'].includes(p.id))]
  const notes = await Promise.all(entries.map(async p => ({
    id: p === personal ? p.id + '.v1' : p.revision ?? p.id,
    decision: 'reject', sourceDigest: await identity(p), digest: 'c'.repeat(64), next: title, reason: title,
  })))
  const matches = await matchAssessments(notes, [personal])
  for (const t of [en, it]) {
    const list = decisionBoard(t, [note], [personal], matches)
    for (const id of ['P085', notes[0].id]) {
      const item = list.find(r => r.id === id)
      assert.equal(item.state, 'reject')
      assert.equal(item.finding, t(title.it, title.en))
      assert.equal(item.reviewDigest, notes[0].digest)
    }
    assert.equal(list.find(r => r.id === 'P119').state, 'screen')
    assert.equal(list.find(r => r.id === note.id).state, 'pending')
  }
  for (const change of [{ revision: 2 }, { control: 'Revised' }]) {
    const local = [{ ...personal, ...change }]
    const stale = await matchAssessments(notes, local)
    assert.equal(decisionBoard(en, [], local, stale)[0].state, 'pending')
  }
  assert.equal(decisionBoard(en).find(r => r.id === 'P085').state, 'pending')
})
test('Local and agent notes keep identities and can never silently enter a plan', () => {
  const local = {
    ...note,
    id: 'P-local-aabbccdd',
    kind: 'hypothesis',
    revision: 1,
    source: 'javascript:alert(1)',
  }
  const input = [
    note,
    { ...note, id: 'fixture.v2', review: { decision: 'isolate', reason: title, next: title } },
  ]
  const rows = decisionBoard(en, input, [local, { ...local, kind: 'benchmark' }])
  assert.equal(visibleIdeas(rows, 'qualita', 'agent').length, 2)
  assert.equal(rows[1].state, 'isolate')
  assert.equal(rows[2].id, local.id + '.v1')
  assert.equal(rows[2].citation, null)
  assert.equal(rows[2].state, 'pending')
  assert.equal(visibleIdeas(rows, '', 'screen').length, 2)
  assert.equal(rows.length, proposals.length + 3)
})
