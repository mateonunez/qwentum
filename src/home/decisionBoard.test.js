import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionBoard, visibleIdeas } from './decisionBoard.js'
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
