import { create } from 'zustand'
import { unitById } from '../data/building'

export type Mode = 'overview' | 'level' | 'unit' | 'interior'
export type ViewPreset = 'free' | 'iso' | 'front' | 'top'
export type TimeOfDay = 'day' | 'dusk' | 'night'
export type Phase = 'loading' | 'intro' | 'ready'

interface State {
  phase: Phase
  mode: Mode
  floor: number | null
  hoverFloor: number | null
  unit: string | null
  hoverUnit: string | null
  room: string | null
  view: ViewPreset
  section: boolean
  explode: boolean
  tod: TimeOfDay
  tour: boolean
  favorites: string[]
  compare: string[]
  compareOpen: boolean
  favoritesOpen: boolean
  booking: { open: boolean; units: string[] }
  resetTick: number
  zoomTick: { n: number; dir: number }
  quality: 'high' | 'low'
  setPhase: (p: Phase) => void
  selectFloor: (f: number | null) => void
  selectUnit: (id: string | null) => void
  enterInterior: (room?: string) => void
  exitInterior: () => void
  setRoom: (r: string) => void
  setHoverFloor: (f: number | null) => void
  setHoverUnit: (u: string | null) => void
  setView: (v: ViewPreset) => void
  toggleSection: () => void
  toggleExplode: () => void
  setTod: (t: TimeOfDay) => void
  setTour: (t: boolean) => void
  toggleFavorite: (id: string) => void
  toggleCompare: (id: string) => void
  setCompareOpen: (b: boolean) => void
  setFavoritesOpen: (b: boolean) => void
  openBooking: (units?: string[]) => void
  closeBooking: () => void
  reset: () => void
  zoom: (dir: number) => void
  setQuality: (q: 'high' | 'low') => void
}

const load = (k: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(k) || '[]')
  } catch {
    return []
  }
}
const save = (k: string, v: string[]) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}

export const useStore = create<State>((set, get) => ({
  phase: 'loading',
  mode: 'overview',
  floor: null,
  hoverFloor: null,
  unit: null,
  hoverUnit: null,
  room: null,
  view: 'free',
  section: false,
  explode: false,
  tod: 'night',
  tour: false,
  favorites: load('nocturne:fav'),
  compare: load('nocturne:cmp'),
  compareOpen: false,
  favoritesOpen: false,
  booking: { open: false, units: [] },
  resetTick: 0,
  zoomTick: { n: 0, dir: 0 },
  quality: 'high',
  setPhase: (phase) => set({ phase }),
  selectFloor: (f) =>
    set({
      floor: f,
      mode: f === null ? 'overview' : 'level',
      unit: null,
      room: null,
      explode: false,
      tour: false,
      view: 'free',
    }),
  selectUnit: (id) => {
    if (id === null) {
      const f = get().floor
      set({ unit: null, mode: f === null ? 'overview' : 'level', room: null })
      return
    }
    const u = unitById(id)
    if (!u) return
    set({ unit: id, floor: u.floor, mode: 'unit', explode: false, tour: false, room: null, view: 'free' })
  },
  enterInterior: (room) => {
    const u = unitById(get().unit)
    if (!u) return
    set({ mode: 'interior', room: room ?? 'living', section: false, explode: false, tour: false, compareOpen: false })
  },
  exitInterior: () => set({ mode: 'unit', room: null }),
  setRoom: (room) => set({ room }),
  setHoverFloor: (hoverFloor) => set({ hoverFloor }),
  setHoverUnit: (hoverUnit) => set({ hoverUnit }),
  setView: (view) => set({ view, tour: false }),
  toggleSection: () => set((s) => ({ section: !s.section, explode: false })),
  toggleExplode: () =>
    set((s) => ({ explode: !s.explode, section: false, floor: null, unit: null, mode: 'overview', room: null })),
  setTod: (tod) => set({ tod }),
  setTour: (tour) => set(tour ? { tour, mode: 'overview', floor: null, unit: null, explode: false, room: null, view: 'free' } : { tour }),
  toggleFavorite: (id) => {
    const cur = get().favorites
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    save('nocturne:fav', next)
    set({ favorites: next })
  },
  toggleCompare: (id) => {
    const cur = get().compare
    let next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    if (next.length > 3) next = next.slice(next.length - 3)
    save('nocturne:cmp', next)
    set({ compare: next })
  },
  setCompareOpen: (compareOpen) => set({ compareOpen, favoritesOpen: false }),
  setFavoritesOpen: (favoritesOpen) => set({ favoritesOpen, compareOpen: false }),
  openBooking: (units) => set({ booking: { open: true, units: units ?? (get().unit ? [get().unit!] : []) } }),
  closeBooking: () => set({ booking: { open: false, units: [] } }),
  reset: () =>
    set((s) => ({
      mode: 'overview',
      floor: null,
      unit: null,
      room: null,
      explode: false,
      section: false,
      view: 'free',
      tour: false,
      resetTick: s.resetTick + 1,
    })),
  zoom: (dir) => set((s) => ({ zoomTick: { n: s.zoomTick.n + 1, dir } })),
  setQuality: (quality) => set({ quality }),
}))
