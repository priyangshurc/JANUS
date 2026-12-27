import * as T from 'three'
import { M, rng, type Layout } from './layout'

// Bake a two-channel map once per city. Red tracks approximate contact shade
// around building footprints, green gives warm pools under street lamps.
export function pavement(layout: Layout) {
  const n = 1024,
    a = new Uint8Array(n * n * 4)
  for (const b of layout.parts) {
    if (b.id < 0 || (b.mode !== M.tree && b.mode !== M.stone && b.mode !== M.glass)) continue
    const x = (b.x + b.h * 0.065) * 0.4 + n / 2,
      z = (b.z - b.h * 0.035) * 0.4 + n / 2
    const w = b.w * 0.2,
      h = b.d * 0.2
    for (let j = Math.floor(z - h - 8); j <= z + h + 8; j++) {
      for (let i = Math.floor(x - w - 8); i <= x + w + 8; i++) {
        const dx = Math.max(0, Math.abs(i - x) - w),
          dz = Math.max(0, Math.abs(j - z) - h)
        const l = (j * n + i) * 4
        a[l] = Math.max(a[l], Math.round(Math.max(0, 1 - (dx * dx + dz * dz) / 51) ** 2 * 182))
      }
    }
  }
  for (const b of layout.lights) {
    if (b.y > 16 || Math.max(Math.abs(b.x), Math.abs(b.z)) > 1210) continue
    const x = b.x * 0.4 + n / 2,
      z = b.z * 0.4 + n / 2
    const radius = b.radius * 0.27
    for (let j = Math.floor(z - radius); j <= z + radius; j++) {
      for (let i = Math.floor(x - radius); i <= x + radius; i++) {
        const l = (j * n + i) * 4 + 1
        const intensity = Math.max(0, 1 - ((x - i) ** 2 + (z - j) ** 2) / (radius * radius))
        a[l] = Math.min(255, a[l] + intensity * intensity * 182)
      }
    }
  }
  const tex = new T.DataTexture(a, n, n)
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

// A repeatable atlas, minified with mipmaps to keep the skyline stable when
// panning. A texel represents part of a window, not a whole floor.
export function windows() {
  const n = 512,
    a = new Uint8Array(n * n * 4),
    rand = rng(282)
  for (let y = 0; y < n; y += 8) {
    const occupied = rand() > 0.25 ? 0.19 + rand() * 0.49 : 0.012
    const hue = rand()
    for (let x = 0; x < n; x += 8) {
      const light = rand() < occupied
      const warm = hue + rand() * 0.4 > 0.64
      const amp = light ? 0.65 + rand() * 0.62 : 0.08 + rand() * 0.45
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const frame = i === 7 || i === 0 || j >= 6 || j === 0
          const intensity = amp * (frame ? 0.02 : j === 5 ? 1.32 : 1) * (i === 3 ? 0.72 : 1)
          const k = ((y + j) * n + x + i) * 4
          const base = light ? (warm ? [255, 179, 89] : [117, 214, 249]) : [24, 47, 59]
          for (let c = 0; c < 3; c++) a[k + c] = Math.min(255, base[c] * intensity)
          a[k + 3] = frame ? 30 : 220
        }
    }
  }
  const tex = new T.DataTexture(a, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

const atmosphere = /* glsl */ `
uniform float night;
vec3 haze(float altitude) {
  vec3 color=mix(vec3(.063,.154,.26),vec3(.19,.30,.43),smoothstep(-.54,.0,altitude));
  color+=vec3(.10,.02,.10)*smoothstep(-.12,.13,altitude);
  return mix(color,vec3(.041,.089,.165),night);
}
vec3 fog(vec3 source, vec3 p) {
  vec3 view=p-cameraPosition;
  float d=length(view);
  float thinning=clamp((p.y-20.)/700.,0.,.32);
  float opacity=1.-exp(-pow(max(0.,(d-530.)/1660.),2.16));
  opacity*=1.-.94*smoothstep(.68,.95,abs(view.y/d));
  return mix(source,haze(view.y/d),opacity*(1.-thinning));
}
`
export const buildingVertex = /* glsl */ `
attribute vec4 paint;
attribute float tag;
uniform float selected;
uniform float overlay;
uniform sampler2D data;
varying vec4 coat;
varying vec3 n;
varying vec3 p;
varying vec2 coord;
varying vec4 state;
varying vec2 profile;
void main() {
  p=(instanceMatrix*vec4(position,1.)).xyz;
  n=normal;
  coat=paint;
  float h=instanceMatrix[1].y;
  float w=abs(normal.z)>.5 ? instanceMatrix[0].x:instanceMatrix[2].z;
  #ifdef ROUND
    w=3.14159*instanceMatrix[0].x;
  #endif
  vec2 panes=max(vec2(1.),floor(vec2(w/2.8,h/3.75)+.5));
  coord=(uv*panes+floor(abs(instanceMatrix[3].xz)))/64.;
  profile=vec2(uv.y,h);
  state=vec4(0.);
  if(tag>-.5) {
    if(overlay>.5) state=vec4(texture2D(data,vec2((tag+.5)/144.,.5)).rgb,1.);
    if(abs(selected-tag)<.1) state=vec4(.21,.95,1.,1.42);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`
export const buildingFragment = /* glsl */ `
uniform sampler2D atlas;
uniform sampler2D pavement;
uniform float overlay;
varying vec4 coat;
varying vec3 n;
varying vec3 p;
varying vec2 coord;
varying vec4 state;
varying vec2 profile;
${atmosphere}
void main(){
  if(cameraPosition.y<0. && p.y< -3.) discard;
  vec3 dir=normalize(cameraPosition-p);
  vec3 norm=normalize(n);
  float top=step(.6,norm.y);
  float key=.47+.48*max(0.,dot(norm,vec3(-.83,.55,.2)));
  float altitude=smoothstep(0.,230.,p.y);
  float ambient=.62+.30*altitude;
  vec3 tint=mix(vec3(.62,.90,1.1),vec3(.22,.39,.63),night);
  vec3 c=coat.rgb*(key+top*.15)*ambient*tint;
  if(coat.a>.5 && coat.a<2.5 && top<.5){
    vec4 room=texture2D(atlas,coord);
    float reflection=clamp(.18+altitude*.44+.21*norm.z-dir.y*.23,.0,1.);
    vec3 sky=mix(vec3(.068,.14,.20),vec3(.40,.59,.76),reflection)*tint;
    float mirror=step(coat.a,1.5);
    vec3 glass=mix(c*.5,sky,.4+.36*mirror);
    vec3 facade=mix(c,glass,room.a*(.24+.65*mirror));
    float lit=1.12+night*.14;
    c=facade+room.rgb*lit*mix(vec3(1.24,.81,.59),vec3(.91,1.04,1.13),mirror);
    c*=.81+.19*smoothstep(.0,.45,profile.x);
    c+=.15*mirror*pow(max(dot(reflect(-dir,norm),vec3(-.77,.27,.58)),0.),18.);
  }
  if(abs(coat.a-3.)<.4 || coat.a>5.5) c=coat.rgb*(coat.a>5.5?1.28:1.16);
  if(abs(coat.a-5.)<.4) c=coat.rgb*key*tint;
  if(p.y<12. && coat.a<2.5) {
    vec2 ground=texture2D(pavement,p.xz/2560.+.5).rg;
    c*=1.-ground.r*(1.-smoothstep(2.,12.,p.y));
    c+=ground.g*vec3(.53,.238,.047)*(1.-smoothstep(.0,12.,p.y));
  }
  if(overlay>.5)c*=.51;
  if(state.w>.0) c=mix(c,state.rgb*(.51+.52*key),(.54+.4*top)*(state.w>1.2?.53:1.));
  if(state.w>1.2)c+=vec3(.04,.2,.24)*pow(1.-abs(dot(norm,dir)),2.);
  gl_FragColor=vec4(fog(c,p),1.);
}
`

export const skyVertex = /* glsl */ `
varying vec3 dir;
void main() {
  dir=position;
  gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;
}
`
export const skyFragment = /* glsl */ `
varying vec3 dir;
${atmosphere}
void main() {
  vec3 v=normalize(dir);
  float a=max(v.y,0.);
  vec3 c=mix(haze(v.y),mix(vec3(.055,.18,.33),vec3(.015,.027,.10),night),smoothstep(.0,.37,a));
  c+=vec3(.41,.16,.056)*smoothstep(0.,.06,a)*pow(max(dot(v,normalize(vec3(-.6,.06,-.80))),0.),7.)*(1.-night);
  c=mix(c,haze(v.y),smoothstep(.0,.20,-v.y));
  gl_FragColor=vec4(c,1.);
}
`
export const seaVertex = /* glsl */ `
uniform mat4 mirror;
varying vec3 p;
varying vec4 projected;
void main() {
  vec4 world=modelMatrix*vec4(position,1.);
  projected=mirror*world;
  p=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
export const seaFragment = /* glsl */ `
uniform sampler2D reflected;
uniform float time;
uniform float shine;
varying vec3 p;
varying vec4 projected;
${atmosphere}
float hash(vec2 x){
  vec3 p3=fract(vec3(x.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 x){
  vec2 f=fract(x);
  vec2 i=floor(x);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void main(){
  vec2 q=p.xz*vec2(.14,.73);
  float r=noise(q+vec2(time*.33,time*.60))-.5;
  float l=noise(q*.21+vec2(0.,-.26*time))-.5;
  vec2 warp=(vec2(.016*r,.055*r)+.019*l)*min(1.5,1100./length(cameraPosition-p));
  vec2 uv=projected.xy/projected.w*.5+.5;
  vec3 col=mix(vec3(.035,.19,.285),vec3(.014,.05,.125),night);
  vec3 reflectedLight=mix(vec3(.15,.31,.44),texture2D(reflected,uv+warp).rgb,shine);
  float fresnel=pow(1.-abs(normalize(cameraPosition-p).y),2.);
  vec3 water=mix(col,reflectedLight*vec3(.92,1.,1.1),.43+.43*fresnel);
  water+=vec3(.05,.095,.125)*(r+l);
  water=mix(water,haze(.0),smoothstep(2300.,4600.,length(cameraPosition-p)));
  gl_FragColor=vec4(fog(water,p),1.);
}
`
export const lampVertex = /* glsl */ `
attribute vec4 flare;
uniform float res;
uniform float overlay;
varying vec3 light;
void main() {
  vec4 mv=viewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(res*flare.w/(-mv.z),1.,90.);
  light=flare.rgb*(1.-smoothstep(1150.,3400.,length(mv.xyz)))*mix(1.,.24,overlay);
}
`
export const lampFragment = /* glsl */ `
varying vec3 light;
void main() {
  float r=length(gl_PointCoord-.5)*2.;
  float glow=exp(-5.6*r)*.96+1.35*exp(-20.*r);
  gl_FragColor=vec4(light*glow,1.);
}
`
