// Nocturne Residences — single source of truth for massing, floor plates, units and plans.
// World units are metres. Front facade faces +Z (the avenue).

export const X_MIN = -14
export const X_MAX = 14
export const Z_MIN = -9.5
export const Z_MAX = 9.5
export const GROUND_H = 5.4
export const FLOOR_H = 3.5
export const SLAB = 0.32
export const WALL_H = FLOOR_H - SLAB // clear interior height
export const RESIDENTIAL_FLOORS = 8
export const ROOF_Y = GROUND_H + RESIDENTIAL_FLOORS * FLOOR_H
export const CORRIDOR = { z0: -1.0, z1: 1.0 }
export const CORE = { x0: -2.6, x1: 2.6, z0: -9.5, z1: -1.0 }
export const PH_SETBACK_Z = 7.5 // level 8 front facade

/** floor index: 0 = lobby (G), 1..8 residential, 9 = roof garden (R) */
export const FLOOR_COUNT = 10
export const floorY = (i: number) => (i === 0 ? 0 : GROUND_H + (i - 1) * FLOOR_H)
export const floorHeight = (i: number) => (i === 0 ? GROUND_H : i === 9 ? 4.2 : FLOOR_H)
export const floorLabel = (i: number) => (i === 0 ? 'G' : i === 9 ? 'R' : String(i).padStart(2, '0'))

export type RoomType =
  | 'living' | 'dining' | 'kitchen' | 'master' | 'bedroom' | 'bath' | 'ensuite' | 'study'
  | 'hall' | 'walkin' | 'powder' | 'storage' | 'media' | 'library'

export const ROOM_LABEL: Record<RoomType, string> = {
  living: '客廳', dining: '餐廳', kitchen: '廚房', master: '主臥', bedroom: '臥室', bath: '衛浴',
  ensuite: '主衛', study: '書房', hall: '玄關', walkin: '更衣室', powder: '化妝室', storage: '儲藏',
  media: '起居室', library: '藏書室',
}

export interface RoomDef { id: string; type: RoomType; r: [number, number, number, number] } // u0,u1,v0,v1
export interface PlanTemplate {
  key: string
  name: string
  zh: string
  w: number
  d: number
  beds: number
  baths: number
  rooms: RoomDef[]
  open: [string, string][]
  doors: [string, string][]
  entry: string
}

const R = (id: string, type: RoomType, u0: number, u1: number, v0: number, v1: number): RoomDef => ({ id, type, r: [u0, u1, v0, v1] })

