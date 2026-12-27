import { cpus, release, totalmem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { BASE, MODEL, dna, experiment, restore, type Lab } from '../src/lab'
import type { World } from '../src/model'
import { createWorld, step, validateWorld } from '../src/sim'

// Keep console work, validation and size accounting outside timed sections.
function measure<T>(operation: () => T): [T, number] {
  const start = performance.now()
  const value = operation()
  return [value, performance.now() - start]
}

const median = (values: number[]) =>
  Number(values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)].toFixed(3))
const samples = 3
const days = 30
function scalingTrial(population: number) {
  const [world, createMs] = measure(() => createWorld({ ...BASE, population }))
  const [, simulateMs] = measure(() => step(world, days))
  validateWorld(world)
  const [json, encodeMs] = measure(() => JSON.stringify(world))
  const [restored, decodeMs] = measure<World>(() => JSON.parse(json))
  validateWorld(restored)
  const [copy, cloneMs] = measure(() => structuredClone(world))
  validateWorld(copy)
  return {
    population,
    createMs,
    simulateMs,
    daysPerSecond: (1000 * days) / simulateMs,
    encodeMs,
    decodeMs,
    cloneMs,
    snapshotBytes: Buffer.byteLength(json),
  }
}

function experimentTrial() {
  const [lab, experimentMs] = measure(() =>
    experiment({ config: BASE, preset: 0, duration: 180, repeats: 1 }),
  )
  for (const branch of lab.branches) validateWorld(branch.world)
  const [json, encodeMs] = measure(() => JSON.stringify(dna(lab)))
  const [copy, restoreMs] = measure<Lab>(() => restore(JSON.parse(json)))
  if (JSON.stringify(lab) !== JSON.stringify(copy)) throw new Error('Scenario round trip differed')
  return {
    experimentMs,
    encodeMs,
    restoreMs,
    dnaBytes: Buffer.byteLength(json),
    outcomes: lab.study!.rows,
  }
}

function condensed<T extends Record<string, number>>(values: T[]) {
  return Object.fromEntries(
    Object.keys(values[0]).map((key) => [key, median(values.map((v) => v[key]))]),
  )
}

step(createWorld(BASE), 30)
const scaling = [100, 1000, 5000, 10000, 50000, 100000].map((population) =>
  condensed(Array.from({ length: samples }, () => scalingTrial(population))),
)
const trials = Array.from({ length: samples }, () => experimentTrial())
const showcase = condensed(trials.map(({ outcomes, ...timings }) => timings))
console.log(
  JSON.stringify(
    {
      model: MODEL,
      environment: {
        cpu: cpus()[0].model.trim(),
        logicalProcessors: cpus().length,
        platform: process.platform,
        release: release(),
        arch: process.arch,
        node: process.version,
        memoryGiB: Number((totalmem() / 2 ** 30).toFixed(2)),
      },
      base: BASE,
      samples,
      days,
      summary: 'median',
      scaling,
      showcase,
      outcomes: trials[0].outcomes,
      peakProcessMiB: Number((process.resourceUsage().maxRSS / 1024).toFixed(1)),
    },
    null,
    2,
  ),
)
