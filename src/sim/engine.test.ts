import test from 'node:test'
import assert from 'node:assert/strict'
import type { Config, Policy, World } from '../model'
import { createWorld, intervene, replay, step, validateWorld } from './index'
import { BRIDGES, distance, PLOTS, route, SIDE } from './routes'
import type { Economy } from './economy'

const config: Config = { name: 'Port Aurora', preset: 'delta', population: 1000, seed: 2049 }
const end = (w: World) => w.history[w.day]
const cents = (value: number) => Math.round(value * 100)

test('generation is deterministic, isolated from config mutations and seed sensitive', () => {
  const copy = { ...config }
  const first = createWorld(copy)
  copy.seed++
  assert.deepEqual(first, createWorld(config))
  assert.notDeepEqual(first.citizens, createWorld(copy).citizens)
  validateWorld(first)
})

test('individual ticks and batched advancement clear the same dates', () => {
  const w = createWorld(config)
  const clone = structuredClone(w)
  step(w, 0)
  assert.deepEqual(w, clone)
  step(w, 45)
  for (let i = 0; i < 45; i++) step(clone)
  assert.deepEqual(w, clone)
  assert.deepEqual(
    w.history.map((m) => m.day),
    Array.from({ length: 46 }, (_, i) => i),
  )
})

test('pending interventions, firm books and journals survive a snapshot and deterministic replay', () => {
  const w = createWorld(config)
  intervene(w, { fare: 0 })
  step(w, 17)
  intervene(w, { fuel: 4 })
  intervene(w, { tax: 0.21, remote: 0.175 })
  const snapshot: World = JSON.parse(JSON.stringify(w))
  step(w, 62)
  step(snapshot, 62)
  assert.deepEqual(w, snapshot)
  assert.deepEqual(replay(w, w.day), w)
  const past = replay(w, 17)
  assert.equal(past.policy.tax, 0.21)
  assert.equal(past.day, 17)
  assert.equal(past.history.length, 18)
  assert.equal(replay(w, 16).policy.fuel, 1.5)
  step(past, 62)
  assert.deepEqual(w, past)
  assert.throws(() => replay(w, 80), RangeError)
})

test('a branch preserves resident identities and leaves its origin unchanged', () => {
  const w = createWorld(config)
  step(w, 30)
  const reference = JSON.stringify(w)
  const branch = structuredClone(w)
  const patch = { fuel: 3 }
  intervene(branch, patch)
  patch.fuel = 0
  assert.equal(branch.changes.at(-1)?.patch.fuel, 3)
  assert.equal(branch.policy.fuel, 3)
  assert.deepEqual(branch.history, w.history)
  step(branch, 30)
  assert.equal(JSON.stringify(w), reference)
  assert.deepEqual(
    branch.citizens.map((c) => [c.id, c.name, c.home]),
    w.citizens.map((c) => [c.id, c.name, c.home]),
  )
})

test('all paths are physically connected and shortest on the split grid', () => {
  for (let from = 0; from < PLOTS; from++)
    for (let to = 0; to < PLOTS; to++) {
      const path = route(from, to)
      assert.equal(path[0], from)
      assert.equal(path.at(-1), to)
      const x = from % SIDE,
        a = to % SIDE,
        y = Math.floor(from / SIDE),
        b = Math.floor(to / SIDE)
      const expected =
        Math.abs(b - y) +
        (y < 7 === b < 7
          ? Math.abs(a - x)
          : Math.min(...BRIDGES.map((k) => Math.abs(x - k) + Math.abs(k - a))))
      assert.equal(path.length - 1, expected)
      for (let j = 1; j < path.length; j++) {
        const p = path[j - 1],
          q = path[j]
        assert.equal(
          Math.abs((p % SIDE) - (q % SIDE)) + Math.abs(Math.floor(p / SIDE) - Math.floor(q / SIDE)),
          1,
        )
        if (p < 84 !== q < 84) assert.ok(BRIDGES.some((k) => k === p % SIDE))
      }
    }
  assert.throws(() => route(-1, 0), RangeError)
})

test('commute charges, seat rationing, subsidies and route volumes are consistent', () => {
  const w = createWorld(config)
  intervene(w, { fuel: 3, fare: 0, capacity: 0.5 })
  step(w)
  assert.equal(end(w).transit, 250)
  for (const c of w.citizens) {
    const cost = c.mode === 'Car' ? cents(1.3 + 0.093 * 2 * distance(c.home, c.work!) * 3) : 0
    assert.equal(cents(c.transportCost), cost)
  }
  const civic = w.buildings.filter((b) => b.type === 'Civic').reduce((n, b) => n + cents(b.revenue), 0)
  const benefits = 2000 * w.citizens.filter((c) => c.work === null).length
  assert.equal(cents(end(w).spending), civic + benefits + 250 * 300)
  intervene(w, { capacity: 0 })
  step(w)
  assert.equal(end(w).transit, 0)
  intervene(w, { remote: 1 })
  step(w)
  assert.equal(end(w).home, w.config.population)
  assert.equal(end(w).emissions, 0)
  assert.ok(w.buildings.every((b) => b.traffic === 0))
})

