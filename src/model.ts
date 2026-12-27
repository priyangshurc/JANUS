export type Config = {
  name: string
  seed: number
  population: number
  preset: 'delta' | 'green' | 'industrial'
}
export type Policy = {
  fuel: number // dollars per litre, default 1.50
  fare: number // dollars per return trip
  tax: number // income fraction 0..0.6
  ubi: number // dollars per person per day
  rent: number // multiplier, default 1
  capacity: number // transit capacity multiplier, default 1
  remote: number // fraction, default 0
}
export type Mode = 'Car' | 'Transit' | 'Walk' | 'Home'
export type Citizen = {
  id: number
  name: string
  age: number
  home: number
  work: number | null
  savings: number
  income: number // daily gross
  happiness: number // 0..100
  mode: Mode
  commute: number // minutes per day
  transportCost: number
  story: { day: number; text: string }[]
}
export type Building = {
  id: number
  name: string
  district: string
  type: 'Residential' | 'Office' | 'Retail' | 'Factory' | 'Park' | 'Civic'
  occupants: number
  capacity: number
  revenue: number
  profit: number
  traffic: number
}
export type Metrics = {
  day: number
  savings: number // mean per household
  income: number
  unemployment: number // mean per day, unemployment in percentage points
  revenue: number // total daily sales
  spending: number // daily public spending
  balance: number // treasury
  wellbeing: number
  commute: number
  emissions: number // avg 0..100, avg minutes, kg/day
  car: number
  transit: number
  walk: number
  home: number // counts
}
export type RecordEvent = {
  id: number
  day: number
  title: string
  detail: string
  parents: number[]
  citizen?: number
  building?: number
  before?: number
  after?: number
}
export type Change = { day: number; patch: Partial<Policy> }
export type World = {
  config: Config
  day: number
  policy: Policy
  changes: Change[]
  citizens: Citizen[]
  buildings: Building[]
  history: Metrics[]
  events: RecordEvent[]
}
export type Layer = 'city' | 'traffic' | 'revenue' | 'occupancy'
export type Quality = 'Low' | 'Medium' | 'High' | 'Ultra'
export interface City {
  update(data: {
    buildings: Building[]
    seed: number
    layer: Layer
    quality: Quality
    motion: boolean
    night: boolean
    selected: number | null
  }): void
  camera(mode: 'reset' | 'top' | 'orbit' | 'focus' | 'zoomIn' | 'zoomOut', id?: number): void
  dispose(): void
}
export type CityOptions = {
  onSelect: (id: number) => void
  onProject: (positions: { x: number; y: number; visible: boolean }[]) => void // CSS px local to container, indexed by building id
  onStats: (stats: { fps: number; calls: number; renderer: string }) => void
}
