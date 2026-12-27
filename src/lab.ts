import { advance, schedule, type Plan } from './schedule'
import type { Config, Metrics, Policy, World } from './model'
import { createWorld, intervene, step, validateWorld, LIMITS, DEFAULT_POLICY } from './sim'

export const MODEL = 'janus/1'
export const BASE: Config = { name: 'Port Aurora', seed: 2049, population: 5000, preset: 'delta' }
export const palette = ['#58e4ff', '#ad93ff', '#ffb567', '#50e2a1', '#ff7797', '#769cff']
export const presets = [
  {
    name: 'The Fuel Crisis',
    desc: 'Double the price per litre. Test whether free fares offset the shock.',
    arms: ['Fuel shock', 'Free transit'],
    patches: [{ fuel: 3 }, { fuel: 3, fare: 0 }],
  },
  {
    name: 'Income floor',
    desc: 'Compare two daily universal transfers against the same tax base.',
    arms: ['$5 daily', '$15 daily'],
    patches: [{ ubi: 5 }, { ubi: 15 }],
  },
  {
    name: 'Remote work',
    desc: 'Vary remote participation and measure travel demand.',
    arms: ['25% remote', '60% remote'],
    patches: [{ remote: 0.25 }, { remote: 0.6 }],
  },
  {
    name: 'Housing pressure',
    desc: 'Compare higher and lower rent with no other changes.',
    arms: ['Rent +30%', 'Rent −30%'],
    patches: [{ rent: 1.3 }, { rent: 0.7 }],
  },
  {
    name: 'Transit access',
    desc: 'Remove fares, then test double capacity at zero fare.',
    arms: ['Free fares', 'More buses'],
    patches: [{ fare: 0 }, { fare: 0, capacity: 2 }],
  },
] as { name: string; desc: string; arms: string[]; patches: Partial<Policy>[] }[]
export type Scenario = { config: Config; preset: number; duration: number; repeats: number }
export type Trial = { seed: number; arm: string; metrics: Metrics }
export type Study = { settings: Scenario; rows: Trial[] }
export type Branch = {
  id: number
  name: string
  color: string
  parent: number | null
  fork: number
  world: World
  plans?: Plan[]
}
export type DNA = {
  version: string
  active: number
  branches: (Omit<Branch, 'world'> & Pick<World, 'config' | 'changes' | 'day'>)[]
  study?: Study
}
export type Job =
  | { type: 'new'; config: Config; warm: number; patch?: Partial<Policy> }
  | { type: 'load'; dna: DNA }
  | { type: 'experiment'; settings: Scenario }
  | { type: 'advance'; days: number; sync: boolean }
  | { type: 'fork'; day: number; name: string; color: string }
  | { type: 'policy'; patch: Partial<Policy>; delay?: number; duration?: number }
  | { type: 'switch' | 'delete'; id: number }
  | { type: 'edit'; name: string; color: string }
