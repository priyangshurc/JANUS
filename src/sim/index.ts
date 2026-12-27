import type { Config, Policy, World } from '../model'
import { initialize, record, settle, type Economy } from './economy'
import { PLOTS } from './routes'

export const DEFAULT_POLICY: Readonly<Policy> = Object.freeze({
  fuel: 1.5,
  fare: 3,
  tax: 0.13,
  ubi: 0,
  rent: 1,
  capacity: 1,
  remote: 0,
})
export const LIMITS: Record<keyof Policy, [number, number]> = {
  fuel: [0, 15],
  fare: [0, 20],
  tax: [0, 0.6],
  ubi: [0, 200],
  rent: [0, 5],
  capacity: [0, 5],
  remote: [0, 1],
}
const names: Record<keyof Policy, string> = {
  fuel: 'Fuel price',
  fare: 'Transit fare',
  tax: 'Income tax',
  ubi: 'Basic income',
  rent: 'Rent multiplier',
  capacity: 'Transit capacity',
  remote: 'Remote work',
}
function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new RangeError(reason)
}

function checkConfig(c: Config) {
  check(
    Number.isInteger(c.population) && c.population >= 100 && c.population <= 100000,
    'Population outside 100…100,000',
  )
  check(
    Number.isInteger(c.seed) && c.seed >= 0 && c.seed <= 0xffffffff,
    'Expected an unsigned 32-bit seed',
  )
  check(typeof c.name === 'string' && c.name.trim() && c.name.length <= 64, 'Invalid world name')
  check(['delta', 'green', 'industrial'].includes(c.preset), 'Unknown map')
}

function checkPatch(patch: Partial<Policy>) {
  check(patch && typeof patch === 'object' && Object.keys(patch).length, 'Expected a policy')
  for (const [key, value] of Object.entries(patch)) {
    check(Object.hasOwn(LIMITS, key) && Number.isFinite(value), 'Unknown or invalid policy')
    const [min, max] = LIMITS[key as keyof Policy]
    check(value >= min && value <= max, 'Policy outside allowed range')
  }
}

export function createWorld(config: Config): World {
  checkConfig(config)
  return initialize(config, DEFAULT_POLICY)
}

/** Mutate the selected world. Policy changes take effect in the next daily
 * clearing cycle. Never rewrite a previously observed value. */
export function intervene(world: World, patch: Partial<Policy>) {
  checkPatch(patch)
  const w = world as Economy
  const copy: Partial<Policy> = {}
  for (const key of Object.keys(names) as (keyof Policy)[]) {
    if (!Object.hasOwn(patch, key)) continue
    const before = w.policy[key]
    const value = patch[key]!
    const after = ['fuel', 'fare', 'ubi'].includes(key) ? Math.round(value * 100) / 100 : value
    const detail = `${names[key]}: ${before} → ${after}. Next daily settlement on day ${w.day + 1}.`
    const id = record(w, names[key] + ' policy', detail, { before, after })
    w.pending.push(id)
    w.inputs[key] = id
    copy[key] = w.policy[key] = after
  }
  w.changes.push({ day: w.day, patch: copy })
}

export function step(world: World, days = 1) {
  check(Number.isInteger(days) && days >= 0 && days <= 36500, 'Invalid duration')
  for (let i = 0; i < days; i++) {
    world.day++
    settle(world as Economy)
  }
}

export function replay(source: World, day: number): World {
  check(Number.isInteger(day) && day >= 0 && day <= source.day, 'Invalid replay day')
  const result = createWorld(source.config)
  for (const change of source.changes) {
    if (change.day > day) break
    step(result, change.day - result.day)
    intervene(result, change.patch)
  }
  step(result, day - result.day)
  return result
}

/** Diagnostic checks on a constructed or restored engine state. Import
 * compact scenarios via replay rather than trusting foreign snapshots. */
export function validateWorld(world: World): void {
  const w = world as Economy
  checkConfig(w.config)
  checkPatch(w.policy)
  check(Object.keys(w.policy).length === Object.keys(DEFAULT_POLICY).length, 'Missing policy')
  const n = w.config.population
  check(
    w.citizens.length === n && w.buildings.length === PLOTS && w.firms.length === PLOTS,
    'Invalid entity count',
  )
  check(Number.isInteger(w.day) && w.day >= 0 && w.history.length === w.day + 1, 'Invalid date')
  check(
    Number.isSafeInteger(w.treasury) &&
      Number.isSafeInteger(w.external) &&
      Number.isFinite(w.congestion),
    'Invalid macro state',
  )
  let cash = w.treasury + w.external
  const occupants = new Uint32Array(PLOTS)
  for (const [i, c] of w.citizens.entries()) {
    check(i === c.id && w.buildings[c.home]?.type === 'Residential', 'Invalid citizen or home')
    occupants[c.home]++
    check(
      [c.age, c.income, c.savings, c.happiness, c.commute, c.transportCost].every(Number.isFinite),
      'Invalid household',
    )
    check(
      c.happiness >= 0 && c.happiness <= 100 && c.transportCost >= 0 && c.commute >= 0,
      'Invalid household values',
    )
    if (c.work === null) check(c.income === 0 && c.mode === 'Home', 'Unemployed with job')
    else {
      check(w.firms[c.work]?.slots > 0 && c.income > 0, 'Missing workplace')
      occupants[c.work]++
    }
    cash += Math.round(c.savings * 100)
  }
  for (const [i, b] of w.buildings.entries()) {
    const f = w.firms[i]
    check(b.id === i && b.occupants === occupants[i] && b.occupants <= b.capacity, 'Occupancy mismatch')
    check([f.cash, f.earnings, f.slots, f.payroll].every(Number.isSafeInteger), 'Invalid firm balance')
    check(
      f.slots >= 0 && f.slots <= b.capacity && (!f.closed || f.slots === 0),
      'Invalid labor capacity',
    )
    check(b.type === 'Residential' || b.occupants <= f.slots, 'Overstaffed workplace')
    check([b.traffic, b.revenue, b.profit].every(Number.isFinite), 'Invalid building state')
    cash += f.cash
  }
  check(cash === 0, 'Cash accounts do not balance')
  for (const [i, m] of w.history.entries()) {
    check(m.day === i && Object.values(m).every(Number.isFinite), 'Invalid metric date or value')
    check(m.car + m.transit + m.walk + m.home === n, 'Commuter count mismatch')
  }
  for (const [i, e] of w.events.entries()) {
    check(
      e.id === i && e.day <= w.day && e.parents.every((p) => Number.isInteger(p) && p < i && p >= 0),
      'Invalid event graph',
    )
  }
}
