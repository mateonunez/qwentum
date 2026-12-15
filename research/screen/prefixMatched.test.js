import { test } from 'node:test'
import assert from 'node:assert/strict'
import replay from './first-divergence-v1.json' with { type: 'json' }
import { informativeCeiling, splitMass } from './prefixMatched.js'

const wrap = (...ids) => ids.map(id => ({id, mass:1}))
test('A conditional route rate excludes shared tokens, terminal draws and Original closes', () => {
  const a = wrap(1,2,3,4,248069,248044,5,6)
  const b = wrap(248069,2,9,4,8,7,248046,6)
  assert.deepEqual(splitMass(a,b), {total:.25,take:.125,r:.5})
  assert.deepEqual(splitMass(a,a), {total:0,take:0,r:null})
  assert.equal(splitMass(wrap(1),wrap(248069)).r,1)
  assert.equal(splitMass(wrap(1),wrap(2)).r,0)
  assert.equal(splitMass(wrap(1),wrap(1,1)),null)
  assert.equal(splitMass(wrap(1),[]),null)
  assert.equal(splitMass(null,wrap(1)),null)
})

test('Common-uniform sweep matches enumeration on a known grid, preserving native order', () => {
  const a = [{id:1,mass:6},{id:2,mass:4}]
  const b = [{id:2,mass:5},{id:1,mass:3},{id:248069,mass:2}]
  const check = splitMass(a,b)
  assert.ok(Math.abs(check.total - .9) < 1e-12)
  assert.ok(Math.abs(check.r - 2/9) < 1e-12)
})

test('Discordant binary outcomes bound support without assuming a routing probability', () => {
  assert.equal(informativeCeiling(replay,'gpqa-short'),2)
  // H16.3 gains five correct answers and loses three against Original.
  assert.equal(informativeCeiling(replay,'gpqa-long'),8)
  assert.equal(informativeCeiling({...replay,native:true},'gpqa-short'),null)
  assert.equal(informativeCeiling(replay,'other'),null)
})
