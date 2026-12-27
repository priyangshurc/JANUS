/** Address a draw by its purpose, agent and date. Skipping a decision in one
 * universe cannot shift the sequence consumed by other agents or future days. */
export function draw(seed: number, id: number, day: number, stream: number): number {
  let x =
    seed ^ Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(day + 1, 0x85ebca77) ^ Math.imul(stream, 0xc2b2ae3d)
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
