import type { Metric } from './data'
import { presets, type Study, type Trial } from './lab'

export type Direction = 'min' | 'max'
export function preferredDirection(metric: Metric): Direction {
  return ['unemployment', 'spending', 'commute', 'emissions', 'car'].includes(metric) ? 'min' : 'max'
}

// Model outputs are integer counts or rounded to hundredths. Compare sums in
// hundredths so mathematically equal means share a rank, even for money.
const units = (x: number) => Math.round(x * 100)

export function rankTrials(study: Study, metric: Metric, direction: Direction, cap?: number) {
  const { settings, rows } = study
  const n = settings.repeats
  const names = ['Baseline', ...presets[settings.preset].arms]
  const seeds = Array.from({ length: n }, (_, i) => (settings.config.seed + i) >>> 0)
  const matched = names.map((arm) => {
    const bySeed = new Map<number, Trial>()
    for (const row of rows.filter((r) => r.arm === arm)) {
      if (bySeed.has(row.seed) || row.metrics.day !== 30 + settings.duration)
        throw Error('Duplicate seed or inconsistent trial date.')
      bySeed.set(row.seed, row)
    }
    return seeds.map((seed) => {
      const trial = bySeed.get(seed)
      if (!trial) throw Error('A trial is missing a matched seed.')
      return trial.metrics
    })
  })
  const results = matched.map((records, index) => {
    const values = records.map((r) => r[metric])
    const total = values.reduce((s, x) => s + units(x), 0)
    const pairs = records.map((r, i) => ({
      seed: seeds[i],
      delta: (units(r[metric]) - units(matched[0][i][metric])) / 100,
    }))
    const difference = pairs.reduce((s, p) => s + units(p.delta), 0) / (100 * n)
    const se =
      n > 1
        ? Math.sqrt(pairs.reduce((s, p) => s + (p.delta - difference) ** 2, 0) / (n * (n - 1)))
        : null
    const peak = Math.max(...records.map((r) => r.spending))
    return {
      arm: names[index],
      index,
      total,
      mean: total / (100 * n),
      min: Math.min(...values),
      max: Math.max(...values),
      peak,
      pairs,
      difference,
      se,
      eligible: cap === undefined || peak <= cap,
    }
  })
  results.sort(
    (a, b) =>
      Number(b.eligible) - Number(a.eligible) || (direction === 'min' ? 1 : -1) * (a.total - b.total),
  )
  let rank = 0
  return results.map((r, i) => {
    if (!i || r.total !== results[i - 1].total) rank = i + 1
    return { ...r, rank: r.eligible ? rank : null }
  })
}
