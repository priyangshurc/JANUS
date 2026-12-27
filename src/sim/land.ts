import type { Building, Config } from '../model'
import { draw } from './random'
import { PLOTS, SIDE } from './routes'

const landmarks: Record<number, [Building['type'], string]> = {
  3: ['Civic', 'Northbank Central'],
  42: ['Park', 'Founders Square'],
  64: ['Office', 'Meridian Spire'],
  69: ['Civic', 'Eastport Hospital'],
  74: ['Park', 'Riverfront Park'],
  75: ['Retail', 'The Arcade'],
  76: ['Retail', 'Meridian Market'],
  77: ['Civic', 'City Hall'],
  78: ['Retail', 'Riverside Mall'],
  87: ['Retail', 'South Quay'],
  88: ['Retail', 'Canal Exchange'],
  90: ['Park', 'Canopy Walk'],
  111: ['Civic', 'Southbank School'],
  116: ['Park', 'Willow Gardens'],
  10: ['Factory', 'Atlas Works'],
  98: ['Residential', 'Elm Court'],
}

const names = {
  Factory: ['Foundry', 'Works', 'Mill'],
  Residential: ['Heights', 'Terrace', 'Court'],
  Park: ['Green', 'Park', 'Grove'],
  Retail: ['Stores', 'Market', 'Plaza'],
  Office: ['Tower', 'Center', 'Point'],
  Civic: ['Hall', 'College', 'Branch'],
}

function district(x: number, y: number) {
  if (x >= 9) return 'Eastport'
  if (x <= 2) return 'Westhaven'
  if (y <= 2) return 'Northbank'
  return y >= 7 ? 'Southbank' : 'Meridian'
}

function landUse(id: number, { seed, preset }: Config): Building['type'] {
  if (landmarks[id]) return landmarks[id][0]
  const x = id % SIDE,
    y = Math.floor(id / SIDE)
  const u = draw(seed, id, 0, 1)
  if (x >= 3 && x <= 6 && y >= 3 && y <= 6) return 'Office'
  if (x >= 9 && y < (preset === 'industrial' ? 11 : 6) && u > 0.25) return 'Factory'
  if (u < (preset === 'green' ? 0.19 : 0.06)) return 'Park'
  if (u > 0.91) return 'Retail'
  if (u > 0.81) return preset === 'industrial' ? 'Factory' : 'Office'
  return 'Residential'
}

export function generateBuildings(config: Config): Building[] {
  const buildings: Building[] = Array.from({ length: PLOTS }, (_, id) => {
    const type = landUse(id, config)
    const area = district(id % SIDE, Math.floor(id / SIDE))
    const name = landmarks[id]?.[1] ?? `${area} ${names[type][id % 3]} ${id + 1}`
    return {
      id,
      type,
      name,
      district: area,
      occupants: 0,
      revenue: 0,
      profit: 0,
      traffic: 0,
      capacity: type === 'Park' ? 0 : (0.7 + 0.6 * draw(config.seed, id, 0, 2)) * (id === 64 ? 2.5 : 1),
    }
  })
  for (const homes of [true, false]) {
    const group = buildings.filter((b) => b.type !== 'Park' && (b.type === 'Residential') === homes)
    const total = group.reduce((sum, b) => sum + b.capacity, 0)
    for (const b of group)
      b.capacity = Math.ceil((b.capacity / total) * config.population * (homes ? 1.18 : 1.04))
  }
  return buildings
}
