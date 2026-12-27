import type { Building } from '../model'
import { BRIDGES, SIDE } from '../sim/routes'

// A plot represents one named complex. The road graph uses intersections at
// the southwest corners. Scenic blocks beyond the core have no model ID.
export const size = 140
export const gap = 260
export const bank = 210
export const river = (x: number) => 158 * Math.sin(x / 420)
export const column = (x: number) => (x - 5) * size
export const row = (y: number) => (y - 5) * size + (y > 6 ? gap : 0)
export const anchored = (id: number) => {
  const x = column(id % SIDE)
  return { x, z: row(Math.floor(id / SIDE)) + river(x) }
}
export function rng(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}

export const M = { flat: 0, glass: 1, stone: 2, light: 3, asphalt: 4, tree: 5, neon: 6 } as const
export interface Solid {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  color: number
  mode: number
  id: number
  slope: number
  rise: number
  round: boolean
  detail: number
}
export interface Lamp {
  x: number
  y: number
  z: number
  color: number
  radius: number
}
export interface Road {
  x: number
  z: number
  dx: number
  dz: number
  id: number
  bridge: boolean
}
export interface Layout {
  parts: Solid[]
  lights: Lamp[]
  roads: Road[]
  pins: { x: number; y: number; z: number }[]
}
const cream = 0xffbd68,
  orange = 0xff782e,
  ice = 0x6edfff
const blue = 0x426184,
  steel = 0x635f69,
  indigo = 0x334762
const trim = 0x8994aa,
  roof = 0x455467,
  pale = 0x7d8793
const trees = [0x164139, 0x203c3a, 0x315349, 0x133134, 0x485b3a]
const walls = [0x40526b, 0x535865, 0x796b66, 0x6c748a, 0x57627b, 0x35465a]
const curtain = [0x214260, 0x27597c, 0x355779, 0x244259, 0x2e4e64]
const street = 17

