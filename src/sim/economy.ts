import type { Building, Citizen, Config, Policy, RecordEvent, World } from '../model'
import { generateBuildings } from './land'
import { draw } from './random'
import { distance, route } from './routes'

/** Stocks in integer cents. Firms share indices with their premises.
 * Payroll and production flow through daily settlement in the same units. */
type Firm = {
  cash: number
  earnings: number
  workerDays: number
  fuelInputs: number[]
  payroll: number
  slots: number
  closed: boolean
}
export type Economy = World & {
  firms: Firm[]
  treasury: number
  external: number
  inputs: Partial<Record<keyof Policy, number>>
  pending: number[]
  congestion: number
}

const given =
  'Aarav Maya Lena Ishaan Nadia Jonah Noor Alex Lin Noah Imani Sora Oliver Mila Anika Leo Priya Ravi Olivia Yuki Aria Finn Luca Riya Mina Max Diego Aditi Sam Ash Nia Julian Elena Ben Jia Dev Sofia Aya Ali Ethan Nara Omar'.split(
    ' ',
  )
const family =
  'Das Morgan Park Rao Keller Nair Reid Torres Roy Okafor Li Bose Ali Wright Royer Kim Keller Mehta Garcia Costa Tan Silva Chowdhury Carter Young Rossi Davis Silva Hassan Lee Ivanov Kumar Martin Sen Singh Shah Soto Watanabe Martin Chen Clark Brooks Kaur James Nguyen Reyes Choi Khan Santos Grant Lewis Patel'.split(
    ' ',
  )
const wages = (seed: number, id: number, b: Building) =>
  Math.round(
    6250 + 6100 * draw(seed, id, 0, 3) + (b.type === 'Office' ? 1100 : b.type === 'Factory' ? 540 : 0),
  )

export function record(w: Economy, title: string, detail: string, fields: Partial<RecordEvent> = {}) {
  const id = w.events.length
  w.events.push({ id, day: w.day, title, detail, parents: [], ...fields })
  return id
}

function note(c: Citizen, day: number, text: string) {
  // Retain the origin and a rolling personal journal.
  if (c.story.length >= 9) c.story.splice(1, 1)
  c.story.push({ day, text })
}

function shuffledSlots(seed: number, pool: Building[], stream: number) {
  const slots: number[] = []
  for (const b of pool) for (let i = 0; i < b.capacity; i++) slots.push(b.id)
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(draw(seed, i, 0, stream) * (i + 1))
    const a = slots[i]
    slots[i] = slots[j]
    slots[j] = a
  }
  return slots
}

function employer(b: Building) {
  return b.type !== 'Residential' && b.type !== 'Park'
}

export function initialize(config: Config, policy: Policy): Economy {
  const { population, seed } = config
  const buildings = generateBuildings(config)
  const homes = shuffledSlots(
    seed,
    buildings.filter((b) => b.type === 'Residential'),
    4,
  )
  const jobs = shuffledSlots(seed, buildings.filter(employer), 5)
  const treasury = 10000 * population
  let external = -treasury
  const firms = buildings.map((b) => {
    const cash = employer(b) ? b.capacity * 64000 : 0
    external -= cash
    return { cash, earnings: 0, workerDays: 0, fuelInputs: [], payroll: 0, slots: 0, closed: false }
  })
  const citizens: Citizen[] = []
  for (let id = 0; id < population; id++) {
    const value = (stream: number) => draw(seed, id, 0, stream)
    const a = given[Math.floor(value(6) * given.length)]
    const surname = family[Math.floor(value(7) * family.length)]
    const savings = Math.round(12000 + 870000 * value(8) ** 2)
    const home = homes[id]
    const work = value(9) < 0.938 ? jobs[id] : null
    const company = work === null ? null : buildings[work]
    buildings[home].occupants++
    if (company) company.occupants++
    external -= savings
    citizens.push({
      id,
      name: a + ' ' + surname,
      age: 19 + Math.floor(45 * value(10)),
      home,
      work,
      savings: savings / 100,
      income: company ? wages(seed, id, company) / 100 : 0,
      happiness: 70,
      mode: 'Home',
      commute: 0,
      transportCost: 0,
      story: [
        {
          day: 0,
          text:
            'Living at ' +
            buildings[home].name +
            (company ? ', working at ' + company.name : ', looking for work') +
            '.',
        },
      ],
    })
  }
  for (const b of buildings) if (employer(b)) firms[b.id].slots = b.occupants
  const w: Economy = {
    config: { ...config },
    policy: { ...policy },
    day: 0,
    changes: [],
    history: [],
    events: [],
    citizens,
    buildings,
    firms,
    treasury,
    external,
    inputs: {},
    pending: [],
    congestion: 0.45,
  }
  record(
    w,
    'City established',
    `${population} independent households settled in ${config.name}. Seed ${seed}.`,
  )
  settle(w)
  return w
}

