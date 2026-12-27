import * as T from 'three'
import type { City, Quality } from '../model'
import { bank, column, gap, type Layout, M, river, rng } from './layout'
import * as shader from './shaders'
import { pedestrians } from './pedestrians'

export type State = Parameters<City['update']>[0]
export type View = {
  set: (layout: Layout, state: State, changed: boolean) => void
  draw: (camera: T.PerspectiveCamera, time: number, moved: boolean) => number
  resize: (w: number, h: number, pixelRatio: number) => void
  dispose: () => void
  name: string
}

const triplet = (rgb: number) => [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255]
export function heat(state: State) {
  const values = state.buildings.map((b) =>
    state.layer === 'traffic'
      ? b.traffic
      : state.layer === 'revenue'
        ? Math.max(0, b.revenue)
        : b.occupants / Math.max(1, b.capacity),
  )
  const high = Math.max(1, ...values)
  return values.map((v) => {
    const t = Math.sqrt(v / high)
    const colors =
      state.layer === 'traffic'
        ? [0x23455b, 0xffc363, 0xff4354]
        : state.layer === 'revenue'
          ? [0x272e52, 0x6b7df5, 0x75ffcf]
          : [0x26365d, 0x24b2bb, 0xebf894]
    const [a, b, c] = colors.map(triplet)
    return a.map((x, i) =>
      Math.round(255 * (t < 0.5 ? x + (b[i] - x) * 2 * t : b[i] + (c[i] - b[i]) * (2 * t - 1))),
    )
  })
}

function release(object: T.Object3D) {
  object.traverse((item) => {
    if (item instanceof T.Mesh || item instanceof T.Points) {
      item.geometry.dispose()
      item.material.dispose()
      if (item instanceof T.InstancedMesh) item.dispose()
    }
  })
  object.clear()
}

const density: Record<Quality, number> = { Low: 0.36, Medium: 0.65, High: 1, Ultra: 1.45 }

