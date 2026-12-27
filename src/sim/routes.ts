export const SIDE = 12
export const PLOTS = SIDE * SIDE
export const BRIDGES = [1, 5, 8, 11] as const
const routes: (readonly number[] | undefined)[] = new Array(PLOTS * PLOTS)

/** Exact shortest path on the unit grid split by the river. A shortest
 * cross-river path uses just one bridge. Prefer the bridge nearest the
 * midpoint when several bridges give the same total number of blocks. */
export function route(from: number, to: number): readonly number[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    Math.min(from, to) < 0 ||
    Math.max(from, to) >= PLOTS
  )
    throw new RangeError('Route endpoints must be valid plots')
  const index = from * PLOTS + to
  const cached = routes[index]
  if (cached) return cached
  let x = from % SIDE,
    y = Math.floor(from / SIDE)
  const endX = to % SIDE,
    endY = Math.floor(to / SIDE)
  const path = [from]
  function eastWest(target: number) {
    while (x !== target) {
      x += Math.sign(target - x)
      path.push(y * SIDE + x)
    }
  }
  if (y <= 6 !== endY <= 6) {
    const mid = (x + endX) / 2
    const bridge = BRIDGES.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a))
    eastWest(bridge)
  } else if ((from + to) % 2) eastWest(endX)
  while (y !== endY) {
    y += Math.sign(endY - y)
    path.push(y * SIDE + x)
  }
  eastWest(endX)
  routes[index] = Object.freeze(path)
  return path
}

/** One-way distance in km. A bridge also spans the river basin. */
export function distance(from: number, to: number): number {
  return (route(from, to).length - 1) * 0.7 + (from < 84 !== to < 84 ? 1.3 : 0)
}
