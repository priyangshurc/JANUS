import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, dna, restore, experiment, run } from '../src/lab'
import { affected } from '../src/data'
const sample = () =>
  experiment({ config: { ...BASE, population: 120 }, duration: 4, preset: 0, repeats: 2 })
test('DNA and archived trials do not alias interactive or editor state', () => {
  const a = sample(),
    saved = dna(a)
  run(a, { type: 'policy', patch: { fuel: 12 } })
  assert.deepEqual(saved.branches[0].changes, [])
  saved.branches[0].config.name = 'Different'
  saved.study!.rows[0].metrics.car = -1
  assert.equal(a.branches[0].world.config.name, BASE.name)
  assert.ok(a.study!.rows[0].metrics.car >= 0)
  a.study!.rows[0].metrics.transit = -10
  assert.ok(a.branches[0].world.history.at(-1)!.transit >= 0)
})
test('invalid ancestry, ordering, pre-fork change, color or unrelated study is rejected before replay', () => {
  const a = sample(),
    saved = dna(a)
  const invalid: ((d: typeof saved) => void)[] = [
    (d) => {
      d.branches.reverse()
    },
    (d) => {
      d.branches[1].parent = null
    },
    (d) => {
      d.branches[1].id = 0
    },
    (d) => {
      d.branches[0].day = 25
    },
    (d) => {
      d.branches[1].changes[0].day = 17
    },
    (d) => {
      d.study!.settings.config.seed++
    },
    (d) => {
      Object.assign(d.branches[2], { color: ['#ffaaff'] })
    },
  ]
  for (const bad of invalid) {
    const temp = structuredClone(saved)
    bad(temp)
    assert.throws(() => restore(temp))
  }
  assert.deepEqual(restore(saved), a)
})
test('ranking requires a difference at a shared date', () => {
  const a = sample()
  for (const id of [1, 2]) run(a, { type: 'delete', id })
  run(a, { type: 'fork', name: 'Earlier', day: 18, color: '#ffee00' })
  assert.deepEqual(affected(a.branches), [])
  run(a, { type: 'advance', days: 0, sync: true })
  assert.deepEqual(affected(a.branches), [])
})