export function generate(buildings: Building[], seed: number): Layout {
  const parts: Solid[] = [],
    lights: Lamp[] = [],
    roads: Road[] = []
  const pins: Layout['pins'] = []
  let random = rng(seed),
    id = -1,
    detail = 0
  const pick = <T>(a: T[]) => a[Math.floor(random() * a.length)]
  const add = (
    x: number,
    base: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    mode: number = M.flat,
    slope = 0,
    round = false,
    rise = 0,
  ) => {
    parts.push({ x, y: base + h / 2, z, w, h, d, color, mode, id, slope, rise, round, detail })
  }
  const lamp = (x: number, y: number, z: number, color: number, radius: number) =>
    lights.push({ x, y, z, color, radius })
  const tree = (x: number, z: number, s = 1) => {
    const r = (2.7 + random() * 3.3) * s
    add(x, 1.3, z, r * 2, 2.65 * r, r * 2, pick(trees), M.tree)
  }
  const block = (i: number, j: number) => {
    const x = column(i),
      dz = row(j)
    const left = x - 70,
      right = x + 70
    const slope = (river(right) - river(left)) / size
    const z = dz + (river(right) + river(left)) * 0.5
    const here = (u: number, v: number) => z + u * slope + v
    const core = i >= 0 && i < SIDE && j >= 0 && j < SIDE
    const boulevard = i === 5 || i === 8 || i === 1 || i === 11
    // On the south bank roads border the far side, away from the river.
    const asphalt = 0x182338,
      isBridge = BRIDGES.some((c) => c === i)
    const width = boulevard ? 21 : street
    const sZ = here(-70, 70),
      eZ = here(70, 70)
    add(x, -9, z, 140.15, 8.95, 140.15, asphalt, M.flat, slope)
    add(x, 0, z, 140 - width, 1.15, 123, 0x404955, M.flat, slope)
    if (core) {
      roads.push({ x: left, z: sZ, dx: size, dz: eZ - sZ, id: j * SIDE + i, bridge: false })
      roads.push({ x: left, z: sZ - size, dx: 0, dz: size, id: j * SIDE + i, bridge: false })
    }
    const main = j === 6 || j === 4 || j === 8
    const strip = main || boulevard ? 0xff9235 : 0x9f6641
    if (core || Math.max(Math.abs(i - 5), Math.abs(j - 5)) <= 10) {
      const sW = width / 2
      for (const side of [-1, 1]) {
        add(left + side * (sW - 0.65), 0, sZ - 70, 0.52, 0.13, 119, strip, M.light)
        add(x, 0, here(0, 70 + side * 7.8), 119, 0.13, 0.46, strip, M.light, slope)
      }
      if (boulevard) add(left, 0, sZ - 70, 1.65, 0.3, 122, 0x95895f)
      if (main) add(x, 0, here(0, 70), 119, 0.16, 1.35, orange, M.light, slope)
      for (let l = 0; l < (core ? 4 : 2); l++) {
        const s = 17 + l * (core ? 35 : 71)
        const sign = l % 2 ? -1 : 1
        const a = left + sign * sW,
          b = sZ - s
        const c = left + s,
          d = sZ + s * slope + sign * 7.9
        if (core) {
          detail = 1
          add(a, 0, b, 0.35, 6, 0.35, trim)
          add(c, 0, d, 0.35, 6, 0.35, trim)
          add(a, 5.9, b, 1.4, 0.6, 1.4, cream, M.light)
          add(c, 5.9, d, 1.4, 0.6, 1.4, cream, M.light)
          detail = 0
        }
        lamp(a, 6.6, b, cream, boulevard ? 33 : 21)
        lamp(c, 6.6, d, orange, main ? 34 : 24)
      }
      if (core) {
        detail = 1
        for (let k = 0; k < 8; k++) {
          add(left - 6 + k * 1.7, 0.03, sZ - 12, 0.63, 0.12, 3.4, trim)
          add(left + 13, 0.03, sZ - 6 + k * 1.7, 3.6, 0.12, 0.63, trim)
          add(left - 1, 0.03, sZ - 23 - k * 13, 0.35, 0.12, 6, cream)
          add(x + 48 - k * 13, 0.03, here(48 - k * 13, 70), 6, 0.12, 0.35, cream, M.flat, slope)
        }
        if (main || boulevard) {
          // light rail shelters
          add(left + 24, 0.1, sZ - 9, 16, 3.5, 3.5, indigo, M.glass)
          add(left + 24, 3.6, sZ - 9, 17, 0.6, 4, ice, M.neon)
        }
        detail = 0
      }
    }
    if (j === 6 || j === 7) {
      const edge = here(0, j === 6 ? 70 : -70)
      add(x, -8, edge, 140, 8.65, 3, trim, M.flat, slope)
      add(x, 0.65, edge, 140, 0.54, 1.1, cream, M.light, slope)
      if (j === 7) {
        add(x, 0, edge + 4, 140, 0.06, 8, asphalt, M.flat, slope)
        if (core)
          roads.push({
            x: left,
            z: edge - slope * 70,
            dx: size,
            dz: slope * size,
            id: j * SIDE + i,
            bridge: false,
          })
      }
      if (core && !isBridge && !BRIDGES.some((c) => c === i + 1) && j === 6) {
        for (let a = -48; a < 62; a += 35) {
          add(x + a, -2, edge + 12 + a * slope, 6, 2, 32, steel)
          lamp(x + a, 1, edge + 27 + a * slope, cream, 9)
        }
      }
    }
    if (!core) {
      // A lower-detail ring extends the skyline without duplicating model data.
      const near = Math.max(Math.abs(i - 5), Math.abs(j - 5)) < 11
      const n = near ? 2 : 1
      // Pockets of height continue into the haze beyond the active district.
      const cluster =
        Math.exp(-((i - 2) ** 2 + (j + 2) ** 2) / 15) + Math.exp(-((i - 13) ** 2 + (j - 9) ** 2) / 13)
      const tier = random() < 0.3 ? 1 : 0.3
      for (let a = 0; a < n; a++) {
        const u = near ? (a - 0.5) * 58 : (random() - 0.5) * 52,
          v = (random() - 0.5) * 52
        const h = 14 + random() ** 2 * 117 * tier + cluster * (random() * 127 + 65)
        add(
          x + u,
          1,
          here(u, v),
          near ? 30 + random() * 19 : 46 + random() * 20,
          h,
          27 + random() * 39,
          pick(walls),
          M.stone,
        )
        if (h > 90) {
          add(x + u, h, here(u, v), 19, 18, 22, indigo, M.glass)
          lamp(x + u, h + 18, here(u, v), 0xff4821, 23)
        }
      }
      return
    }

    id = j * SIDE + i
    random = rng(Math.imul(seed ^ (id + 1), 0x9e3779b1))
    const type = buildings[id].type
    const glass = pick(curtain),
      masonry = pick(walls)
    const led = id === 64 ? 0x5aeaff : pick([cream, ice, 0x8cddff, 0x4bc0cf, 0xfa804b])
    let top = 0
    const pin = (x0: number, y0: number, z0: number) => {
      if (y0 >= top) {
        top = y0
        pins[id] = { x: x0, y: y0, z: z0 }
      }
    }
    const tower = (
      u: number,
      v: number,
      w: number,
      d: number,
      height: number,
      office: boolean,
      style = 0,
      curve = false,
    ) => {
      const a = x + u,
        b = here(u, v)
      const tone = office ? glass : masonry
      const material = office ? M.glass : M.stone
      const start = office ? 7 : 2
      pin(a, start + height, b)
      add(a, 1, b, w + 4, start + 3, d + 4, steel, M.glass, 0, curve)
      const levels = style === 1 ? 4 : style === 2 ? 2 : 1
      let y = start,
        tw = w,
        td = d
      for (let k = 0; k < levels; k++) {
        const q = levels === 4 ? [0.48, 0.28, 0.14, 0.1][k] : levels === 2 ? [0.74, 0.26][k] : 1
        const h = height * q
        add(a, y, b, tw, h, td, tone, material, 0, curve)
        add(a, y + h - 1.2, b, tw + 1, 1.7, td + 1, roof, M.flat, 0, curve)
        if (office) {
          add(a, y + h - 2.6, b, tw + 0.5, 1.5, td + 0.5, led, M.neon, 0, curve)
          if (!curve)
            for (const sign of [-1, 1]) {
              for (const side of [-1, 1]) {
                add(
                  a + (sign * tw) / 2,
                  y,
                  b + (side * td) / 2,
                  1.35,
                  h,
                  1.35,
                  style ? led : trim,
                  style ? M.neon : M.flat,
                )
              }
            }
        }
        y += h
        if (k < levels - 1) {
          tw *= 0.77
          td *= 0.77
        }
      }
      if (office && height > 150) {
        const u = curve ? tw * 0.28 : tw * 0.36
        for (let deck = 21; deck < height - 5; deck += 31) {
          if ((style === 1 && deck > height * 0.47) || (style === 2 && deck > height * 0.73)) break
          const lineColor = deck % 2 === 0 ? led : 0x315171
          add(a, start + deck, b, w + 0.6, 1.6, d + 0.6, lineColor, M.light, 0, curve)
        }
        for (const sign of [-1, 1]) {
          if (!curve)
            add(
              a + sign * u,
              start,
              b + d * 0.5 + 0.6,
              1.1,
              style === 1 ? height * 0.48 : height,
              1.45,
              led,
              M.neon,
            )
          add(a + sign * u, y, b, 2.5, 5 + random() * 9, 2.4, trim)
        }
        for (let k = -1; k <= 1; k++) {
          add(a + k * tw * 0.11, y, b - td * 0.33, 3.3, 5, 4, steel)
          add(a + k * tw * 0.11, y + 5, b - td * 0.33, 2.8, 1.2, 3, led, M.light)
        }
        lamp(a, y + 2, b, led, 32)
      }
      if (office && !curve && style !== 1) {
        for (let t = 1; t <= 5; t++) {
          const k = t / 6 - 0.5
          add(a + tw * k, start, b + td / 2, 1.24, height, 1.3, indigo)
          add(a + tw / 2, start, b + td * k, 1.3, height, 1.24, indigo)
        }
      }
      add(a, y, b, tw * 0.47, 3 + height * 0.03, td * 0.53, indigo, M.flat, 0, curve)
      if (office && (style === 1 || random() < 0.35)) {
        const aerial = style === 1 ? height * 0.17 : height * 0.08
        add(a, y, b, 2.1, aerial, 2.1, trim)
        add(a, y + aerial * 0.44, b, 0.92, aerial * 0.56, 0.92, led, M.neon)
        lamp(a, y + aerial, b, 0xff4220, 23)
      }
      detail = 1
      for (let k = 0; k < 3; k++) {
        add(a + (k - 1) * 5, y + 0.25, b + td * 0.35, 4, 1.4 + random() * 2, 3.5, trim)
      }
      if (!office) {
        // balcony bands
        for (let aY = 9; aY < height; aY += 8) {
          add(a, aY, b + d / 2, w * 0.89, 0.72, 2.3, roof)
          add(a + w / 2, aY, b, 2.2, 0.72, d * 0.9, roof)
        }
      }
      detail = 0
    }
    if (type === 'Office') {
      // Vary the architectural silhouette while preserving the landmark cluster.
      const fixed: Record<number, number> = {
        64: 339,
        65: 236,
        52: 184,
        53: 221,
        54: 282,
        63: 154,
        66: 142,
        51: 227,
        39: 125,
        40: 165,
        41: 265,
        42: 94,
      }
      const h = fixed[id] ?? 76 + random() ** 2 * 103
      const shift = id === 64 ? -14 : random() < 0.5 ? 18 : -18
      add(x, 1, z, 102, 10, 90, blue, M.glass, slope)
      tower(
        shift,
        -14,
        id === 64 ? 61 : 50,
        id === 64 ? 58 : 51,
        h,
        true,
        id === 64 ? 1 : id % 3 === 0 ? 2 : 0,
        id % 4 === 1,
      )
      tower(-shift * 1.65, 30, 34, 30, h * (0.29 + random() * 0.32), true, 0, id % 3 === 1)
      if (random() < 0.64) tower(shift * 1.6, 32, 30, 25, h * 0.27, false)
    } else if (type === 'Park') {
      add(x, 1.15, z, 111, 0.46, 112, 0x27473a, M.flat, slope)
      add(x, 1.7, z, 103, 0.12, 3, trim, M.flat, slope)
      add(x, 1.7, z, 4, 0.12, 108, trim)
      add(x, 1.82, z, 28, 0.5, 28, 0x45839b, M.flat, 0, true)
      for (let k = 0; k < 56; k++) {
        const u = random() * 96 - 48,
          v = random() * 96 - 48
        if (Math.abs(u) > 6 && Math.abs(v) > 6 && Math.hypot(u, v) > 15) tree(x + u, here(u, v), 1.36)
      }
      pin(x, 11, z)
    } else if (type === 'Factory') {
      tower(-9, -9, 71, 60, 13, false)
      for (let k = -1; k <= 1; k++) {
        add(x + 26 * k, 15, here(26 * k, -15), 17, 2, 51, trim)
        add(x + 26 * k, 1, here(26 * k, 35), 20, 18, 20, pale, M.flat, 0, true)
      }
      for (let k = 0; k < 2; k++) {
        const tx = x + 40,
          tz = here(40, -33 + k * 23)
        add(tx, 1, tz, 10, 58, 10, steel, M.flat, 0, true)
        add(tx, 44, tz, 10.1, 6, 10.1, 0x994132, M.flat, 0, true)
        lamp(tx, 59, tz, 0xff3b32, 14)
      }
    } else if (type === 'Civic') {
      tower(0, -4, 83, 50, 27, false)
      for (let k = -4; k <= 4; k++) add(x + k * 8, 1, z + 26, 2.5, 27, 3, pale)
      if (id === 77) {
        // city hall drum and clock tower
        add(x, 29, z, 37, 16, 37, trim, M.stone, 0, true)
        add(x, 45, z, 32, 1, 32, cream, M.neon, 0, true)
        add(x, 46, z, 22, 14, 22, 0x518184, M.flat, 0, true)
        add(x, 60, z, 2, 18, 2, trim)
        pin(x, 60, z)
      } else if (id === 69) {
        add(x, 13, z + 28, 13, 4, 2, 0xff5454, M.neon)
        add(x, 8, z + 28, 4, 14, 2, 0xff5454, M.neon)
      }
    } else if (type === 'Retail') {
      tower(-3, -16, 76, 43, 17 + random() * 17, true)
      for (let k = -2; k <= 2; k++) {
        const u = k * 19
        add(x + u, 1, here(u, 32), 17, 9, 31, masonry, M.glass)
        add(x + u, 8, here(u, 47.5), 16, 1.6, 1, pick([cream, 0xee8572, ice, 0xffc068]), M.neon)
      }
    } else {
      const height = 19 + random() ** 1.9 * (j <= 5 ? 86 : 57)
      for (let k = 0; k < 4; k++) {
        const u = k % 2 === 0 ? -27 : 27
        const v = k < 2 ? -27 : 27
        tower(u, v, 28 + random() * 13, 26 + random() * 11, height * (0.5 + random() * 0.7), false)
      }
    }
    for (let k = 0; k < 8; k++) {
      const u = -48 + 14 * k
      tree(x + u, here(u, 53), 0.85)
      if (k % 2) tree(x + 51, here(51, u))
    }
    id = -1
  }
  for (let j = -13; j <= 23; j++) for (let i = -13; i <= 23; i++) block(i, j)

  for (const i of BRIDGES) {
    const x = column(i) - 70,
      z = bank + river(x)
    const hero = i === 5
    const width = hero ? 31 : 23,
      tall = hero ? 91 : 47
    const paint = hero ? 0xe5b784 : trim
    roads.push({ x, z, dx: 0, dz: gap, id: i + SIDE * 6, bridge: true })
    add(x, -4, z + gap / 2, width, 4.5, gap, 0x394054)
    add(x, 0.5, z + gap / 2, 1, 0.45, gap, cream, M.light)
    if (i === 8 || i === 11) {
      for (const side of [-1, 1]) {
        const a = x + side * (width / 2 - 0.5)
        add(a, 0.5, z + gap / 2, 1.4, 1, gap, cream, M.light)
        for (let k = 0; k <= 23; k++) lamp(a, 2, z + (gap * k) / 23, cream, 18)
        for (let arch = 0; arch < 2; arch++) {
          for (let k = 0; k < 18; k++) {
            const l = gap / 36,
              t = z + (arch * 18 + k) * l
            const archHeight = (n: number) => 1 + (i === 8 ? 25 : 11) * Math.sin((Math.PI * n) / 18)
            const h = archHeight(k),
              p = archHeight(k + 1)
            add(
              a,
              (h + p) / 2,
              t + l * 0.5,
              1.65,
              2,
              l,
              hero ? trim : ice,
              M.light,
              0,
              false,
              (p - h) / l,
            )
            add(a, 0.6, t, 0.7, h, 0.7, trim)
          }
        }
      }
      add(x, -10, z + gap / 2, width + 4, 10, 10, roof)
      continue
    }
    for (const s of [-1, 1]) {
      const anchor = z + gap * (0.5 + s * 0.254)
      add(x, -10, anchor, width + 4, 10, 14, roof)
      add(x, tall * 0.86, anchor, width, 4, 5, paint)
      for (const side of [-1, 1]) {
        const a = x + side * (width / 2 - 1)
        add(a, 0, anchor, 4.5, tall, 5, paint)
        add(a + 1.95, 1, anchor + 1.95, 0.9, tall, 0.9, cream, M.neon)
        lamp(a, tall, anchor, cream, 20)
        if (s === 1) {
          add(a, 0.55, z + gap / 2, 1.8, 1, gap, cream, M.light)
          for (let k = 0; k <= 19; k++) lamp(a, 3, z + (gap * k) / 19, cream, 23)
        }
        for (const dir of [-1, 1]) {
          const span = gap * (dir === s ? 0.246 : 0.254)
          for (let k = 1; k <= 11; k++) {
            const step = k / 11
            const end = anchor + dir * step * span
            const h = dir === s ? tall * (1 - step * 0.96) : 9 + (tall - 9) * (1 - step) ** 2
            const prev =
              dir === s ? tall * (1 - ((k - 1) / 11) * 0.96) : 9 + (tall - 9) * (1 - (k - 1) / 11) ** 2
            // Line geometry with vertical shear along local z.
            add(
              a,
              (h + prev) / 2,
              end - (dir * span) / 22,
              1,
              1.1,
              span / 11,
              cream,
              M.neon,
              0,
              false,
              ((h - prev) * 11) / (dir * span),
            )
            if (k % 2) add(a, 1, end, 0.58, h - 0.7, 0.58, paint)
          }
        }
      }
    }
  }
  return { parts, lights, roads, pins }
}
