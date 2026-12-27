import type { Policy, World } from './model'
import { intervene, step } from './sim'

/** A due boundary is the number of the last settled day, so a decision at
 * boundary 30 changes the day-31 clearing. Completed plans are retained for forks. */
export type Plan = {
  created: number
  begin: number
  end: number | null
  patch: Partial<Policy>
  undo: Partial<Policy>
}
type Timed = { world: World; plans?: Plan[] }

export const pendingPlan = (b: Timed) => b.plans?.find((p) => (p.end ?? p.begin) > b.world.day)

export function schedule(
  b: Timed,
  patch: Partial<Policy>,
  delay: number,
  duration: number,
  limit: number,
) {
  const w = b.world
  const begin = w.day + delay
  if (
    !Number.isInteger(delay) ||
    !Number.isInteger(duration) ||
    delay < 0 ||
    duration < 0 ||
    begin >= limit ||
    begin + duration > limit
  )
    throw Error('Choose a policy window within the simulation horizon.')
  if (pendingPlan(b))
    throw Error('A timed policy is already in progress. Finish it before applying another change.')
  if (w.changes.length + (duration ? 2 : 1) > 1000) throw Error('Policy history is full.')
  const undo: Partial<Policy> = {}
  for (const k of Object.keys(patch) as (keyof Policy)[]) undo[k] = w.policy[k]
  if (!delay) intervene(w, patch)
  if (delay || duration) {
    b.plans ??= []
    b.plans.push({
      created: w.day,
      begin,
      end: duration ? begin + duration : null,
      patch: { ...patch },
      undo,
    })
  }
}

export function advance(b: Timed, target: number) {
  const w = b.world,
    p = pendingPlan(b)
  if (p) {
    if (w.day < p.begin && target >= p.begin) {
      step(w, p.begin - w.day)
      intervene(w, p.patch)
    }
    if (p.end !== null && w.day < p.end && target >= p.end) {
      step(w, p.end - w.day)
      intervene(w, p.undo)
    }
  }
  if (target > w.day) step(w, target - w.day)
}