export function createGL(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): View {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: false, antialias: true })
  renderer.info.autoReset = false
  const world = new T.Scene()
  const activity = new T.Scene()
  const blocks = new T.Group(),
    extras = new T.Group()
  world.add(blocks, extras)
  const atlas = shader.windows()
  const heatTexture = new T.DataTexture(new Uint8Array(144 * 4), 144, 1)
  const mirrorCam = new T.PerspectiveCamera()
  const mirror = new T.WebGLRenderTarget(2, 2)
  // Reuse an unchanged skyline, including its depth buffer. Opaque buildings
  // can therefore still occlude moving cars, even between scene updates.
  const depth = new T.DepthTexture(1, 1)
  const cache = new T.WebGLRenderTarget(1, 1, { depthTexture: depth, samples: 4 })
  const back = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { city: { value: cache.texture }, z: { value: depth } },
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v; uniform sampler2D city; uniform sampler2D z;
      void main(){gl_FragColor=texture2D(city,v);gl_FragDepth=texture2D(z,v).x;}`,
    }),
  )
  back.renderOrder = -10
  back.frustumCulled = false
  const common = {
    pavement: { value: null as T.Texture | null },
    atlas: { value: atlas },
    night: { value: 0 },
    overlay: { value: 0 },
    selected: { value: -1 },
    data: { value: heatTexture },
    mirror: { value: new T.Matrix4() },
    reflected: { value: mirror.texture },
    res: { value: 1 },
    shine: { value: 1 },
    time: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms: common,
      vertexShader: shader.skyVertex,
      fragmentShader: shader.skyFragment,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 15
  const channel = new T.BufferGeometry()
  const vertices = []
  for (let i = -13; i <= 23; i++) {
    const x = column(i) - 70,
      a = bank + river(x),
      b = bank + river(x + 140)
    vertices.push(
      x,
      -3,
      a,
      x,
      -3,
      a + gap,
      x + 140,
      -3,
      b,
      x + 140,
      -3,
      b,
      x,
      -3,
      a + gap,
      x + 140,
      -3,
      b + gap,
    )
  }
  channel.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const surface = new T.Mesh(
    channel,
    new T.ShaderMaterial({
      uniforms: common,
      vertexShader: shader.seaVertex,
      fragmentShader: shader.seaFragment,
    }),
  )
  world.add(sky)
  activity.add(back, surface)

  function populate(layout: Layout) {
    release(blocks)
    release(extras)
    common.pavement.value?.dispose()
    common.pavement.value = shader.pavement(layout)
    const grouped = new Map<string, Layout['parts']>()
    for (const part of layout.parts) {
      const style = part.round
        ? 'round'
        : part.mode === M.tree
          ? 'tree'
          : part.detail
            ? 'detail'
            : 'main'
      const key =
        style +
        ':' +
        (style === 'main' ? Math.floor(part.x / 1024) + ',' + Math.floor(part.z / 1024) : '')
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key)!.push(part)
    }
    for (const [key, parts] of grouped) {
      const cylinder = key.startsWith('round'),
        tree = key.startsWith('tree')
      const geometry = cylinder
        ? new T.CylinderGeometry(0.5, 0.5, 1, 20)
        : tree
          ? new T.IcosahedronGeometry(0.52, 0)
          : new T.BoxGeometry()
      const mesh = new T.InstancedMesh(
        geometry,
        new T.ShaderMaterial({
          uniforms: common,
          vertexShader: shader.buildingVertex,
          fragmentShader: shader.buildingFragment,
          defines: cylinder ? { ROUND: 1 } : {},
        }),
        parts.length,
      )
      const paint = new Float32Array(parts.length * 4)
      const tags = new Float32Array(parts.length)
      const m = new T.Matrix4()
      for (let k = 0; k < parts.length; k++) {
        const t = parts[k]
        mesh.setMatrixAt(
          k,
          m.set(t.w, 0, 0, t.x, 0, t.h, t.rise * t.d, t.y, t.slope * t.w, 0, t.d, t.z, 0, 0, 0, 1),
        )
        paint.set(triplet(t.color), k * 4)
        paint[k * 4 + 3] = t.mode
        tags[k] = t.id
      }
      geometry.setAttribute('paint', new T.InstancedBufferAttribute(paint, 4))
      geometry.setAttribute('tag', new T.InstancedBufferAttribute(tags, 1))
      mesh.computeBoundingSphere()
      if (key.startsWith('detail')) extras.add(mesh)
      else blocks.add(mesh)
    }
    const lamps = new T.BufferGeometry()
    const xyz = new Float32Array(layout.lights.length * 3),
      flare = new Float32Array(layout.lights.length * 4)
    layout.lights.forEach((l, k) => {
      xyz.set([l.x, l.y, l.z], k * 3)
      flare.set([...triplet(l.color), l.radius], k * 4)
    })
    lamps.setAttribute('position', new T.BufferAttribute(xyz, 3))
    lamps.setAttribute('flare', new T.BufferAttribute(flare, 4))
    const lights = new T.Points(
      lamps,
      new T.ShaderMaterial({
        uniforms: common,
        vertexShader: shader.lampVertex,
        fragmentShader: shader.lampFragment,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    )
    blocks.add(lights)
  }

  // One animated sample pool, replenished when measured traffic changes.
  // It is a depiction of local flow, not a second transport simulation.
  const max = 3500
  const vehicles = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), max)
  const signalGeometry = new T.BufferGeometry(),
    headlight = new Float32Array(max * 3),
    paint = new Float32Array(max * 4)
  signalGeometry.setAttribute(
    'position',
    new T.BufferAttribute(headlight, 3).setUsage(T.DynamicDrawUsage),
  )
  signalGeometry.setAttribute('flare', new T.BufferAttribute(paint, 4))
  const signals = new T.Points(
    signalGeometry,
    new T.ShaderMaterial({
      uniforms: common,
      vertexShader: shader.lampVertex,
      fragmentShader: shader.lampFragment,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  )
  vehicles.frustumCulled = signals.frustumCulled = false
  vehicles.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const colors = [0x8396ad, 0x525c6d, 0x7b4541, 0xb5a994, 0x48678b, 0x86bed4]
  const traffic: {
    x: number
    z: number
    dx: number
    dz: number
    phase: number
    speed: number
    len: number
  }[] = []
  const tmp = new T.Matrix4()
  const walkers = pedestrians(common.time, common.night)
  activity.add(vehicles, signals, walkers.mesh)
  function demand(layout: Layout, state: State) {
    traffic.length = 0
    const maxTraffic = Math.max(1, ...state.buildings.map((b) => b.traffic))
    for (const r of layout.roads) {
      const flow = state.buildings[r.id].traffic
      const factors = Math.sqrt(flow / maxTraffic)
      const rand = rng(state.seed + Math.imul(13457, r.id + 1))
      const count = Math.round((r.bridge ? 18 : 9) * factors * density[state.quality])
      for (let i = 0; i < count && traffic.length < max; i++) {
        const k = traffic.length,
          side = i % 2 === 0 ? 1 : -1,
          bus = i % 7 === 6
        const lane = (2.4 + rand() * (r.bridge ? 6 : 2)) * side
        const south = r.dx === 0
        traffic.push({
          x: r.x + (south ? -lane : 0),
          z: r.z + (south ? 0 : lane),
          dx: r.dx,
          dz: r.dz,
          phase: rand() * 8 + 12,
          speed: (side * (11 + rand() * 8)) / (Math.hypot(r.dx, r.dz) * (1 + factors * 0.55)),
          len: bus ? 10 : 4.5,
        })
        vehicles.setColorAt(k, new T.Color(bus ? colors[5] : colors[Math.floor(rand() * 5)]))
        paint.set([...(side > 0 ? [1, 0.95, 0.68] : [1, 0.11, 0.03]), 13], k * 4)
      }
    }
    if (vehicles.instanceColor) vehicles.instanceColor.needsUpdate = true
    signals.geometry.getAttribute('flare').needsUpdate = true
    vehicles.count = traffic.length
    signals.geometry.setDrawRange(0, traffic.length)
  }
  function move(time: number) {
    for (let k = 0; k < traffic.length; k++) {
      const { x, z, dx, dz, phase, speed, len } = traffic[k]
      const t = phase + speed * time
      const a = x + (t - Math.floor(t)) * dx,
        b = z + (t - Math.floor(t)) * dz
      const lead = Math.sign(speed) * len * 0.53
      tmp.set(
        dx ? len : 2,
        0,
        0,
        a,
        0,
        len > 5 ? 3 : 1.72,
        0,
        1.65,
        dx ? (len * dz) / dx : 0,
        0,
        dx ? 2 : len,
        b,
        0,
        0,
        0,
        1,
      )
      vehicles.setMatrixAt(k, tmp)
      headlight[k * 3] = a + (dx ? lead : 0)
      headlight[k * 3 + 1] = 1.75
      headlight[k * 3 + 2] = b + (dx ? (lead * dz) / dx : lead)
    }
    vehicles.instanceMatrix.needsUpdate = true
    signals.geometry.getAttribute('position').needsUpdate = true
  }
  let width = 1,
    height = 1,
    quality: Quality = 'High'
  let stale = true
  function updateMirror() {
    common.shine.value = quality === 'Low' ? 0 : 1
    mirror.setSize(Math.ceil(width * 0.47), Math.ceil(height * 0.47))
    stale = true
  }
  return {
    name: 'WebGL 2',
    set(layout, state, changed) {
      if (changed) populate(layout)
      demand(layout, state)
      walkers.populate(state)
      if (quality !== state.quality) {
        quality = state.quality
        updateMirror()
      }
      if (
        changed ||
        common.night.value !== Number(state.night) ||
        common.selected.value !== (state.selected ?? -1) ||
        state.layer !== 'city' ||
        common.overlay.value
      )
        stale = true
      common.night.value = state.night ? 1 : 0
      common.selected.value = state.selected ?? -1
      common.overlay.value = state.layer === 'city' ? 0 : 1
      if (state.layer !== 'city') {
        heat(state).forEach((rgb, i) => heatTexture.image.data!.set([...rgb, 255], i * 4))
        heatTexture.needsUpdate = true
      }
    },
    resize(w, h, dpr) {
      width = w
      height = h
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      common.res.value = canvas.height * 1.6
      cache.setSize(canvas.width, canvas.height)
      updateMirror()
    },
    draw(camera, time, moved) {
      renderer.info.reset()
      common.time.value = time
      walkers.mesh.visible = quality !== 'Low' && camera.position.y < 295 && !common.overlay.value
      move(time)
      extras.visible = false
      if ((moved || stale) && common.shine.value && camera.position.y > 5) {
        mirrorCam.copy(camera)
        mirrorCam.position.y = -camera.position.y - 6
        const aim = camera.getWorldDirection(new T.Vector3())
        aim.y *= -1
        mirrorCam.lookAt(aim.add(mirrorCam.position))
        mirrorCam.updateMatrixWorld()
        common.mirror.value.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse)
        renderer.setRenderTarget(mirror)
        renderer.render(world, mirrorCam)
        renderer.setRenderTarget(null)
      }
      if (moved || stale) {
        extras.visible =
          quality === 'Ultra' ||
          (quality !== 'Low' && camera.position.y < (quality === 'High' ? 1150 : 500))
        renderer.setRenderTarget(cache)
        renderer.render(world, camera)
        renderer.setRenderTarget(null)
        stale = false
      }
      renderer.render(activity, camera)
      return renderer.info.render.calls
    },
    dispose() {
      release(world)
      release(activity)
      cache.dispose()
      heatTexture.dispose()
      common.pavement.value?.dispose()
      atlas.dispose()
      mirror.dispose()
      renderer.dispose()
    },
  }
}
