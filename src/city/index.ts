import * as T from 'three'
import type { City, CityOptions, Quality } from '../model'
import { anchored, generate, M, type Layout } from './layout'
import { createGL, type State } from './render'
import { createCPU } from './fallback'

type Pose = { x: number; y: number; z: number; distance: number; yaw: number; pitch: number }
const initial = (): Pose => ({ x: 92, y: 80, z: 175, distance: 1350, yaw: 0.515, pitch: 0.45 })
const fidelity: Record<Quality, number> = { Low: 0.78, Medium: 1, High: 1.35, Ultra: 2 }
const bound = T.MathUtils.clamp

export function createCity(container: HTMLElement, options: CityOptions): City {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;cursor:grab'
  canvas.setAttribute(
    'aria-label',
    'Interactive city. Drag to orbit, shift-drag to pan, scroll to zoom, click a building to inspect.',
  )
  container.append(canvas)
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const view = gl ? createGL(canvas, gl) : createCPU(canvas)
  const eye = new T.PerspectiveCamera(42, 1, 1.5, 8300)
  let layout: Layout,
    state: State,
    signature = ''
  const boxes: { id: number; box: T.Box3 }[] = []
  let pose = initial(),
    target = initial()
  let orbit = false,
    dirty = true,
    sizeDirty = true
  let width = 1,
    height = 1,
    frame = 0,
    since = performance.now(),
    prev = since,
    frames = 0,
    clock = 0
  let scale = 1,
    statsAt = 0
  const listen = new AbortController()
  const observer = new ResizeObserver(() => {
    sizeDirty = true
  })
  observer.observe(container)

  function project() {
    const point = new T.Vector3()
    const positions = layout.pins.map((p) => {
      point.set(p.x, p.y + 3, p.z).project(eye)
      return {
        x: (point.x + 1) * width * 0.5,
        y: (1 - point.y) * height * 0.5,
        visible: Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1,
      }
    })
    options.onProject(positions)
  }
  let walking = false
  const animate = (now: number) => {
    frame = requestAnimationFrame(animate)
    if (!state || document.hidden) return
    const elapsed = now - prev
    if (!dirty && !sizeDirty && elapsed < (gl ? 15 : 65)) return
    if (!dirty && !sizeDirty && !walking && !(state.motion && (gl || orbit))) {
      // Keep still views idle. Idle time isn't counted as dropped frames.
      prev = now
      return
    }
    const dt = Math.min(0.09, elapsed * 0.001)
    prev = now
    if (sizeDirty) {
      width = Math.max(1, container.clientWidth)
      height = Math.max(1, container.clientHeight)
      eye.aspect = width / height
      eye.fov = 42 + Math.max(0, 1.3 - eye.aspect) * 24
      eye.updateProjectionMatrix()
      const quality = fidelity[state.quality]
      const dpr = Math.min(quality, devicePixelRatio * (state.quality === 'Ultra' ? 1.55 : 1))
      view.resize(width, height, scale * dpr)
      sizeDirty = false
      dirty = true
    }
    if (state.motion) {
      clock += dt
      if (orbit) target.yaw += dt * 0.076
    }
    let moved = false
    for (const k of Object.keys(target) as (keyof Pose)[]) {
      const diff = target[k] - pose[k]
      if (Math.abs(diff) < 0.00001) {
        pose[k] = target[k]
        continue
      }
      pose[k] += state.motion ? diff * (1 - Math.exp(-dt * 9)) : diff
      moved = true
    }
    walking = moved
    if (moved || dirty) {
      const { x, y, z, yaw, pitch, distance } = pose
      const r = distance * Math.cos(pitch)
      eye.position.set(x + Math.sin(yaw) * r, y + Math.sin(pitch) * distance, z + Math.cos(yaw) * r)
      eye.lookAt(x, y, z)
      eye.updateMatrixWorld()
      project()
    }
    const calls = view.draw(eye, clock, moved)
    dirty = false
    frames++
    if (now - since >= 1000 || !statsAt) {
      const fps = Math.round((frames * 1000) / Math.max(1, now - since))
      options.onStats({ fps: statsAt ? fps : 0, calls, renderer: view.name })
      if (
        statsAt &&
        state.motion &&
        gl &&
        elapsed < 350 &&
        now - since < 1250 &&
        state.quality !== 'Ultra' &&
        (moved || fps > 53)
      ) {
        const next = bound(scale + (fps < 24 ? -0.1 : fps > 53 ? 0.05 : 0), 0.74, 1)
        if (scale !== next) {
          scale = next
          sizeDirty = true
        }
      }
      statsAt = since = now
      frames = 0
    }
  }

  const ray = new T.Raycaster()
  function hit(x: number, y: number) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((x - r.left) * 2) / r.width - 1, 1 - ((y - r.top) * 2) / r.height),
      eye,
    )
    let nearest = -1,
      distance = Infinity
    const p = new T.Vector3()
    for (const { box, id } of boxes) {
      if (ray.ray.intersectBox(box, p)) {
        const d = p.distanceToSquared(eye.position)
        if (d < distance) {
          nearest = id
          distance = d
        }
      }
    }
    if (nearest !== -1) options.onSelect(nearest)
  }
  const touches = new Map<number, { x: number; y: number }>()
  let dragged = false
  const flags = { signal: listen.signal }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), flags)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      canvas.setPointerCapture(e.pointerId)
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      orbit = false
      dragged = touches.size > 1
      canvas.style.cursor = 'grabbing'
    },
    flags,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const from = touches.get(e.pointerId)
      if (!from) return
      const dx = e.clientX - from.x,
        dy = e.clientY - from.y
      if (!dragged && Math.hypot(dx, dy) < 4) return
      dragged = true
      if (touches.size > 1) {
        const other = Array.from(touches.values()).find((q) => q !== from)!
        const was = Math.hypot(from.x - other.x, from.y - other.y)
        const now = Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y))
        target.distance = bound((target.distance * was) / now, 115, 4600)
      } else if (e.shiftKey || e.buttons > 1 || target.pitch > 1.53) {
        const { yaw, distance } = target
        const d = (distance * 0.85) / height
        target.x = bound(target.x - d * (Math.cos(yaw) * dx + Math.sin(yaw) * dy), -920, 990)
        target.z = bound(target.z + d * (Math.sin(yaw) * dx - Math.cos(yaw) * dy), -850, 1130)
      } else {
        target.yaw -= dx * 0.0048
        target.pitch = bound(target.pitch + dy * 0.004, 0.16, 1.51)
      }
      from.x = e.clientX
      from.y = e.clientY
      dirty = true
    },
    flags,
  )
  const leave = (e: PointerEvent) => {
    touches.delete(e.pointerId)
    if (!touches.size) canvas.style.cursor = 'grab'
  }
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!dragged && e.button === 0) hit(e.clientX, e.clientY)
      leave(e)
    },
    flags,
  )
  canvas.addEventListener('pointercancel', leave, flags)
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      target.distance = bound(
        target.distance * Math.exp(bound(e.deltaY, -240, 240) * 0.00135),
        115,
        4600,
      )
      dirty = true
    },
    { ...flags, passive: false },
  )
  frame = requestAnimationFrame(animate)

  return {
    update(next) {
      const key = next.seed + ':' + next.buildings.map((b) => b.type[0] + b.type[1] + b.type[2]).join('')
      const changed = key !== signature
      if (changed) {
        layout = generate(next.buildings, next.seed)
        signature = key
        boxes.length = 0
        for (const b of layout.parts)
          if (b.id >= 0 && (b.mode === M.glass || b.mode === M.stone)) {
            boxes.push({
              id: b.id,
              box: new T.Box3().setFromCenterAndSize(
                new T.Vector3(b.x, b.y, b.z),
                new T.Vector3(b.w, b.h, b.d),
              ),
            })
          }
        for (const b of next.buildings) {
          const p = anchored(b.id)
          boxes.push({
            id: b.id,
            box: new T.Box3().setFromCenterAndSize(
              new T.Vector3(p.x, 1, p.z),
              new T.Vector3(130, b.type === 'Park' ? 16 : 3, 125),
            ),
          })
        }
      }
      if (state?.quality !== next.quality) {
        scale = 1
        sizeDirty = true
      }
      state = next
      view.set(layout, state, changed)
      dirty = true
    },
    camera(mode, id) {
      orbit = mode === 'orbit' && !orbit
      if (mode === 'reset' || mode === 'top') {
        target = initial()
        if (mode === 'top')
          target = {
            ...target,
            yaw: 0,
            pitch: 1.565,
            distance: 3480,
            z: 304,
            x: width > 1100 ? 375 : 70,
          }
        pose.yaw =
          target.yaw + Math.atan2(Math.sin(pose.yaw - target.yaw), Math.cos(pose.yaw - target.yaw))
      }
      if (mode === 'focus' && id != null && layout?.pins[id]) {
        const p = layout.pins[id]
        const distance = Math.max(335, p.y * 2.18)
        const pitch = 0.64
        const offset = width > 920 ? distance * 0.1 : 0
        target = {
          x: p.x + Math.cos(target.yaw) * offset,
          z: p.z - Math.sin(target.yaw) * offset,
          y: p.y * 0.51,
          distance,
          yaw: target.yaw,
          pitch,
        }
      }
      if (mode === 'zoomIn' || mode === 'zoomOut') {
        target.distance = bound(target.distance * (mode === 'zoomIn' ? 0.75 : 1.333), 115, 4600)
      }
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      listen.abort()
      view.dispose()
      canvas.remove()
    },
  }
}