export const TEMPLATES: Record<string, PlanTemplate> = {
  T2: {
    key: 'T2', name: 'Lumière', zh: '光', w: 14, d: 8.5, beds: 2, baths: 2, entry: 'hall',
    rooms: [
      R('living', 'living', 0, 6.6, 0, 4.4), R('dining', 'dining', 6.6, 10, 0, 4.4), R('master', 'master', 10, 14, 0, 5.2),
      R('bed2', 'bedroom', 0, 3.9, 4.4, 8.5), R('bath', 'bath', 3.9, 6.3, 5.8, 8.5), R('store', 'storage', 3.9, 6.3, 4.4, 5.8),
      R('hall', 'hall', 6.3, 7.5, 4.4, 8.5), R('kitchen', 'kitchen', 7.5, 10, 4.4, 8.5), R('ensuite', 'ensuite', 10, 14, 5.2, 8.5),
    ],
    open: [['living', 'dining'], ['dining', 'kitchen'], ['hall', 'dining'], ['hall', 'kitchen']],
    doors: [['living', 'bed2'], ['hall', 'bath'], ['master', 'ensuite'], ['dining', 'master'], ['living', 'store']],
  },
  T3: {
    key: 'T3', name: 'Sérénade', zh: '小夜曲', w: 14, d: 8.5, beds: 3, baths: 2, entry: 'hall',
    rooms: [
      R('living', 'living', 0, 7, 0, 4.6), R('master', 'master', 7, 11, 0, 4.6), R('study', 'study', 11, 14, 0, 4.6),
      R('bed2', 'bedroom', 0, 3.6, 4.6, 8.5), R('kitchen', 'kitchen', 3.6, 7, 4.6, 8.5), R('hall', 'hall', 7, 8.4, 4.6, 8.5),
      R('ensuite', 'ensuite', 8.4, 11, 4.6, 6.6), R('bath', 'bath', 8.4, 11, 6.6, 8.5), R('walkin', 'walkin', 11, 14, 4.6, 8.5),
    ],
    open: [['living', 'kitchen'], ['kitchen', 'hall']],
    doors: [['living', 'bed2'], ['hall', 'master'], ['master', 'ensuite'], ['hall', 'bath'], ['master', 'study'], ['study', 'walkin']],
  },
  T1S: {
    key: 'T1S', name: 'Étude', zh: '練習曲', w: 11.4, d: 8.5, beds: 1, baths: 1, entry: 'kitchen',
    rooms: [
      R('living', 'living', 0, 6.4, 0, 4.6), R('master', 'master', 6.4, 11.4, 0, 4.6), R('study', 'study', 0, 3.4, 4.6, 8.5),
      R('kitchen', 'kitchen', 3.4, 6.4, 4.6, 8.5), R('bath', 'bath', 6.4, 8.8, 4.6, 8.5), R('walkin', 'walkin', 8.8, 11.4, 4.6, 8.5),
    ],
    open: [['living', 'kitchen']],
    doors: [['living', 'study'], ['living', 'master'], ['kitchen', 'bath'], ['master', 'walkin']],
  },
  T2C: {
    key: 'T2C', name: 'Prélude', zh: '前奏', w: 11.4, d: 8.5, beds: 2, baths: 2, entry: 'kitchen',
    rooms: [
      R('living', 'living', 0, 5.8, 0, 4.8), R('master', 'master', 5.8, 11.4, 0, 4.8), R('bed2', 'bedroom', 0, 3.4, 4.8, 8.5),
      R('kitchen', 'kitchen', 3.4, 6.4, 4.8, 8.5), R('bath', 'bath', 6.4, 8.6, 4.8, 8.5), R('ensuite', 'ensuite', 8.6, 11.4, 4.8, 8.5),
    ],
    open: [['living', 'kitchen']],
    doors: [['living', 'bed2'], ['kitchen', 'bath'], ['master', 'ensuite']],
  },
  T2L: {
    key: 'T2L', name: 'Nocturne Loft', zh: '夜曲閣', w: 14, d: 8.5, beds: 1, baths: 2, entry: 'hall',
    rooms: [
      R('living', 'living', 0, 8.4, 0, 4.8), R('master', 'master', 8.4, 14, 0, 4.8), R('kitchen', 'kitchen', 0, 5.2, 4.8, 8.5),
      R('hall', 'hall', 5.2, 6.6, 4.8, 8.5), R('bath', 'powder', 6.6, 9.2, 4.8, 8.5), R('walkin', 'walkin', 9.2, 11.4, 4.8, 8.5),
      R('ensuite', 'ensuite', 11.4, 14, 4.8, 8.5),
    ],
    open: [['living', 'kitchen'], ['kitchen', 'hall'], ['hall', 'living']],
    doors: [['hall', 'bath'], ['master', 'walkin'], ['master', 'ensuite']],
  },
  GRAND: {
    key: 'GRAND', name: 'Grand Salon', zh: '大沙龍', w: 28, d: 8.5, beds: 3, baths: 4, entry: 'foyer',
    rooms: [
      R('living', 'living', 0, 9, 0, 5), R('dining', 'dining', 9, 13.5, 0, 5), R('media', 'media', 13.5, 17.5, 0, 5),
      R('master', 'master', 17.5, 23, 0, 5), R('bed2', 'bedroom', 23, 28, 0, 5), R('library', 'library', 0, 5, 5, 8.5),
      R('powder', 'powder', 5, 7, 5, 8.5), R('kitchen', 'kitchen', 7, 12, 5, 8.5), R('foyer', 'hall', 12, 15, 5, 8.5),
      R('walkin', 'walkin', 15, 17.5, 5, 8.5), R('ensuite', 'ensuite', 17.5, 22, 5, 8.5), R('bath2', 'bath', 22, 24.5, 5, 8.5),
      R('bed3', 'bedroom', 24.5, 28, 5, 8.5),
    ],
    open: [['living', 'dining'], ['dining', 'kitchen'], ['dining', 'media'], ['foyer', 'media'], ['foyer', 'kitchen']],
    doors: [['living', 'library'], ['kitchen', 'powder'], ['media', 'master'], ['master', 'ensuite'], ['ensuite', 'walkin'], ['master', 'bed2'], ['bed2', 'bath2'], ['bath2', 'bed3']],
  },
  PH: {
    key: 'PH', name: 'Clair de Lune', zh: '月光', w: 28, d: 6.5, beds: 2, baths: 3, entry: 'foyer',
    rooms: [
      R('living', 'living', 0, 10, 0, 4.2), R('dining', 'dining', 10, 15, 0, 4.2), R('media', 'media', 15, 20, 0, 4.2),
      R('master', 'master', 20, 28, 0, 4.2), R('library', 'library', 0, 3.5, 4.2, 6.5), R('powder', 'powder', 3.5, 6, 4.2, 6.5),
      R('kitchen', 'kitchen', 6, 12, 4.2, 6.5), R('foyer', 'hall', 12, 15, 4.2, 6.5), R('store', 'storage', 15, 17, 4.2, 6.5),
      R('walkin', 'walkin', 17, 20, 4.2, 6.5), R('ensuite', 'ensuite', 20, 28, 4.2, 6.5),
    ],
    open: [['living', 'dining'], ['dining', 'media'], ['dining', 'kitchen'], ['kitchen', 'foyer'], ['foyer', 'dining']],
    doors: [['living', 'library'], ['kitchen', 'powder'], ['master', 'ensuite'], ['ensuite', 'walkin'], ['media', 'master'], ['foyer', 'store']],
  },
}

