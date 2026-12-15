import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { appendNote, researchInbox, confirmationPool, localConfirmation } from './researchInbox.js'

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

test('Untrusted research notes cannot provide arbitrary fields, unsafe URLs or filesystem paths', async (t) => {
  const root = await scratch(t)
  for (const extra of [
    { id: '../file.v1' },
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