test('cash stocks, tax receipts, employment, stories and physical capacities reconcile under stress', () => {
  for (const preset of ['green', 'industrial', 'delta'] as const) {
    const w = createWorld({ ...config, population: 125, preset }) as Economy
    for (const policy of [
      { tax: 0.6, fuel: 15, rent: 5, capacity: 0 },
      { tax: 0, fuel: 0, fare: 0, rent: 0, ubi: 200, capacity: 5 },
    ]) {
      intervene(w, policy)
      for (let day = 0; day < 120; day++) {
        const oldTreasury = w.treasury
        const profits = w.firms.reduce((s, f) => s + f.cash, 0)
        step(w)
        validateWorld(w)
        const taxes = w.citizens.reduce((s, c) => s + Math.round(cents(c.income) * policy.tax), 0)
        assert.equal(oldTreasury + taxes - cents(end(w).spending), w.treasury)
        assert.equal(
          w.firms.reduce((s, f) => s + f.cash, 0) - profits,
          w.buildings.reduce((s, b) => s + cents(b.profit), 0),
        )
        assert.equal(
          cents(end(w).revenue),
          w.buildings.reduce((s, b) => s + cents(b.revenue), 0),
        )
      }
    }
    assert.ok(w.citizens.every((c) => c.story.length <= 9 && c.story[0].day === 0))
  }
})

test('provenance links use active inputs, skip same-day overrides and preserve the original values', () => {
  const w = createWorld(config)
  intervene(w, { fuel: 2 })
  intervene(w, { fuel: 3, fare: 0 })
  step(w)
  const [init, first, second, fare, travel] = w.events
  assert.equal(init.id, 0)
  assert.equal(first.before, 1.5)
  assert.equal(second.before, 2)
  assert.deepEqual(travel.parents, [second.id, fare.id])
  assert.equal(travel.after, end(w).transit)
  assert.ok(w.events.some((e) => e.citizen !== undefined && e.parents.includes(travel.id)))
  validateWorld(w)
})

test('invalid numeric inputs fail atomically, broken snapshots fail validation', () => {
  const w = createWorld(config)
  const reference = structuredClone(w)
  for (const n of [-1, NaN, Infinity, 2.5]) assert.throws(() => step(w, n))
  for (const p of [
    { fuel: -1 },
    { fare: 1, ubi: NaN },
    { rent: Infinity },
    { tax: 0.7 },
    { bogus: 1 },
    {},
  ])
    assert.throws(() => intervene(w, p as Partial<Policy>))
  for (const c of [{ seed: NaN }, { population: 10 }, { seed: -1 }, { population: 1e6 }])
    assert.throws(() => createWorld({ ...config, ...c }))
  assert.deepEqual(w, reference)
  w.citizens[0].savings += 0.01
  assert.throws(() => validateWorld(w), /balance/)
  w.citizens[0].savings = NaN
  assert.throws(() => validateWorld(w), /household/)
})

test('5,000 residents diverge via transport and employer costs over the 30 + 180 day showcase', () => {
  const w = createWorld({ ...config, population: 5000 })
  step(w, 30)
  const shock = structuredClone(w)
  const free = structuredClone(w)
  intervene(shock, { fuel: 3 })
  intervene(free, { fuel: 3, fare: 0 })
  for (const branch of [w, shock, free]) {
    step(branch, 180)
    validateWorld(branch)
    assert.equal(branch.day, 210)
    assert.deepEqual(branch.history.slice(0, 31), w.history.slice(0, 31))
  }
  assert.ok(end(shock).car < end(w).car)
  assert.notEqual(end(shock).unemployment, end(w).unemployment)
  assert.notEqual(end(free).savings, end(shock).savings)
  assert.ok(end(free).spending > end(shock).spending)
  const separation = shock.events.find((e) => e.title.startsWith('Job loss'))
  assert.ok(separation?.citizen !== undefined)
  const review = shock.events[separation.parents[0]]
  assert.equal(review.building, separation.building)
  assert.equal(shock.events[review.parents[0]].title, 'Fuel price policy')
})
