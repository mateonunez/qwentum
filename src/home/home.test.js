import test from 'node:test'
import assert from 'node:assert/strict'
import { routeFor } from '../routes.js'
import { decoderProgress, countRows, labels, rate, boards } from './model.js'
import { holm, sealCampaign, scoreCampaign } from './campaign.js'
import focus from '../../benchmark/gpqa-focus-v1.json' with { type: 'json' }
import { temporalPlans } from '../temporalGpqa.js'

test('Home preserves panel, question, variant and language in shared links', () => {
  assert.equal(routeFor('#home'), 'home/live/en')
  assert.equal(routeFor('#home/long/E33/H8/it'), 'home/long/E33/H8/it')
  assert.equal(routeFor('#home/short/E30/347%C2%B0/en'), 'home/short/E30/347°/en')
  assert.equal(routeFor('#home/v3-short/E27/H38.1/it'), 'home/v3-short/E27/H38.1/it')
  assert.equal(rate({ ms: 2500, emitted: 50, wallMs: 5000 }), 20)
  assert.equal(rate(null), null)
  for (const lang of [0, 1]) {
    const names = labels((...values) => values[lang])
    for (const id of [...focus.roster, ...focus.deferred, ...temporalPlans.flatMap((p) => p.arms)])
      assert(names[id], id)
  }
})

test('H33 replay, checks and graded results stay separate, also after resume', () => {
  const anchor = { name: 'H16.3', rows: Array(3).fill({ status: 'correct' }) }
  const members = focus.grouped.map((name) => ({ name, rows: [null, null, null] }))
  const panel = {
    ids: [32, 33, 39],
    arms: [anchor, ...members],
    decoder: { arms: members },
    item: 1,
    phase: 'replay',
    active: 1,
    status: 'running',
  }
  let d = decoderProgress(panel)
  assert.equal(d.replayed, 1)
  assert.equal(d.graded, 0)
  assert.equal(countRows(panel), 3)
  for (const member of members) {
    assert.equal(d.state(member.name, 0), 'replayed')
    assert.equal(d.state(member.name, 1), 'playing')
    assert.equal(d.state(member.name, 2), 'queued')
    member.rows[0] = { status: 'wrong' }
  }
  panel.phase = 'verify'
  d = decoderProgress(panel)
  assert.equal(d.replayed, 3)
  assert.equal(d.graded, 1)
  assert.equal(d.state('H33.1', 0), null)
  assert.equal(d.state('H33.1', 1), 'checking')
  assert.equal(d.state('H33-Review', 2), 'replayed')
  assert.equal(d.state('H16.3', 2), null)
  assert.equal(countRows(panel), 8)
  panel.status = 'interrupted'
  assert.equal(decoderProgress(panel), null)
})

test('supplement progress excludes source controls and preserves the active index', () => {
  const src = { ids: [27], arms: [{ name: 'Original', rows: [{}] }] }
  const p = { name: 'short', ids: [27], arms: [{ name: 'H16.4', rows: [null] }], active: 0 }
  const temporal = {
    batches: [
      {
        plan: { controls: ['Original'], id: 'gpqa-temporal-v1', arms: ['H16.4'] },
        sources: [src],
        report: { panels: [p] },
      },
    ],
  }
  const entry = boards(src, {}, temporal).at(-1)
  assert.deepEqual(entry.progress, { count: 0, total: 1 })
  assert.equal(entry.panel.active, 1)
  assert.equal(p.active, 0)
  assert.equal(src.arms.length, 1)
})

