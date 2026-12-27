import assert from 'node:assert/strict'
import test from 'node:test'
import { BASE, experiment, type Study } from '../src/lab'
import { rankTrials } from '../src/trials'

function fixture(): Study {
  const study = experiment({
    config: { ...BASE, population: 100, seed: 4294967295 },
    preset: 0,
    duration: 1,
    repeats: 3,
  }).study!
  const jobless = [2, 3, 2, 4, 7, 4, 7, 12, 7]
  const spending = [5, 8, 10, 6, 9, 8, 7, 10, 8]
  study.rows.forEach((r, i) => {
    r.metrics.unemployment = jobless[i]
    r.metrics.spending = spending[i]
  })
  study.rows.reverse()
  return study
}

test('pair by seed across wraparound and row reordering, preserving the archive', () => {
  const study = fixture(),
    before = structuredClone(study)
  const rows = rankTrials(study, 'unemployment', 'min')
  assert.deepEqual(
    rows.map((x) => x.rank),
    [1, 1, 3],
  )
  const shock = rows.find((r) => r.arm === 'Fuel shock')!
  assert.deepEqual(shock.pairs, [
    { seed: 4294967295, delta: 1 },
    { seed: 0, delta: 3 },
    { seed: 1, delta: 5 },
  ])
  assert.equal(shock.difference, 3)
  assert.equal(shock.mean, 22 / 3)
  assert.equal(shock.min, 3)
  assert.equal(shock.max, 12)
  assert.equal(shock.se, Math.sqrt(4 / 3))
  assert.deepEqual(study, before)
})

test('the spending limit applies to every endpoint and an empty feasible set stays empty', () => {
  const study = fixture()
  assert.equal(rankTrials(study, 'unemployment', 'max', 10)[0].arm, 'Fuel shock')
  const restricted = rankTrials(study, 'unemployment', 'max', 9.99)
  assert.equal(restricted[0].arm, 'Baseline')
  assert.deepEqual(
    restricted.map((x) => x.rank),
    [1, null, null],
  )
  assert.ok(rankTrials(study, 'savings', 'max', 0).every((x) => x.rank === null))
})

test('single-seed results have no standard error and later timeline edits leave rankings intact', () => {
  const lab = experiment({ config: { ...BASE, population: 100 }, preset: 3, duration: 5, repeats: 1 })
  const before = rankTrials(lab.study!, 'savings', 'max')
  assert.ok(before.every((r) => r.se === null && r.min === r.mean && r.max === r.mean))
  lab.branches[1].world.history.at(-1)!.savings = 500000
  assert.deepEqual(rankTrials(lab.study!, 'savings', 'max'), before)
})

test('incomplete, duplicate and inconsistent pairs fail explicitly', () => {
  const study = fixture()
  const row = study.rows.pop()!
  assert.throws(() => rankTrials(study, 'revenue', 'max'), /missing/)
  study.rows.push(row, row)
  assert.throws(() => rankTrials(study, 'revenue', 'max'), /Duplicate/)
  study.rows.pop()
  row.metrics.day++
  assert.throws(() => rankTrials(study, 'revenue', 'max'), /date/)
})