/** Simultaneous staffing review at the start of each fortnight. Revenue
 * scarcity can close a business. Its residual debt remains in its account. */
function review(w: Economy) {
  const { buildings, firms, citizens, day } = w
  const causes = new Map<number, number>()
  for (const b of buildings) {
    const f = firms[b.id]
    if (!employer(b) || f.closed) continue
    const base = f.earnings / Math.max(f.workerDays, 14)
    f.closed = f.cash < 0
    const adjustment = Math.max(1, Math.round(0.05 * b.capacity))
    const previous = f.slots
    if (f.closed) f.slots = 0
    else if (f.slots === 0) f.slots = 1
    else if (base < -100) f.slots = Math.max(1, f.slots - adjustment)
    else if (base > 100) f.slots = Math.min(b.capacity, f.slots + adjustment)
    if (f.closed || f.slots < previous) {
      const decision = record(
        w,
        b.name + (f.closed ? ' closed' : ' cut positions'),
        (f.closed
          ? 'Cash reserves fell below zero.'
          : 'Loss exceeded $1 per worker per day over 14 days.') +
          ` Net earnings $${(f.earnings / 100).toFixed(2)}. Staffing limit ${previous} → ${f.slots}. Delivery costs enter net earnings.`,
        { building: b.id, before: previous, after: f.slots, parents: f.fuelInputs },
      )
      causes.set(b.id, decision)
    }
    f.workerDays = f.earnings = 0
    f.fuelInputs = []
  }
  // Start at a different position for each review to avoid always laying
  // off the same low identifiers. Layoffs precede the matching pass.
  const start = Math.floor(draw(w.config.seed, 0, day, 20) * citizens.length)
  for (let i = 0; i < citizens.length; i++) {
    const c = citizens[(start + i) % citizens.length]
    if (c.work === null) continue
    const b = buildings[c.work]
    if (b.occupants <= firms[c.work].slots) continue
    const parent = causes.get(c.work)!
    if (w.events[parent].citizen === undefined) {
      w.events[parent].citizen = c.id
      record(
        w,
        'Job loss · ' + c.name,
        'One affected worker received a separation notice at ' + b.name + '.',
        { building: b.id, citizen: c.id, before: c.income, after: 0, parents: [parent] },
      )
    }
    note(c, day, 'Lost a job at ' + b.name + ' during a staffing review.')
    b.occupants--
    c.work = null
    c.income = 0
  }
}

