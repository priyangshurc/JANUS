import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, dna, restore, run, type Lab } from '../src/lab'
import { pendingPlan } from '../src/schedule'
const setup = () =>
  run({ active: 0, branches: [] }, { type: 'new', warm: 10, config: { ...BASE, population: 400 } })
const jump = (l: Lab, days: number, sync = false) => run(l, { type: 'advance', days, sync })
test('scheduled fuel shock survives save and historical fork, and expires on the exact boundary', () => {
  const a = setup()
  run(a, { type: 'policy', patch: { fuel: 3 }, delay: 2, duration: 5 })
  assert.throws(() => run(a, { type: 'policy', patch: { fare: 0 } }))
  const b = restore(dna(a))
  jump(a, 1)
  assert.equal(a.branches[0].world.policy.fuel, 1.5)
  jump(a, 1)
  assert.equal(a.branches[0].world.policy.fuel, 3)
  jump(a, 5)
  assert.equal(a.branches[0].world.policy.fuel, 1.5)
  jump(b, 7)
  assert.deepEqual(b, a)
  assert.equal(pendingPlan(b.branches[0]), undefined)
  run(a, { type: 'fork', day: 13, name: 'During', color: '#234abc' })
  assert.ok(pendingPlan(a.branches[1]))
  const after = restore(dna(a))
  jump(after, 0, true)
  assert.deepEqual(after.branches[0].world, after.branches[1].world)
  run(after, { type: 'fork', day: 9, name: 'Before', color: '#324abc' })
  assert.equal(pendingPlan(after.branches[2]), undefined)
  assert.deepEqual(restore(dna(after)), after)
})
test('permanent deferred change and immediate temporary change serialize', () => {
  const lab = setup()
  run(lab, { type: 'policy', patch: { tax: 0.25 }, delay: 3 })
  jump(lab, 3)
  run(lab, { type: 'policy', patch: { tax: 0.05 }, duration: 3 })
  assert.equal(lab.branches[0].world.policy.tax, 0.05)
  jump(lab, 4)
  assert.equal(lab.branches[0].world.policy.tax, 0.25)
  assert.deepEqual(restore(dna(lab)), lab)
  const d = dna(lab)
  d.branches[0].plans![0].begin = -1
  assert.throws(() => restore(d))
})
