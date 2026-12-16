import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { appendNote, researchInbox, confirmationPool, localConfirmation } from './researchInbox.js'
import { agentSeed, editorValues, proposal } from '../src/home/intake.js'

const text = { en: 'Test proposal', it: 'Proposta di prova' }
const idea = {
  id: 'fixture.v1',
  parent: 'H16.3',
  title: text,
  mechanism: text,
  goal: 'quality',
  reference: 'Original',
  control: text,
  prediction: text,
  falsifier: text,
  cost: text,
  source: 'https://arxiv.org/abs/2408.07978',
}
async function scratch(t) {
  const root = await mkdtemp(join(tmpdir(), 'qw-inbox-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

test('Catalog and personal assessments stay separate from submissions and reject altered identities', async t => {
  const root = await scratch(t)
  const a = { id: 'P085', sourceDigest: 'a'.repeat(64), decision: 'reject', reason: text, next: text }
  for (const bad of [{ id: idea.id }, { id: '../P085' }, { decision: 'screen' }, { sourceDigest: 'b' }])
    await assert.rejects(appendNote(root, 'assess', { ...a, ...bad }))
  const { digest } = await appendNote(root, 'assess', a)
  await assert.rejects(appendNote(root, 'assess', a), { code: 'EEXIST' })
  await appendNote(root, 'assess', { ...a, id: 'P-local-aabbccdd.v1' })
  const dir = join(root, '.bench-cache', 'research-inbox-v1')
  await writeFile(join(dir, 'P085.' + 'b'.repeat(64) + '.assess.json'), JSON.stringify(a), { mode: 0o600 })
  const { items, assessments, invalid } = await researchInbox(root)
  assert.equal(invalid, 1)
  assert.equal(assessments.length, 2)
  assert.deepEqual(assessments.find(note => note.id === a.id), { ...a, digest })
  assert.deepEqual(items, [])
})

test('Researcher and reviewer record linked revisions without assigning grades or authorizing runs', async (t) => {
  const root = await scratch(t)
  assert.deepEqual(await researchInbox(root), { items: [], invalid: 0 })
  const writes = await Promise.allSettled([1, 2].map(() => appendNote(root, 'submit', idea)))
  assert.equal(writes.filter((w) => w.status === 'fulfilled').length, 1)
  const { digest } = writes.find((w) => w.status === 'fulfilled').value
  const review = { id: idea.id, sourceDigest: digest, decision: 'isolate', reason: text, next: text }
  for (const bad of [{ sourceDigest: 'f'.repeat(64) }, { decision: 'promote' }, { approved: true }])
    await assert.rejects(appendNote(root, 'review', { ...review, ...bad }))
  await appendNote(root, 'review', review)
  await assert.rejects(appendNote(root, 'review', review))
  await assert.rejects(appendNote(root, 'submit', { ...idea, id: 'fixture.v2' }))
  await appendNote(root, 'submit', { ...idea, id: 'fixture.v2', parent: idea.id })
  const result = await researchInbox(root)
  assert.equal(result.items.length, 2)
  assert.equal(result.items[0].review.sourceDigest, digest)
  assert.equal(result.items[1].review, null)
  await writeFile(
    join(root, '.bench-cache/research-inbox-v1/fixture.v1.submit.json'),
    JSON.stringify({ ...idea, goal: 'speed' }),
  )
  assert.equal((await researchInbox(root)).invalid, 1)
})

test('A development review reaches the draft without clipping its title or baseline', async (t) => {
  const root = await scratch(t)
  const note = {
    ...idea,
    title: { en: 'A'.repeat(90), it: 'B'.repeat(90) },
    reference: 'H1' + 'a'.repeat(40),
  }
  await assert.rejects(
    appendNote(root, 'submit', { ...note, title: { ...note.title, en: 'C'.repeat(91) } }),
    /title/,
  )
  await assert.rejects(appendNote(root, 'submit', { ...note, reference: note.reference + 'b' }), /lineage/)
  const { digest } = await appendNote(root, 'submit', note)
  await appendNote(root, 'review', {
    id: note.id,
    sourceDigest: digest,
    decision: 'develop',
    reason: text,
    next: text,
  })
  const { items } = await researchInbox(root)
  for (const language of ['it', 'en']) {
    const seed = agentSeed(items[0], language)
    assert.equal(seed.next, text[language])
    assert.equal(seed.cost, note.cost[language])
    const saved = proposal('hypothesis', editorValues(null, seed))
    assert.deepEqual(saved.title, note.title)
    assert.equal(saved.reference, note.reference)
    assert.deepEqual(saved.parents, ['P-agent-fixture.v1'])
    assert.equal(saved.stage, 'proposal')
  }
})

test('Untrusted research notes cannot provide arbitrary fields, unsafe URLs or filesystem paths', async (t) => {
  const root = await scratch(t)
  for (const extra of [
    { id: '../file.v1' },
    { parent: 'alias.v0' },
    { source: 'file:///test' },
    { source: 'https://github.com.evil.example/' },
    { reference: ['Original'] },
    { control: null },
    { code: 'unsafe' },
    { status: 'correct' },
    { goal: 'execute' },
  ])
    await assert.rejects(appendNote(root, 'submit', { ...idea, ...extra }))
  await appendNote(root, 'submit', idea)
  const dir = join(root, '.bench-cache/research-inbox-v1')
  await symlink(join(dir, 'fixture.v1.submit.json'), join(dir, 'alias.v1.submit.json'))
  await writeFile(join(dir, 'bad.v1.submit.json'), 'bad', { mode: 0o600 })
  const result = await researchInbox(root)
  assert.equal(result.invalid, 2)
  assert.deepEqual(
    result.items.map((x) => x.id),
    [idea.id],
  )
})

test('Unknown pools and fabricated verdicts cannot substitute for measurements', async (t) => {
  const root = await scratch(t)
  assert.equal(await confirmationPool(root), null)
  assert.equal(await localConfirmation(root), null)
  const pool = join(root, '.bench-cache', 'confirmation-pool-v1')
  const run = join(root, '.bench-cache', 'confirmation-review-v3')
  for (const dir of [pool, run]) await mkdir(dir, { recursive: true, mode: 0o700 })
  for (const file of [join(pool, 'pool.json'), join(run, 'plan.json'), join(run, 'trials.json')])
    await writeFile(file, JSON.stringify({ results: [], launch: true }), { mode: 0o600 })
  await assert.rejects(confirmationPool(root), /pool/)
  await assert.rejects(localConfirmation(root), /version/)
})
