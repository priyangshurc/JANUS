/** Reproduce docs/RESEARCH.md with node --import tsx experiments/fuel.ts */
import { writeFileSync } from 'node:fs'
import { BASE, MODEL } from '../src/lab'
import type { Mode, Policy } from '../src/model'
import { createWorld, DEFAULT_POLICY, intervene, step, validateWorld } from '../src/sim'

const changes = {
  baseline: {},
  moderate: { fuel: 2.25 },
  shock: { fuel: 3 },
  severe: { fuel: 4.5 },
  free: { fuel: 3, fare: 0 },
  expanded: { fuel: 3, capacity: 2 },
  expandedFree: { fuel: 3, fare: 0, capacity: 2 },
} satisfies Record<string, Partial<Policy>>

const metrics = [
  'car',
  'transit',
  'walk',
  'emissions',
  'savings',
  'unemployment',
  'revenue',
  'spending',
] as const
type Arm = keyof typeof changes
type Metric = (typeof metrics)[number]
const arms = Object.keys(changes) as Arm[]
const seeds = Array.from({ length: 12 }, (_, i) => BASE.seed + i)
const warmup = 30,
  duration = 180,
  averageDays = 30
const round = (n: number) => +n.toFixed(4)
const mean = (series: number[]) => series.reduce((a, b) => a + b, 0) / series.length
const modes: Mode[] = ['Car', 'Transit', 'Walk', 'Home']
const matrix = () => modes.map(() => modes.map(() => 0))
const modePairs = { firstDay: matrix(), endpoint: matrix() }
const modeIndex = (mode: Mode) => modes.indexOf(mode)

const runs = seeds.map((seed) => {
  const common = createWorld({ ...BASE, seed })
  step(common, warmup)
  // Compare the same people under the two fares, first before employment
  // paths can diverge and again after all 180 days of feedback.
  const shock = { firstDay: [] as number[], endpoint: [] as number[] }
  return arms.map((arm) => {
    const w = structuredClone(common)
    if (arm !== 'baseline') intervene(w, changes[arm])
    for (const period of ['firstDay', 'endpoint'] as const) {
      step(w, period === 'firstDay' ? 1 : duration - 1)
      if (arm === 'shock') shock[period] = w.citizens.map((c) => modeIndex(c.mode))
      if (arm === 'free')
        for (const c of w.citizens) modePairs[period][shock[period][c.id]][modeIndex(c.mode)]++
    }
    validateWorld(w)
    const days = w.history.slice(-averageDays)
    return {
      seed,
      arm,
      endpoint: metrics.map((m) => w.history[w.day][m]),
      lastMonth: metrics.map((m) => round(mean(days.map((row) => row[m])))),
    }
  })
})

// Contrast within each seed first. The independent unit for uncertainty
// estimates is a seed, never a simulated household, day or branch.
function difference(left: Arm, right: Arm, metric: Metric, period: 'endpoint' | 'lastMonth') {
  const i = metrics.indexOf(metric)
  const pairs = runs.map(
    (row) => row[arms.indexOf(left)][period][i] - row[arms.indexOf(right)][period][i],
  )
  const delta = mean(pairs)
  const variance = pairs.reduce((s, v) => s + (v - delta) ** 2, 0) / (pairs.length - 1)
  return [delta, Math.sqrt(variance / pairs.length), Math.min(...pairs), Math.max(...pairs)].map(round)
}

const contrasts = (
  [
    ['shock', 'baseline'],
    ['free', 'shock'],
    ['expandedFree', 'expanded'],
  ] as const
).flatMap(([left, right]) =>
  metrics.map((metric) => ({
    left,
    right,
    metric,
    endpoint: difference(left, right, metric, 'endpoint'),
    lastMonth: difference(left, right, metric, 'lastMonth'),
  })),
)

const evidence = {
  model: MODEL,
  city: BASE,
  defaults: DEFAULT_POLICY,
  changes,
  seeds,
  warmup,
  duration,
  averageDays,
  metrics,
  runs: runs.flat(),
  contrastColumns: ['meanDifference', 'standardError', 'min', 'max'],
  contrasts,
  modePairs: {
    modes,
    rows: 'shock',
    columns: 'free',
    aggregation: 'count across all seeds',
    ...modePairs,
  },
}
writeFileSync(
  new URL('./fuel.json', import.meta.url),
  JSON.stringify(evidence, null, 2).replace(
    /\[\s+((?:-?[0-9.]+,\s+)+-?[0-9.]+)\s+\]/g,
    (_, numbers: string) => '[' + numbers.replace(/\s+/g, ' ') + ']',
  ) + '\n',
)
console.table(
  arms.map((arm, i) => ({
    arm,
    ...Object.fromEntries(
      metrics.map((metric, j) => [metric, round(mean(runs.map((row) => row[i].endpoint[j])))]),
    ),
  })),
)
console.table(
  contrasts.map(({ left, right, metric, endpoint, lastMonth }) => ({
    left,
    right,
    metric,
    delta: endpoint[0],
    se: endpoint[1],
    min: endpoint[2],
    max: endpoint[3],
    trailingMeanDelta: lastMonth[0],
  })),
)