function hire(w: Economy) {
  const { citizens, buildings, firms, config, day } = w
  // Search friction. Long commutes and lower pay make workers more likely
  // to resign. Overnight vacancies are available to all searchers.
  for (const c of citizens) {
    if (c.work === null) continue
    const quit = 0.00032 + Math.min(90, c.commute) * 0.000011 + (c.income < 75 ? 0.00032 : 0)
    if (draw(config.seed, c.id, day, 19) >= quit) continue
    const b = buildings[c.work]
    note(c, day, 'Left ' + b.name + ' to seek another job.')
    b.occupants--
    c.work = null
    c.income = 0
  }
  const openings = buildings.filter((b) => b.occupants < firms[b.id].slots)
  if (!openings.length) return
  const start = Math.floor(draw(config.seed, 0, day, 21) * citizens.length)
  for (let i = 0; i < citizens.length && openings.length; i++) {
    const c = citizens[(start + i) % citizens.length]
    if (c.work !== null || draw(config.seed, c.id, day, 22) >= 0.027) continue
    let best = 0,
      utility = -Infinity
    for (let j = 0; j < openings.length; j++) {
      const b = openings[j]
      const value =
        wages(config.seed, c.id, b) -
        distance(c.home, b.id) * 150 +
        draw(config.seed, c.id, day, 50 + b.id) * 400
      if (value > utility) {
        utility = value
        best = j
      }
    }
    const job = openings[best]
    c.work = job.id
    c.income = wages(config.seed, c.id, job) / 100
    note(c, day, 'Accepted a position at ' + job.name + ' earning $' + c.income.toFixed(2) + ' a day.')
    if (++job.occupants === firms[job.id].slots) openings.splice(best, 1)
  }
}

function commute(w: Economy, c: Citizen, seats: number) {
  const { seed } = w.config
  const { fare, fuel, remote } = w.policy
  if (c.work === null || draw(seed, c.id, 0, 11) < remote) {
    c.mode = 'Home'
    c.commute = c.transportCost = 0
    return 0
  }
  const km = 2 * distance(c.home, c.work)
  const minutesCar = 6 + km * (1.4 + w.congestion)
  const minutesTransit = 14 + km * 2.3
  const minutesWalk = km * 12
  const valueTime = ((0.55 + draw(seed, c.id, 0, 12)) * c.income) / 1120
  const costCar = 1.3 + 0.093 * km * fuel
  const priceSensitivity = c.savings < 420 ? 1.6 : 1
  const car = costCar * priceSensitivity + minutesCar * valueTime + draw(seed, c.id, 0, 13) * 4 - 1.1
  const transit = seats > 0 ? fare * priceSensitivity + minutesTransit * valueTime : Infinity
  const walk = minutesWalk * valueTime
  if (walk <= Math.min(car, transit)) {
    c.mode = 'Walk'
    c.transportCost = 0
    c.commute = Math.round(minutesWalk)
    return 0
  }
  if (car < transit) {
    c.mode = 'Car'
    c.transportCost = Math.round(100 * costCar) / 100
    c.commute = Math.round(minutesCar)
  } else {
    c.mode = 'Transit'
    c.transportCost = fare
    c.commute = Math.round(minutesTransit)
  }
  const volume = c.mode === 'Car' ? 1 : 0.04
  for (const plot of route(c.home, c.work)) w.buildings[plot].traffic += volume
  return km * (c.mode === 'Car' ? 0.093 * 2.31 : 0.045)
}

const cents = (n: number) => Math.round(100 * n)
const two = (n: number) => cents(n) / 100

/** Clear one day of cash flows. All assignments are completed before the
 * payroll calculation, then resident purchases flow into firm receipts. */
