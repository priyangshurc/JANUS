import * as T from 'three'
import { anchored, river, rng } from './layout'
import type { State } from './render'

// Close-up pedestrian samples. The avatar walks along local X. Segment signs
// mirror the gait across the body and phase the arms opposite the legs.
function figure() {
  const box = new T.BoxGeometry(1, 1, 1)
  const positions: number[] = [],
    colors: number[] = [],
    joints: number[] = []
  const corners = box.getAttribute('position')
  const part = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    joint = 0,
    swing = 0,
  ) => {
    for (let i = 0; i < box.index!.count; i++) {
      const k = box.index!.getX(i)
      positions.push(x + corners.getX(k) * w, y + corners.getY(k) * h, z + corners.getZ(k) * d)
      colors.push(tint)
      joints.push(joint, swing)
    }
  }
  part(0, 1.16, 0, 0.31, 0.66, 0.46, 1)
  part(0, 1.66, 0, 0.27, 0.32, 0.27, 0.72)
  part(-0.01, 1.81, 0, 0.28, 0.12, 0.29, 0.15)
  for (const side of [-1, 1]) {
    part(0, 0.49, 0.12 * side, 0.17, 0.8, 0.19, 0.26, 0.86, side)
    part(0.025, 0.1, 0.12 * side, 0.26, 0.13, 0.19, 0.13, 0.86, side)
    part(0, 1.13, 0.3 * side, 0.14, 0.6, 0.14, 0.9, 1.4, -side)
  }
  box.dispose()
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(colors, 1))
  geo.setAttribute('joint', new T.Float32BufferAttribute(joints, 2))
  return geo
}

export function pedestrians(time: { value: number }, night: { value: number }) {
  const limit = 1200
  const geo = figure()
  const steps = new Float32Array(limit * 2)
  geo.setAttribute('gait', new T.InstancedBufferAttribute(steps, 2))
  const mesh = new T.InstancedMesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { time, night },
      vertexShader: `
      attribute vec2 gait;
      attribute vec2 joint;
      attribute float tint;
      uniform float time;
      varying vec3 shade;
      void main(){
        float offset=mod(gait.x+gait.y*time,106.)-53.;
        float phase=offset*4.26;
        float a=joint.y*sin(phase)*.51;
        vec3 p=position;
        p.xy-=vec2(0.,joint.x);
        p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
        p.xy+=vec2(offset,joint.x+.039*cos(2.*phase));
        shade=instanceColor*tint;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying vec3 shade;
      uniform float night;
      void main(){gl_FragColor=vec4(shade*(1.-.4*night),1.);}`,
    }),
    limit,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  const coats = [0xef8760, 0x31c3ce, 0xebe5c7, 0x6495c4, 0xd5777a, 0xaca6ce]
  const m = new T.Matrix4(),
    tone = new T.Color()
  function populate(state: State) {
    mesh.count = 0
    if (state.quality === 'Low') return
    for (const plot of state.buildings) {
      const { x, z } = anchored(plot.id)
      const slope = (river(x + 70) - river(x - 70)) / 140
      const count = Math.min(9, Math.ceil(Math.sqrt(plot.occupants) / 2))
      const rand = rng(state.seed + Math.imul(93791, plot.id))
      for (let i = 0; i < count && mesh.count < limit; i++) {
        const k = mesh.count++
        const direction = rand() < 0.5 ? 1 : -1
        const side = (rand() < 0.5 ? 1 : -1) * (56 + rand() * 2)
        if (rand() < 0.5) {
          m.set(direction, 0, 0, x, 0, 1, 0, 1.2, direction * slope, 0, direction, z + side, 0, 0, 0, 1)
        } else {
          m.set(0, 0, -direction, x + side, 0, 1, 0, 1.2, direction, 0, 0, z + side * slope, 0, 0, 0, 1)
        }
        mesh.setMatrixAt(k, m)
        mesh.setColorAt(k, tone.setHex(coats[Math.floor(rand() * coats.length)]))
        steps[2 * k] = rand() * 106
        steps[2 * k + 1] = 1.2 + rand() * 0.55
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    geo.getAttribute('gait').needsUpdate = true
  }
  return { mesh, populate }
}
