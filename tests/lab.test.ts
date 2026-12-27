import test from 'node:test'
import assert from 'node:assert/strict'
import { BASE, dna, experiment, restore, run } from '../src/lab'
import { csv, divergence, report, affected } from '../src/data'
import { examples, parse } from '../src/commands'
import { DEFAULT_POLICY } from '../src/sim'

const init = () =>
  run({ active: 0, branches: [] }, { type: 'new', config: { ...BASE, population: 300 }, warm: 30 })
test('World DNA restores outstanding inputs and independent clocks', () => {
  const a = init()
  run(a, { type: 'policy', patch: { fuel: 3, tax: 0.17 } })
  run(a, { type: 'fork', name: 'Subsidy', color: '#aabbcc', day: 30 })
  run(a, { type: 'policy', patch: { fare: 0 } })
  assert.deepEqual(restore(JSON.parse(JSON.stringify(dna(a)))), a)
  run(a, { type: 'advance', sync: false, days: 14 })
  assert.equal(a.branches[0].world.day, 30)
  assert.equal(a.branches[0].world.policy.fare, 3)
  run(a, { type: 'advance', sync: true, days: 0 })
  assert.equal(a.branches[0].world.day, 44)
  run(a, { type: 'fork', name: 'Before', color: '#eeaa00', day: 29 })
  assert.deepEqual(a.branches[2].world.policy, DEFAULT_POLICY)
  assert.deepEqual(restore(dna(a)), a)
  assert.throws(() => run(a, { type: 'delete', id: 0 }))
  run(a, { type: 'delete', id: 2 })
  assert.equal(a.active, 0)
})
test('corrupt inputs cannot enter the lab', () => {
  const a = init()
  const d = dna(a)
  d.branches[0].changes = [{ day: 0, patch: { rent: -2 } }]
  assert.throws(() => restore(d))
  assert.throws(() => restore({ ...dna(init()), version: 'other' }))
  assert.throws(() => run(a, { type: 'advance', days: Infinity, sync: true }))
  assert.throws(() => run(a, { type: 'policy', patch: { fare: NaN } }))
  assert.throws(() => run(a, { type: 'policy', patch: JSON.parse('{"constructor":1}') }))
})
test('default demonstration, paired seeds and exports', () => {
  const a = experiment({ config: BASE, preset: 0, repeats: 2, duration: 180 }),
    [x, y, z] = a.branches
  assert.deepEqual(x.world.history.slice(0, 31), y.world.history.slice(0, 31))
  assert.equal(divergence(x, y)?.day, 31)
  assert.equal(z.world.citizens[4041].name, 'Noor Keller')
  assert.equal(z.world.citizens[4041].savings, 8855.57)
  assert.deepEqual(
    a.study!.rows.map((t) => t.seed),
    [2049, 2049, 2049, 2050, 2050, 2050],
  )
  assert.ok(affected(a.branches)[0].gap > 0)
  assert.equal(csv(a).split('\r\n').length, 640)
  assert.match(report(a, 4041), /Noor Keller/)
  assert.equal(a.branches[0].world.history.length, 211)
})
test('all experiment presets reproduce independently', () => {
  for (let preset = 0; preset < 5; preset++) {
    const a = experiment({ config: { ...BASE, population: 200 }, preset, repeats: 2, duration: 12 })
    const d = dna(a)
    d.study!.rows[0].metrics.income = 100000
    const b = restore(d)
    assert.notEqual(b.study!.rows[0].metrics.income, 100000)
    assert.deepEqual(restore(dna(b)), b)
  }
})
test('exact, bounded commands and rejected arbitrary input', () => {
  for (const input of examples) assert.ok(parse(input, DEFAULT_POLICY))
  for (const input of [
    'increase fuel prices by -10 percent',
    'set 80 percent income tax',
    'advance by 366 days',
    'free transit && start',
    'create a city with 10001 citizens',
    'open shell',
  ])
    assert.throws(() => parse(input, DEFAULT_POLICY))
  assert.deepEqual(parse(examples[0], DEFAULT_POLICY), { kind: 'policy', patch: { fuel: 2.1 } })
})