export function settle(w: Economy) {
  const { config, day, policy, citizens, buildings, firms } = w
  const { population: n, seed, preset } = config
  if (day && day % 14 === 0) review(w)
  if (day) hire(w)
  for (const b of buildings) {
    b.traffic = 0
    firms[b.id].payroll = 0
  }
  const capacity = Math.floor(
    n * (preset === 'green' ? 0.67 : preset === 'industrial' ? 0.38 : 0.5) * policy.capacity,
  )
  const start = Math.floor(n * draw(seed, 0, day, 23))
  const universal = cents(policy.ubi)
  let car = 0,
    walk = 0,
    transit = 0,
    unemployed = 0,
    minutes = 0,
    emissions = 0
  let savings = 0,
    gross = 0,
    happiness = 0,
    spending = 0,
    demand = 0,
    tax = 0
  let changed = 0,
    sample = -1,
    oldCost = 0
  for (let i = 0; i < n; i++) {
    const c = citizens[(i + start) % n]
    const old = c.mode
    const price = c.transportCost
    emissions += commute(w, c, capacity - transit)
    if (c.mode === 'Car') car++
    if (c.mode === 'Walk') walk++
    if (c.mode === 'Transit') transit++
    if (day && old !== c.mode) {
      changed++
      if (w.pending.length || c.mode === 'Home' || old === 'Home')
        note(
          c,
          day,
          `Daily travel changed from ${old} to ${c.mode}. Return cost $${c.transportCost.toFixed(2)}.`,
        )
      if (sample === -1) {
        sample = c.id
        oldCost = price
      }
    }
    minutes += c.commute
    const pay = cents(c.income)
    const benefit = c.work === null ? 2000 : 0
    if (c.work === null) unemployed++
    else firms[c.work].payroll += pay
    const subsidy = c.mode === 'Transit' ? Math.max(0, 300 - cents(policy.fare)) : 0
    const transport = cents(c.transportCost)
    const rent = Math.round((1550 + 1350 * draw(seed, c.home, 0, 14)) * policy.rent)
    const withheld = Math.round(pay * policy.tax)
    const available = pay + universal + benefit - withheld - rent - transport
    const opening = cents(c.savings)
    const consumption = Math.round(
      Math.max(
        900,
        (available * 0.53 + 340 + Math.min(500, opening * 0.001)) *
          (0.82 + 0.36 * draw(seed, c.id, 0, 15)) *
          (0.9 + 0.2 * draw(seed, c.id, day, 16)),
      ),
    )
    const closing = opening + available - consumption
    c.savings = closing / 100
    if (closing < 0 && opening >= 0)
      note(c, day, 'Living costs exhausted savings. An overdraft now covers expenses.')
    if (closing >= 0 && opening < 0) note(c, day, 'Paid off the household overdraft.')
    const utility =
      73 +
      (c.work === null ? -23 : 5) +
      Math.max(-22, Math.min(12, closing / 25000)) -
      0.22 * c.commute +
      Math.min(10, (available - consumption) / 360)
    c.happiness = two(Math.max(0, Math.min(100, c.happiness * 0.86 + utility * 0.14)))
    happiness += c.happiness
    savings += closing
    gross += pay
    demand += consumption
    tax += withheld
    spending += universal + benefit + subsidy
    w.external += rent + transport + subsidy
  }
  w.congestion = 0.8 * w.congestion + (0.2 * car) / n
  const sales = clearFirms(w, demand)
  spending += sales.public
  w.treasury += tax - spending
  const metrics = {
    day,
    savings: two(savings / n / 100),
    income: two(gross / n / 100),
    unemployment: two((100 * unemployed) / n),
    revenue: sales.total / 100,
    spending: spending / 100,
    balance: w.treasury / 100,
    wellbeing: two(happiness / n),
    commute: two(minutes / n),
    emissions: two(emissions),
    car,
    transit,
    walk,
    home: n - car - transit - walk,
  }
  w.history.push(metrics)
  if (w.pending.length) {
    // Only parameters still in effect when the tick starts are parents.
    const inputs = w.pending.filter((id) => Object.values(w.inputs).includes(id))
    w.pending = []
    const previous = w.history[day - 1]
    const mobility = inputs.filter((id) =>
      Object.entries(w.inputs).some(
        ([key, value]) => value === id && ['fuel', 'fare', 'remote', 'capacity'].includes(key),
      ),
    )
    const parents = inputs.filter((id) => !mobility.includes(id))
    if (mobility.length) {
      const travel = record(
        w,
        'Travel choices recalculated',
        `${changed} residents switched modes. Transit trips: ${previous.transit} → ${transit}. Choices also depend on capacity and individual preferences.`,
        { parents: mobility, before: previous.transit, after: transit },
      )
      parents.push(travel)
      if (sample >= 0) {
        const person = citizens[sample]
        record(
          w,
          person.name + ' · travel decision',
          `Now using ${person.mode}. Return cost changed from $${oldCost.toFixed(2)} to $${person.transportCost.toFixed(2)}.`,
          { parents: [travel], citizen: sample, before: oldCost, after: person.transportCost },
        )
      }
    }
    record(
      w,
      'Household budgets settled',
      `Average savings moved from $${previous.savings.toFixed(2)} to $${metrics.savings.toFixed(2)} after earnings, transfers and expenses. Several factors enter this calculation.`,
      { before: previous.savings, after: metrics.savings, parents },
    )
  } else if (day && day % 7 === 0) {
    const old = w.history[day - 7]
    if (day % 28 === 7) {
      record(
        w,
        'Weekly transport survey',
        `${transit} transit commuters today, compared with ${old.transit} a week earlier. ${car} drove and ${walk} walked.`,
        { before: old.transit, after: transit },
      )
    } else if (day % 28 === 14) {
      record(
        w,
        'Labor market review',
        `${unemployed} residents seeking work. Unemployment moved from ${old.unemployment}% to ${metrics.unemployment}% over seven days.`,
        { before: old.unemployment, after: metrics.unemployment },
      )
    } else if (day % 28 === 21) {
      record(
        w,
        'Business receipts',
        `Daily sales total $${metrics.revenue.toFixed(2)}, against $${old.revenue.toFixed(2)} a week earlier.`,
        { before: old.revenue, after: metrics.revenue },
      )
    } else {
      record(
        w,
        'Treasury bulletin',
        `Today's outlays: $${metrics.spending.toFixed(2)}. The treasury balance moved by $${(metrics.balance - old.balance).toFixed(2)} over seven days.`,
        { before: old.balance, after: metrics.balance },
      )
    }
  }
}