export type Lab = { active: number; branches: Branch[]; study?: Study }
export const maxDay = 3650
export const end = (w: World) => w.history[w.day]
export function dna(lab: Lab): DNA {
  return structuredClone({
    version: MODEL,
    active: lab.active,
    branches: lab.branches.map(({ world, ...b }) => ({
      ...b,
      config: world.config,
      day: world.day,
      changes: world.changes,
    })),
    study: lab.study,
  })
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid world or parameters. Check the model version, range and input format.')
}
function integer(v: number, min = 0, max = maxDay) {
  check(Number.isInteger(v) && v >= min && v <= max)
}
function label(s: string) {
  check(typeof s === 'string' && s.trim().length > 0 && s.length <= 64)
}
export function configOK(c: Config) {
  integer(c.population, 100, 10000)
  integer(c.seed, 0, 4294967295)
  label(c.name)
  check(['green', 'industrial', 'delta'].includes(c.preset))
}
function patchOK(p: Partial<Policy>) {
  check(p && typeof p === 'object' && Object.keys(p).length)
  for (const [k, v] of Object.entries(p)) {
    check(Object.hasOwn(LIMITS, k) && Number.isFinite(v))
    const [lo, hi] = LIMITS[k as keyof Policy]
    check(v >= lo && v <= hi)
  }
}
function style(b: { name: string; color: string }) {
  label(b.name)
  check(typeof b.color === 'string' && /^#[\da-f]{6}$/i.test(b.color))
}
export function scenarioOK(s: Scenario) {
  configOK(s.config)
  integer(s.preset, 0, presets.length - 1)
  integer(s.repeats, 1, 12)
  integer(s.duration, 1, 365)
}
function start(config: Config, warm: number): Lab {
  configOK(config)
  integer(warm)
  const world = createWorld(config)
  step(world, warm)
  return {
    active: 0,
    branches: [{ id: 0, name: 'Baseline', color: palette[0], fork: 0, parent: null, world }],
  }
}
export function restore(input: DNA): Lab {
  check(input.version === MODEL && Array.isArray(input.branches))
  integer(input.branches.length, 1, 6)
  const root = input.branches[0]
  const sameConfig = (c: Config) =>
    c.seed === root.config.seed &&
    c.population === root.config.population &&
    c.preset === root.config.preset &&
    c.name === root.config.name
  check(root.id === 0 && root.parent === null && root.fork === 0)
  if (input.study) {
    scenarioOK(input.study.settings)
    check(sameConfig(input.study.settings.config))
  }
  const ids = new Map<number, DNA['branches'][number]>()
  let prev = -1
  for (const b of input.branches) {
    integer(b.id, prev + 1, 1000000)
    prev = b.id
    configOK(b.config)
    style(b)
    integer(b.day)
    integer(b.fork, 0, b.day)
    check(sameConfig(b.config))
    check(Array.isArray(b.changes) && b.changes.length <= 1000)
    let last = 0
    for (const c of b.changes) {
      integer(c.day, last, b.day)
      patchOK(c.patch)
      last = c.day
    }
    if (b !== root) {
      const parent = b.parent === null ? null : ids.get(b.parent)
      check(parent && parent.day >= b.fork)
      // A fork records the end-of-day state. Additional decisions on that day
      // may have been made independently in either branch after the split.
      const before = (x: typeof b) =>
        x.changes
          .filter((c) => c.day < b.fork)
          .map((c) => [
            c.day,
            Object.keys(c.patch)
              .sort()
              .map((k) => [k, c.patch[k as keyof Policy]]),
          ])
      check(JSON.stringify(before(parent)) === JSON.stringify(before(b)))
    }
    if (b.plans !== undefined) {
      check(Array.isArray(b.plans) && b.plans.length <= 1000)
      let prior = 0
      for (const p of b.plans) {
        integer(p.created, prior, b.day)
        integer(p.begin, p.created, maxDay - 1)
        if (p.end !== null) integer(p.end, p.begin + 1, maxDay)
        else check(p.begin > p.created)
        patchOK(p.patch)
        patchOK(p.undo)
        check(Object.keys(p.patch).sort().join() === Object.keys(p.undo).sort().join())
        const has = (day: number, patch: Partial<Policy>) =>
          b.changes.some(
            (c) =>
              c.day === day && Object.entries(patch).every(([k, v]) => c.patch[k as keyof Policy] === v),
          )
        if (p.begin <= b.day) check(has(p.begin, p.patch))
        if (p.end !== null && p.end <= b.day) check(has(p.end, p.undo))
        prior = p.end ?? p.begin
      }
      const lastPlan = b.plans.at(-1)
      if (lastPlan) {
        check(
          b.changes.length + Number(lastPlan.begin > b.day) + Number((lastPlan.end ?? 0) > b.day) <=
            1000,
        )
        if ((lastPlan.end ?? lastPlan.begin) > b.day) {
          // Derive the prior values independently of the file's rollback instruction.
          const seen = { ...DEFAULT_POLICY }
          for (const c of b.changes) {
            if (c.day > lastPlan.begin) check(false)
            if (c.day === lastPlan.begin && lastPlan.begin <= b.day && c === b.changes.at(-1)) break
            Object.assign(seen, c.patch)
          }
          for (const k of Object.keys(lastPlan.undo) as (keyof Policy)[])
            check(lastPlan.undo[k] === seen[k])
        }
      }
    }
    ids.set(b.id, b)
  }
  check(ids.has(input.active))
  const branches = input.branches.map(
    ({ config, changes, day, id, name, parent, fork, color, plans }) => {
      const w = createWorld(config)
      for (const c of changes) {
        if (c.day > w.day) step(w, c.day - w.day)
        intervene(w, c.patch)
      }
      if (day > w.day) step(w, day - w.day)
      validateWorld(w)
      return {
        id,
        name,
        color,
        parent,
        fork,
        world: w,
        ...(plans ? { plans: structuredClone(plans) } : {}),
      }
    },
  )
  // Recompute trial outcomes from settings. Imported statistics never become evidence.
  const study = input.study ? experiment(input.study.settings).study : undefined
  return { active: input.active, branches, ...(study ? { study } : {}) }
}
export function experiment(settings: Scenario, progress = (n: number) => {}): Lab {
  scenarioOK(settings)
  const { config, preset, repeats, duration } = settings
  const p = presets[preset],
    rows: Trial[] = []
  let branches: Branch[] = []
  for (let i = 0; i < repeats; i++) {
    const seed = (config.seed + i) >>> 0
    const common = start({ ...config, seed }, 30).branches[0].world
    for (let j = 0; j < 3; j++) {
      const w = structuredClone(common)
      if (j) intervene(w, p.patches[j - 1])
      for (let t = 0; t < duration; t += 20) {
        step(w, Math.min(20, duration - t))
        progress((i * 3 + j + Math.min(1, (t + 20) / duration)) / (repeats * 3))
      }
      const name = j ? p.arms[j - 1] : 'Baseline'
      rows.push({ seed, arm: name, metrics: { ...end(w) } })
      if (!i)
        branches.push({
          id: j,
          name,
          color: palette[j],
          parent: j ? 0 : null,
          fork: j ? 30 : 0,
          world: w,
        })
    }
  }
  return { active: 0, branches, study: { settings: structuredClone(settings), rows } }
}
export function run(lab: Lab, job: Job, progress?: (n: number) => void): Lab {
  if (job.type === 'new') {
    const lab = start(job.config, job.warm)
    if (job.patch) {
      patchOK(job.patch)
      intervene(lab.branches[0].world, job.patch)
    }
    return lab
  }
  if (job.type === 'load') return restore(job.dna)
  if (job.type === 'experiment') return experiment(job.settings, progress)
  const list = lab.branches
  const a = list.find((b) => b.id === lab.active)!
  switch (job.type) {
    case 'advance': {
      integer(job.days, 0, 365)
      const target = (job.sync ? Math.max(...list.map((b) => b.world.day)) : a.world.day) + job.days
      if (target > maxDay) throw Error('This timeline has reached the 3,650-day limit.')
      for (const b of list) if ((job.sync || b === a) && b.world.day < target) advance(b, target)
      break
    }
    case 'fork': {
      if (list.length >= 6)
        throw Error('Six universes are open. Save your work and remove one to continue.')
      integer(job.day, 0, a.world.day)
      style(job)
      const id = Math.max(...list.map((b) => b.id)) + 1
      const world =
        job.day === a.world.day
          ? structuredClone(a.world)
          : restore({
              version: MODEL,
              active: 0,
              branches: [
                {
                  id: 0,
                  name: 'History',
                  color: a.color,
                  parent: null,
                  fork: 0,
                  config: a.world.config,
                  day: job.day,
                  changes: a.world.changes.filter((c) => c.day <= job.day),
                },
              ],
            }).branches[0].world
      const plans = a.plans?.filter((p) => p.created <= job.day)
      list.push({
        id,
        name: job.name,
        color: job.color,
        parent: a.id,
        fork: job.day,
        world,
        ...(plans?.length ? { plans: structuredClone(plans) } : {}),
      })
      lab.active = id
      break
    }
    case 'policy': {
      patchOK(job.patch)
      schedule(a, job.patch, job.delay ?? 0, job.duration ?? 0, maxDay)
      break
    }
    case 'edit':
      style(job)
      a.name = job.name
      a.color = job.color
      break
    case 'switch':
      check(list.some((b) => b.id === job.id))
      lab.active = job.id
      break
    case 'delete': {
      check(list.length > 1 && list.some((b) => b.id === job.id))
      if (list.some((b) => b.parent === job.id))
        throw Error('Remove child timelines before their parent.')
      lab.branches = list.filter((b) => b.id !== job.id)
      if (job.id === lab.active) lab.active = lab.branches[0].id
      break
    }
  }
  return lab
}
