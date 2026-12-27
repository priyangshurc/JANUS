import { dna, type Lab, type DNA } from './lab'
import type { Prefs } from './ui'
export type Save = { id: number; title: string; data: DNA }
const store = 'janus/capsules/v1'
export function saved(): Save[] {
  try {
    return JSON.parse(localStorage.getItem(store) || '[]')
  } catch {
    return []
  }
}
export function checkpoint(lab: Lab) {
  const a = lab.branches.find((x) => x.id === lab.active)!
  const item: Save = {
    id: Date.now(),
    title: a.world.config.name + ' · ' + a.name + ' · Day ' + a.world.day,
    data: dna(lab),
  }
  localStorage.setItem(store, JSON.stringify([item, ...saved()]))
}
export function remove(id: number) {
  localStorage.setItem(store, JSON.stringify(saved().filter((s) => s.id !== id)))
}
export function preferences(): Prefs {
  const defaults: Prefs = {
    quality: 'High',
    night: false,
    motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    sound: 0,
    labels: true,
  }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('janus/prefs') || '{}') }
  } catch {
    return defaults
  }
}
let audio: AudioContext | undefined
export function chime(volume: number) {
  if (!volume || !window.AudioContext) return
  audio ??= new AudioContext()
  const t = audio.currentTime
  for (const [i, hz] of [523, 784].entries()) {
    const osc = audio.createOscillator(),
      gain = audio.createGain()
    osc.frequency.value = hz
    osc.connect(gain).connect(audio.destination)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume * 0.11, t + 0.02 + i * 0.06)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + 0.35 + i * 0.06)
    osc.start(t + i * 0.06)
    osc.stop(t + 0.5)
  }
}
