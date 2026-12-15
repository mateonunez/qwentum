import test from 'node:test'
import assert from 'node:assert/strict'
import { choices } from './cohort.js'
import { stageRoster } from './stagePlan.js'
import { matchesVersion, proposalFor, rosterChanges } from './rosterFilter.js'

test('Roster search resolves the registered proposal, name and ID while preserving version identity', () => {
  const search = (query,stage='short') => choices.filter(id => matchesVersion(id,'',query,stage))
  assert.deepEqual(search('  p112.v1   '), ['H39.1','H39'])
  assert.deepEqual(search('first close H39.1'), ['H39.1'])
  assert.deepEqual(search('Prima Divergenza'), ['P119'])
  assert.equal(proposalFor('P119')?.revision,'P119.v1')
  assert.deepEqual(search('H29-M'), ['H39.1'])
  assert.deepEqual(search('H29-M','official'), [])
  assert.deepEqual(search('P106'), [])
  assert.ok(matchesVersion('H16.3','Temporal balance','balance','long'))
  assert.deepEqual(search(''),choices)
})

test('Roster edits include automatic controls only on GPQA and keep selected parents once', () => {
  for (const stage of ['short','long','official']) {
    const variants = stageRoster(stage,['H37','H39'])
    assert.deepEqual(rosterChanges(stage,['H2','H37'],variants),{
      added: stage === 'official' ? ['H39'] : ['H39','H37-M'], removed:['H2'],
    })
    assert.deepEqual(rosterChanges(stage,['H37','H39'],variants),{ added:[], removed:[] })
    assert.deepEqual(rosterChanges(stage,['H39'],stageRoster(stage,[])),{
      added:[], removed:stage === 'official' ? ['H39'] : ['H37','H39','H37-M'],
    })
  }
})
