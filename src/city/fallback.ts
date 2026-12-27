import * as T from 'three'
import { M, type Layout } from './layout'
import { heat, type State, type View } from './render'

// Same layout and projection as the GPU renderer. Keep the CPU path deliberately
// simple on machines without WebGL2 (remote desktops, assistive browsers).
export function createCPU(canvas: HTMLCanvasElement): View {
  const ctx = canvas.getContext('2d')!
  let state: State
  let buildings: Layout['parts']
  let colors: number[][]
  const p = new T.Vector3()
  return {
    name: 'Canvas 2D',
    set(layout, next, changed) {
      state = next
      colors = heat(state)
      if (changed)
        buildings = layout.parts.filter(
          (b) =>
            b.mode === M.glass ||
            b.mode === M.stone ||
            (b.mode === M.tree && b.w > 8) ||
            b.w >= 120 ||
            b.d >= 260 ||
            b.mode === M.neon ||
            (b.id < 0 && b.h >= 35),
        )
    },
    resize(w, h, r) {
      canvas.width = w * Math.min(r, 1.4)
      canvas.height = h * Math.min(r, 1.4)
    },
    draw(camera) {
      const w = canvas.width,
        h = canvas.height
      const project = (x: number, y: number, z: number) => {
        p.set(x, y, z).project(camera)
        return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2]
      }
      const bg = ctx.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, state.night ? '#111d32' : '#506990')
      bg.addColorStop(0.68, state.night ? '#061224' : '#18425e')
      bg.addColorStop(1, '#081524')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      const eye = camera.position
      const axis = camera.getWorldDirection(p).clone()
      const dist = (a: Layout['parts'][number]) =>
        (a.x - eye.x) * axis.x + (a.z - eye.z) * axis.z + (a.y - eye.y) * axis.y
      const ground = (a: Layout['parts'][number]) => Number(a.w >= 120 || a.d >= 260)
      buildings.sort((a, b) => ground(b) - ground(a) || dist(b) - dist(a))
      const wall = (points: number[][], color: string, edge = false) => {
        ctx.fillStyle = color
        ctx.beginPath()
        for (const [x, y] of points) ctx.lineTo(x, y)
        ctx.closePath()
        ctx.fill()
        if (edge) {
          ctx.strokeStyle = '#a3723c'
          ctx.stroke()
        }
      }
      for (const b of buildings) {
        const [x, y] = project(b.x, b.y, b.z)
        if (p.z > 1 || x < -w * 0.3 || x > w * 1.3 || y < -h * 0.3 || y > h * 1.3) continue
        const plane = (l: number) =>
          [
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, -1],
          ].map(([u, v]) =>
            project(
              b.x + (u * b.w) / 2,
              b.y + (l * b.h) / 2,
              b.z + (v * b.d) / 2 + (b.slope * u * b.w) / 2,
            ),
          )
        const top = plane(1)
        if (ground(b)) {
          wall(top, b.w > 130 ? '#141b29' : '#212b3b', true)
          continue
        }
        const bot = plane(-1)
        const tile =
          b.id === state.selected
            ? '#60ddea'
            : b.id >= 0 && state.layer !== 'city'
              ? 'rgb(' + colors[b.id].join(',') + ')'
              : b.mode === M.tree
                ? '#20463e'
                : b.mode === M.neon
                  ? '#74deff'
                  : state.night
                    ? '#212f48'
                    : '#354761'
        for (const k of [eye.x > b.x ? 2 : 0, eye.z > b.z ? 1 : 3]) {
          const j = (k + 1) % 4
          wall([bot[k], top[k], top[j], bot[j]], tile)
          wall([bot[k], top[k], top[j], bot[j]], k % 2 ? '#07162f33' : '#07162f88')
          ctx.fillStyle = b.mode === M.glass ? '#9ed8ed' : '#ffc981'
          if (b.mode === M.glass || b.mode === M.stone) {
            for (let i = 1; i < b.h / 6; i++) {
              const a = (i * 6) / b.h
              const num = dist(b) < 1600 ? 6 : 2
              for (let m = 1; m <= num; m++) {
                if ((m * 7 + i * 17 + b.id) % 5 < 2) continue
                const u = m / (num + 1)
                const win = (t: number) =>
                  (1 - a) * (bot[k][t] * u + bot[j][t] * (1 - u)) +
                  a * (top[k][t] * u + top[j][t] * (1 - u))
                ctx.fillRect(win(0), win(1), 2, 1)
              }
            }
          }
        }
        wall(top, tile)
      }
      const mist = ctx.createLinearGradient(0, 0, 0, h * 0.57)
      mist.addColorStop(0, state.night ? '#111d32' : '#264367')
      mist.addColorStop(1, '#25436400')
      ctx.fillStyle = mist
      ctx.fillRect(0, 0, w, h)
      return 0
    },
    dispose() {},
  }
}