export type Status = 'available' | 'reserved' | 'sold'
export const STATUS_LABEL: Record<Status, string> = { available: '可預約', reserved: '保留中', sold: '已售出' }

export interface Frame { ox: number; oz: number; ux: number; uz: number; vx: number; vz: number }
export interface Unit {
  id: string // "05B"
  floor: number
  letter: string
  template: PlanTemplate
  frame: Frame
  rect: { x0: number; x1: number; z0: number; z1: number }
  palette: number
  lit: boolean
  status: Status
  areaM2: number
  ping: number
  price: number // 萬 (NT$10k)
  view: string
  aspect: string
  terrace?: number
}

// Local plan frames: u along the facade from the corner side, v inward from the facade.
const FRAMES: Record<string, Frame> = {
  A: { ox: X_MIN, oz: Z_MAX, ux: 1, uz: 0, vx: 0, vz: -1 },
  B: { ox: X_MAX, oz: Z_MAX, ux: -1, uz: 0, vx: 0, vz: -1 },
  C: { ox: X_MIN, oz: Z_MIN, ux: 1, uz: 0, vx: 0, vz: 1 },
  D: { ox: X_MAX, oz: Z_MIN, ux: -1, uz: 0, vx: 0, vz: 1 },
  P: { ox: X_MIN, oz: PH_SETBACK_Z, ux: 1, uz: 0, vx: 0, vz: -1 },
}