/** Households buy a composite basket from the local production pool.
 * Domestic sales are allocated by labor share with exact residual cents.
 * Overseas contracts, imported inputs and rent clear through external. */
function clearFirms(w: Economy, demand: number) {
  let workers = 0,
    publicCost = 0,
    total = 0
  for (const b of w.buildings) if (employer(b) && b.type !== 'Civic') workers += b.occupants
  if (!workers) w.external += demand
  for (const b of w.buildings) {
    b.traffic = two(b.traffic)
    const f = w.firms[b.id]
    b.revenue = b.profit = 0
    if (!employer(b) || f.closed) continue
    const count = b.occupants
    const liters = b.type === 'Factory' ? 3.4 : b.type === 'Retail' ? 2.5 : 1.6
    const costs = Math.round(count * (1190 + 100 * liters * w.policy.fuel) + b.capacity * 410)
    const expenses = f.payroll + costs
    let revenue: number
    w.external += costs
    if (b.type === 'Civic') {
      revenue = expenses
      publicCost += revenue
    } else {
      const fuel = w.inputs.fuel
      if (count && fuel !== undefined && f.fuelInputs.at(-1) !== fuel) f.fuelInputs.push(fuel)
      const domestic = workers ? Math.round((demand * count) / workers) : 0
      demand -= domestic
      workers -= count
      const productivity = 0.79 + 0.11 * draw(w.config.seed, b.id, 0, 17)
      const exports = Math.round(
        f.payroll * productivity * (0.97 + 0.06 * draw(w.config.seed, b.id, w.day, 18)),
      )
      w.external -= exports
      revenue = domestic + exports
    }
    b.revenue = revenue / 100
    b.profit = (revenue - expenses) / 100
    f.cash += revenue - expenses
    f.earnings += revenue - expenses
    f.workerDays += count
    total += revenue
  }
  return { total, public: publicCost }
}