const digest = (n) => n.toString(16).padStart(64, '0')
function fixture() {
  const panel = (name, cap) => ({
    cap,
    protocol: digest(cap),
    questions: Array.from({ length: 14 }, (_, i) => name + i),
  })
  const panels = { short: panel('S', 1024), long: panel('L', 4096) }
  const plan = {
    id: 'A1',
    goal: 'speed',
    family: 'other',
    ablation: 'no-edit',
    fit: ['Dev1'],
    reference: 'Original',
    control: 'Ctrl',
    implementation: digest(1),
    supported: true,
    setupMs: 5,
    version: 1,
    split: 'fresh',
    cost: 'native',
  }
  const claim = {
    plan,
    source: 'P001',
    revision: 'D001',
    parents: ['P001'],
    prediction: 'save 20%',
    falsifier: 'any correct lost',
    openEnded: true,
    targets: ['terminal'],
    discovery: digest(2),
    screen: digest(3),
    environment: digest(4),
  }
  const campaign = { id: 'synthetic', version: 2, exposed: ['Dev2'], claims: [claim], panels }
  const evidence = (p) => {
    const arm = (ms, emitted) => ({ status: 'correct', ms, emitted, reasoning: emitted - 10 })
    const rows = (n) =>
      p.questions.map((id) => ({
        id,
        reference: arm(100, 100),
        control: arm(95, 95),
        candidate: arm(70 + n, 75),
      }))
    return {
      protocol: p.protocol,
      environment: claim.environment,
      implementation: plan.implementation,
      split: 'fresh',
      cost: 'native',
      receipt: digest(p.cap + 3),
      repeatReceipt: digest(p.cap + 4),
      setupMs: 4,
      rows: rows(0),
      replication: rows(1),
    }
  }
  return { campaign, trial: { id: 'A1', short: evidence(panels.short), long: evidence(panels.long) } }
}
test('Holm correction uses all 300 hypotheses, including unobserved tests', async () => {
  assert.deepEqual(holm([0.05, 0.001, 0.02]), [0.05, 0.003, 0.04])
  const { campaign, trial } = fixture()
  const c = campaign.claims[0]
  for (let i = 2; i <= 300; i++)
    campaign.claims.push({
      ...c,
      revision: 'D' + i,
      plan: { ...c.plan, id: 'A' + i, implementation: digest(i) },
    })
  const seal = await sealCampaign(campaign)
  const { results } = await scoreCampaign(campaign, { seal, trials: [trial] })
  assert.equal(results.length, 300)
  assert.deepEqual(results[0].review, ['terminal'])
  assert(Math.abs(results[0].adjusted - 300 / 2 ** 14) < 1e-10)
  assert.equal(results[1].reason, 'incomplete')
  assert.deepEqual(results[1].review, [])
  campaign.claims.reverse()
  await assert.rejects(scoreCampaign(campaign, { seal, trials: [trial] }), /seal/)
})
test('no qualification from duplicate runs, missing rows, simulated or exposed inputs', async () => {
  const { campaign, trial } = fixture()
  const seal = await sealCampaign(campaign)
  const score = async () => (await scoreCampaign(campaign, { seal, trials: [trial] })).results[0]
  const rows = trial.long.replication
  trial.long.replication = trial.long.rows
  assert.equal((await score()).reason, 'rerun')
  trial.long.replication = rows.slice(1)
  assert.equal((await score()).reason, 'incomplete')
  trial.long.cost = 'model'
  await assert.rejects(score(), /measurement/)
  campaign.claims[0].plan.split = 'development'
  await assert.rejects(sealCampaign(campaign), /measurement/)
  campaign.claims[0].plan.split = 'fresh'
  campaign.exposed.push('L4')
  await assert.rejects(sealCampaign(campaign), /exposure/)
})
test('a single loss on repeat blocks all transfers and an invalid stop blocks exact claims', async () => {
  const { campaign, trial } = fixture()
  trial.long.replication[0].candidate.status = 'wrong'
  const result = async () =>
    (await scoreCampaign(campaign, { seal: await sealCampaign(campaign), trials: [trial] })).results[0]
  assert.equal((await result()).reason, 'lost')
  campaign.claims[0].plan.goal = 'exact'
  await assert.rejects(result(), /sequence/)
  for (const row of trial.short.rows)
    for (const k of ['candidate', 'reference', 'control']) row[k].sequence = digest(4)
  await assert.rejects(result(), /stop/)
})