export const toWorld = (f: Frame, u: number, v: number): [number, number] => [f.ox + u * f.ux + v * f.vx, f.oz + u * f.uz + v * f.vz]
export const dirToYaw = (f: Frame, du: number, dv: number) => {
  const x = du * f.ux + dv * f.vx
  const z = du * f.uz + dv * f.vz
  return Math.atan2(x, z)
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

const FLOOR_PLANS: Record<number, [string, string][]> = {
  1: [['A', 'T2'], ['B', 'T3'], ['C', 'T1S'], ['D', 'T2C']],
  2: [['A', 'T3'], ['B', 'T2'], ['C', 'T2C'], ['D', 'T1S']],
  3: [['A', 'T2L'], ['B', 'T3'], ['C', 'T1S'], ['D', 'T2C']],
  4: [['A', 'T2'], ['B', 'T2L'], ['C', 'T2C'], ['D', 'T1S']],
  5: [['A', 'T3'], ['B', 'T2'], ['C', 'T1S'], ['D', 'T2C']],
  6: [['A', 'T2L'], ['B', 'T3'], ['C', 'T2C'], ['D', 'T1S']],
  7: [['A', 'GRAND'], ['C', 'T1S'], ['D', 'T2C']],
  8: [['A', 'PH'], ['C', 'T2C'], ['D', 'T1S']],
}

const FORCED_STATUS: Record<string, Status> = {
  '05B': 'sold', '05A': 'available', '05C': 'reserved', '05D': 'available', '08A': 'available', '07A': 'reserved', '03A': 'available',
}

const VIEWS = { front: '林蔭大道 · 城市天際線', back: '中庭綠帶 · 山景', grand: '全景大道景觀', ph: '270° 天際線 · 私人露台' }

export const UNITS: Unit[] = []
for (let f = 1; f <= RESIDENTIAL_FLOORS; f++) {
  FLOOR_PLANS[f].forEach(([letter, tk], idx) => {
    const template = TEMPLATES[tk]
    const frame = letter === 'A' && tk === 'PH' ? FRAMES.P : FRAMES[letter]
    const id = `${String(f).padStart(2, '0')}${letter}`
    const [ax, az] = toWorld(frame, 0, 0)
    const [bx, bz] = toWorld(frame, template.w, template.d)
    const rect = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) }
    const areaM2 = Math.round(template.w * template.d * 0.93)
    const ping = Math.round(((areaM2 * 1.42) / 3.3058) * 10) / 10
    const front = letter === 'A' || letter === 'B'
    const perPing = 172 + f * 5.5 + (front ? 9 : 0) + (tk === 'PH' ? 38 : tk === 'GRAND' ? 18 : 0)
    const price = Math.round((ping * perPing) / 10) * 10
    const h = hash(id)
    const status: Status = FORCED_STATUS[id] ?? (h < 0.3 ? 'sold' : h < 0.45 ? 'reserved' : 'available')
    UNITS.push({
      id, floor: f, letter, template, frame, rect,
      palette: tk === 'PH' ? 1 : tk === 'GRAND' ? 2 : (f + idx * 3) % 4,
      lit: hash(id + 'lit') > 0.22,
      status, areaM2, ping, price,
      view: tk === 'PH' ? VIEWS.ph : tk === 'GRAND' ? VIEWS.grand : front ? VIEWS.front : VIEWS.back,
      aspect: front ? '南向 · 臨大道' : '北向 · 臨中庭',
      terrace: tk === 'PH' ? 52 : front ? 9 : undefined,
    })
  })
}

export const unitById = (id: string | null) => (id ? UNITS.find((u) => u.id === id) ?? null : null)
export const unitsOnFloor = (f: number) => UNITS.filter((u) => u.floor === f)

export const FLOOR_META: { i: number; name: string; en: string }[] = [
  { i: 9, name: '空中花園', en: 'Sky Garden' },
  { i: 8, name: '頂層官邸', en: 'Penthouse' },
  { i: 7, name: '大沙龍層', en: 'Grand Salon' },
  { i: 6, name: '住宅層', en: 'Residences' },
  { i: 5, name: '住宅層', en: 'Residences' },
  { i: 4, name: '住宅層', en: 'Residences' },
  { i: 3, name: '住宅層', en: 'Residences' },
  { i: 2, name: '住宅層', en: 'Residences' },
  { i: 1, name: '住宅層', en: 'Residences' },
  { i: 0, name: '迎賓大廳', en: 'Lobby' },
]

export const formatPrice = (wan: number) => {
  if (wan >= 10000) return `NT$ ${(wan / 10000).toFixed(2)} 億`
  return `NT$ ${wan.toLocaleString('en-US')} 萬`
}

export const roomWorldCenter = (u: Unit, room: RoomDef): [number, number] => {
  const [u0, u1, v0, v1] = room.r
  return toWorld(u.frame, (u0 + u1) / 2, (v0 + v1) / 2)
}
