import * as THREE from 'three'
import { Builder, G } from '../lib/builder'
import {
  CORE, FLOOR_H, PH_SETBACK_Z, RESIDENTIAL_FLOORS, SLAB, UNITS, WALL_H, X_MAX, X_MIN, Z_MAX, Z_MIN,
  dirToYaw, toWorld, unitsOnFloor, type RoomDef, type Unit,
} from '../data/building'
import * as F from './furniture'
import { PALETTES, type Palette } from './furniture'

export interface LightSpot {
  x: number
  y: number
  z: number
  unit?: string
  room?: string
  power: number
}
export interface FloorBuild {
  main: { key: string; geometry: THREE.BufferGeometry }[]
  /** small furniture and decor, hidden beyond the LOD distance */
  fine: { key: string; geometry: THREE.BufferGeometry }[]
  /** tiny parts (leaves, books, tableware), hidden beyond a shorter LOD distance */
  micro: { key: string; geometry: THREE.BufferGeometry }[]
  ceiling: { key: string; geometry: THREE.BufferGeometry }[]
  lights: LightSpot[]
}

const PI = Math.PI
const BAY = 3.5
const PIERS = Array.from({ length: 9 }, (_, k) => X_MIN + k * BAY)
const SIDE_GLASS: [number, number][] = [[-8.6, -5.2], [-3.6, -1.5], [-0.9, 0.9], [1.5, 3.6], [5.2, 8.6]]

let seedState = 1
const rnd = () => ((seedState = (seedState * 16807) % 2147483647) - 1) / 2147483646
const reseed = (s: number) => (seedState = Math.max(1, Math.floor(s * 7919) % 2147483646))

// =====================================================================================================
// Plan analysis: per-room edges with open spans, doors and facades → used for walls & furniture solver
type Side = 'S' | 'N' | 'W' | 'E'
interface Edge {
  side: Side
  a: number
  b: number
  facade: boolean
  open: [number, number][]
  doors: [number, number][]
}
interface RoomInfo {
  def: RoomDef
  edges: Record<Side, Edge>
}

const overlap = (a0: number, a1: number, b0: number, b1: number): [number, number] | null => {
  const s = Math.max(a0, b0)
  const e = Math.min(a1, b1)
  return e - s > 0.05 ? [s, e] : null
}

function subtract(base: [number, number], cuts: [number, number][]): [number, number][] {
  let out: [number, number][] = [base]
  for (const [c0, c1] of cuts) {
    const next: [number, number][] = []
    for (const [s, e] of out) {
      if (c1 <= s || c0 >= e) next.push([s, e])
      else {
        if (c0 > s) next.push([s, c0])
        if (c1 < e) next.push([c1, e])
      }
    }
    out = next
  }
  return out.filter(([s, e]) => e - s > 0.05)
}

interface WallSeg {
  // in plan (u,v)
  u0: number
  v0: number
  u1: number
  v1: number
  t: number
  door?: [number, number]
  entry?: boolean
}

function analyse(unit: Unit) {
  const t = unit.template
  const rooms: RoomInfo[] = t.rooms.map((def) => {
    const [u0, u1, v0, v1] = def.r
    const mk = (side: Side, a: number, b: number): Edge => ({ side, a, b, facade: false, open: [], doors: [] })
    return { def, edges: { S: mk('S', u0, u1), N: mk('N', u0, u1), W: mk('W', v0, v1), E: mk('E', v0, v1) } }
  })
  const isPair = (list: [string, string][], a: string, b: string) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
  const walls: WallSeg[] = []
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++) {
      const A = rooms[i]
      const B = rooms[j]
      const [a0, a1, av0, av1] = A.def.r
      const [b0, b1, bv0, bv1] = B.def.r
      const open = isPair(t.open, A.def.id, B.def.id)
      const door = isPair(t.doors, A.def.id, B.def.id)
      // vertical shared line (u = const)
      for (const [ua, ub, sa, sb] of [[a1, b0, 'E', 'W'], [a0, b1, 'W', 'E']] as [number, number, Side, Side][]) {
        if (Math.abs(ua - ub) > 0.01) continue
        const ov = overlap(av0, av1, bv0, bv1)
        if (!ov) continue
        if (open) {
          A.edges[sa].open.push(ov)
          B.edges[sb].open.push(ov)
          continue
        }
        let d: [number, number] | undefined
        if (door) {
          const c = ov[1] - ov[0] > 1.6 ? ov[1] - 0.75 : (ov[0] + ov[1]) / 2
          d = [c - 0.45, c + 0.45]
          A.edges[sa].doors.push(d)
          B.edges[sb].doors.push(d)
        }
        walls.push({ u0: ua, v0: ov[0], u1: ua, v1: ov[1], t: 0.12, door: d })
      }
      // horizontal shared line (v = const)
      for (const [va, vb, sa, sb] of [[av1, bv0, 'N', 'S'], [av0, bv1, 'S', 'N']] as [number, number, Side, Side][]) {
        if (Math.abs(va - vb) > 0.01) continue
        const ov = overlap(a0, a1, b0, b1)
        if (!ov) continue
        if (open) {
          A.edges[sa].open.push(ov)
          B.edges[sb].open.push(ov)
          continue
        }
        let d: [number, number] | undefined
        if (door) {
          const c = ov[1] - ov[0] > 1.6 ? ov[0] + 0.75 : (ov[0] + ov[1]) / 2
          d = [c - 0.45, c + 0.45]
          A.edges[sa].doors.push(d)
          B.edges[sb].doors.push(d)
        }
        walls.push({ u0: ov[0], v0: va, u1: ov[1], v1: va, t: 0.12, door: d })
      }
    }
  // unit perimeter
  const fullWidth = t.w >= 27.9
  for (const r of rooms) {
    const [u0, u1, v0, v1] = r.def.r
    if (v0 < 0.01) r.edges.S.facade = true
    if (u0 < 0.01) r.edges.W.facade = true
    if (fullWidth && u1 > t.w - 0.01) r.edges.E.facade = true
    if (v1 > t.d - 0.01) {
      let d: [number, number] | undefined
      if (r.def.id === t.entry) {
        const c = (u0 + u1) / 2
        d = [c - 0.5, c + 0.5]
        r.edges.N.doors.push(d)
      }
      walls.push({ u0, v0: t.d, u1, v1: t.d, t: 0.22, door: d, entry: !!d })
    }
    if (!fullWidth && u1 > t.w - 0.01 && unit.letter === 'A') walls.push({ u0: t.w, v0, u1: t.w, v1, t: 0.22 })
  }
  return { rooms, walls }
}

/** longest solid run on any of the preferred non-facade edges */
function bestWall(r: RoomInfo, sides: Side[], minLen = 0) {
  let best: { side: Side; c: number; len: number } | null = null
  for (const s of sides) {
    const e = r.edges[s]
    if (e.facade) continue
    const pad = e.doors.map(([a, b]) => [a - 0.12, b + 0.12] as [number, number])
    const free = subtract([e.a + 0.06, e.b - 0.06], [...e.open, ...pad])
    for (const [a, b] of free) if (b - a >= minLen && (!best || b - a > best.len)) best = { side: s, c: (a + b) / 2, len: b - a }
  }
  return best
}

// =====================================================================================================
interface Ctx {
  b: Builder
  c: Builder
  unit: Unit
  p: Palette
  lights: LightSpot[]
}

function put(ctx: Ctx, u: number, v: number, du: number, dv: number, fn: () => void, y = 0) {
  const [x, z] = toWorld(ctx.unit.frame, u, v)
  ctx.b.pushTR(x, y, z, dirToYaw(ctx.unit.frame, du, dv))
  fn()
  ctx.b.pop()
}
function putC(ctx: Ctx, u: number, v: number, du: number, dv: number, fn: () => void) {
  const [x, z] = toWorld(ctx.unit.frame, u, v)
  ctx.c.pushTR(x, 0, z, dirToYaw(ctx.unit.frame, du, dv))
  fn()
  ctx.c.pop()
}

/** position against a wall edge: returns plan coords + inward direction */
function wallPos(r: RoomInfo, side: Side, c: number, inset: number): { u: number; v: number; du: number; dv: number } {
  const [u0, u1, v0, v1] = r.def.r
  switch (side) {
    case 'N':
      return { u: c, v: v1 - inset, du: 0, dv: -1 }
    case 'S':
      return { u: c, v: v0 + inset, du: 0, dv: 1 }
    case 'W':
      return { u: u0 + inset, v: c, du: 1, dv: 0 }
    case 'E':
      return { u: u1 - inset, v: c, du: -1, dv: 0 }
  }
}

const WET = new Set(['bath', 'ensuite', 'powder'])

function floorFinish(ctx: Ctx, r: RoomInfo) {
  const { unit, p, b } = ctx
  const [u0, u1, v0, v1] = r.def.r
  const [x0, z0] = toWorld(unit.frame, u0, v0)
  const [x1, z1] = toWorld(unit.frame, u1, v1)
  const key = WET.has(r.def.type) ? (p.stone === 'travertine' ? 'travertine' : 'marbleW') : r.def.type === 'kitchen' && p.floor === 'travertine' ? 'travertine' : p.floor
  b.span(key, Math.min(x0, x1), Math.max(x0, x1), 0, 0.02, Math.min(z0, z1), Math.max(z0, z1))
}

function curtains(ctx: Ctx, r: RoomInfo) {
  const { unit } = ctx
  const [u0, u1, v0, v1] = r.def.r
  const key = unit.lit ? 'curtain' : 'curtainDim'
  const h = WALL_H - 0.1
  const sheer = rnd() < 0.35 && (r.def.type === 'master' || r.def.type === 'bedroom')
  if (r.edges.S.facade) {
    const W = u1 - u0
    if (sheer) put(ctx, (u0 + u1) / 2, v0 + 0.36, 0, 1, () => ctx.b.geo(key, G.curtain(W - 0.3, h), 0, h / 2 + 0.03, 0))
    else
      for (const s of [-1, 1]) put(ctx, (u0 + u1) / 2 + s * (W / 2 - 0.55), v0 + 0.36, 0, 1, () => ctx.b.geo(key, G.curtain(0.85, h), 0, h / 2 + 0.03, 0))
    putC(ctx, (u0 + u1) / 2, v0 + 0.36, 0, 1, () => ctx.c.box('blackMetal', W - 0.2, 0.03, 0.03, 0, WALL_H - 0.04, 0))
  }
  if (r.edges.W.facade) {
    const D = v1 - v0
    for (const s of [-1, 1]) if (D > 2.4) put(ctx, u0 + 0.36, (v0 + v1) / 2 + s * (D / 2 - 0.55), 1, 0, () => ctx.b.geo(key, G.curtain(0.8, h), 0, h / 2 + 0.03, 0))
  }
}

function downlights(ctx: Ctx, r: RoomInfo, spacing = 2.2) {
  const [u0, u1, v0, v1] = r.def.r
  const nu = Math.max(1, Math.round((u1 - u0) / spacing))
  const nv = Math.max(1, Math.round((v1 - v0) / spacing))
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const u = u0 + ((u1 - u0) / nu) * (i + 0.5)
      const v = v0 + ((v1 - v0) / nv) * (j + 0.5)
      putC(ctx, u, v, 0, 1, () => ctx.c.cyl('bulb', 0.045, 0.045, 0.012, 0, WALL_H - 0.006, 0, { seg: 12 }))
    }
}

function light(ctx: Ctx, r: RoomInfo, power = 1) {
  const [x, z] = toWorld(ctx.unit.frame, (r.def.r[0] + r.def.r[1]) / 2, (r.def.r[2] + r.def.r[3]) / 2)
  ctx.lights.push({ x, y: 2.35, z, unit: ctx.unit.id, room: r.def.id, power })
}

// ----------------------------------------------------------------------------------------------------
function furnish(ctx: Ctx, r: RoomInfo, info: ReturnType<typeof analyse>) {
  const { p, b, unit } = ctx
  const [u0, u1, v0, v1] = r.def.r
  const W = u1 - u0
  const D = v1 - v0
  const cu = (u0 + u1) / 2
  const cv = (v0 + v1) / 2
  const big = unit.template.key === 'GRAND' || unit.template.key === 'PH'
  switch (r.def.type) {
    case 'living': {
      const len = Math.min(W - 1.6, big ? 3.2 : 2.7)
      const sofaV = Math.min(v1 - 0.75, v0 + 3.6)
      put(ctx, cu, sofaV - 1.2, 0, 1, () => F.rug(b, p.rug, Math.min(W - 1.0, len + 1.4), Math.min(D - 0.9, 3.0)))
      put(ctx, cu, sofaV, 0, -1, () => (big ? F.sectional(b, p, len) : F.sofa(b, p, len)))
      put(ctx, cu, sofaV - 1.35, 0, 1, () => F.coffeeTable(b, p, 0.5))
      for (const s of [-1, 1]) put(ctx, cu + s * (len / 2 + 0.38), sofaV, 0, -1, () => F.sideTable(b, p, s < 0 || big))
      if (D > 3.6) {
        put(ctx, cu - 0.95, v0 + 1.0, 0.35, 1, () => F.armchair(b, p))
        put(ctx, cu + 0.95, v0 + 1.0, -0.35, 1, () => F.armchair(b, p))
      }
      put(ctx, cu + len / 2 + 0.2, sofaV + 0.2, -0.3, -1, () => F.floorLamp(b, p))
      put(ctx, u0 + 0.5, v0 + 0.55, 1, 1, () => F.plant(b, 0, 1.05))
      if (W > 5.5) put(ctx, u1 - 0.5, v0 + 0.55, -1, 1, () => F.plant(b, 1, 1, 'potTerracotta'))
      const wall = bestWall(r, ['E', 'W', 'N'], 1.6)
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.26)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => {
          F.credenza(b, p, Math.min(2.2, wall.len - 0.4))
          b.pushTR(0, 1.75, -0.24, 0)
          F.art(b, p.arts[0], Math.min(1.5, wall.len - 0.8), 1.0)
          b.pop()
        })
      }
      if (big) {
        put(ctx, u0 + 2.2, v0 + 1.6, 0.4, 1, () => F.piano(b))
        put(ctx, u1 - 1.3, v0 + 1.2, -0.6, 1, () => F.loungeChair(b, p))
      }
      downlights(ctx, r, 2.4)
      light(ctx, r, big ? 1.4 : 1.1)
      break
    }
    case 'media': {
      const wall = bestWall(r, ['E', 'W', 'N'], 2.0)
      put(ctx, cu, cv, 0, 1, () => F.rug(b, 'rug1', W - 1.0, D - 1.2))
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.25)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.tvConsole(b, p, Math.min(2.4, wall.len - 0.5)))
        const far = wallPos(r, wall.side, wall.c, wall.side === 'N' || wall.side === 'S' ? D - 1.1 : W - 1.1)
        put(ctx, far.u, far.v, -wp.du, -wp.dv, () => F.sofa(b, p, 2.4))
      }
      put(ctx, u0 + 0.5, v0 + 0.5, 1, 1, () => F.plant(b, 2, 0.9, 'potBlack'))
      downlights(ctx, r)
      light(ctx, r, 0.9)
      break
    }
    case 'dining': {
      const along = W >= D
      const len = Math.min((along ? W : D) - 1.8, 2.6)
      const round = len < 1.6
      put(ctx, cu, cv, along ? 0 : 1, along ? 1 : 0, () => F.diningSet(b, p, Math.max(1.6, len), len > 2.1 ? 3 : 2, round))
      putC(ctx, cu, cv, along ? 0 : 1, along ? 1 : 0, () => F.pendant(ctx.c, p, 1.75, WALL_H, round ? 1 : 2))
      const wall = bestWall(r, ['E', 'W', 'N'], 1.8)
      if (wall && (wall.side === 'E' || wall.side === 'W' ? W : D) > 3.1) {
        const wp = wallPos(r, wall.side, wall.c, 0.25)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => {
          F.credenza(b, p, Math.min(1.8, wall.len - 0.4))
          b.pushTR(0, 1.7, -0.24, 0)
          F.art(b, p.arts[1], 1.0, 1.25)
          b.pop()
        })
      }
      put(ctx, u1 - 0.45, v0 + 0.45, -1, 1, () => F.plant(b, 2, 0.85, 'potTerracotta'))
      light(ctx, r, 1.0)
      break
    }
    case 'kitchen': {
      const wall = bestWall(r, ['N', 'E', 'W'], 2.2)
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.33)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.kitchenRun(b, p, Math.min(wall.len - 0.1, 4.8), true, wall.len > 3.0))
      }
      if (D >= 3.3 && W >= 2.9) {
        const iw = Math.min(W - 1.3, 2.4)
        put(ctx, cu, v0 + Math.max(1.0, D - 2.25), 0, -1, () => F.island(b, p, iw, iw > 2 ? 3 : 2))
        for (const s of iw > 2 ? [-0.6, 0, 0.6] : [-0.4, 0.4]) putC(ctx, cu + s, v0 + Math.max(1.0, D - 2.25), 0, 1, () => F.pendant(ctx.c, p, 1.85, WALL_H, 1))
      } else if (D >= 2.8 && W >= 2.4) {
        put(ctx, cu, v0 + 1.0, 0, 1, () => F.diningSet(b, p, 1.4, 2, true))
      }
      downlights(ctx, r, 1.6)
      light(ctx, r, 0.9)
      break
    }
    case 'master':
    case 'bedroom': {
      const master = r.def.type === 'master'
      const bw = master ? (big ? 2.0 : 1.8) : 1.5
      const need = bw + (master ? 1.3 : 1.15)
      const wall = bestWall(r, ['N', 'E', 'W'], need) ?? bestWall(r, ['N', 'E', 'W'], 0)
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 1.1)
        const lenAway = wall.side === 'N' ? D : W
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => {
          F.rug(b, p.rug, bw + 1.4, 2.6)
          b.pushTR(0, 0, -0.02, 0)
          F.bed(b, p, bw, 2.1)
          b.pop()
          if (lenAway > 3.4) {
            b.pushTR(0, 0, 1.35, 0)
            F.bench(b, p, bw - 0.3)
            b.pop()
          }
          b.pushTR(0, 1.85, -1.12, 0)
          F.art(b, p.arts[master ? 1 : 0], master ? 1.2 : 0.9, 0.7)
          b.pop()
        })
      }
      if (r.edges.S.facade && D > 3.9 && W > 3.4) {
        put(ctx, u1 - 0.75, v0 + 0.85, -1, 0.6, () => F.armchair(b, p, p.accent))
        put(ctx, u1 - 0.42, v0 + 0.4, -1, 1, () => F.standingLamp(b, p))
      } else if (r.edges.W.facade && !master && D > 3.6) {
        put(ctx, u0 + 0.55, v1 - 0.95, 1, 0, () => F.desk(b, p, 1.2))
      }
      if (master && !info.rooms.some((x) => x.def.type === 'walkin')) {
        const w2 = bestWall(r, ['E', 'W'], 1.6)
        if (w2 && w2.side !== wall?.side) {
          const wp = wallPos(r, w2.side, w2.c, 0.31)
          put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.wardrobe(b, p, Math.min(2.4, w2.len - 0.3)))
        }
      }
      put(ctx, u0 + 0.45, v0 + 0.45, 1, 1, () => F.plant(b, rnd() > 0.5 ? 0 : 1, 0.9))
      curtains(ctx, r)
      downlights(ctx, r, 2.6)
      light(ctx, r, master ? 1.0 : 0.8)
      return
    }
    case 'study':
    case 'library': {
      const lib = r.def.type === 'library'
      if (r.edges.S.facade) put(ctx, cu, v0 + 0.75, 0, 1, () => F.desk(b, p, Math.min(1.6, W - 0.8)))
      else if (r.edges.W.facade) put(ctx, u0 + 0.75, cv, 1, 0, () => F.desk(b, p, Math.min(1.6, D - 0.8)))
      const walls = [bestWall(r, ['N', 'E', 'W'], 1.2)]
      if (lib) walls.push(bestWall(r, ['E', 'W'], 1.2))
      walls.forEach((w, i) => {
        if (!w) return
        const wp = wallPos(r, w.side, w.c, 0.2)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.bookshelf(b, p, Math.min(3.2, w.len - 0.2), 2.4, unit.floor * 7 + i + r.def.r[0]))
      })
      put(ctx, cu, cv + 0.2, 0, 1, () => F.rug(b, p.rug, Math.min(2.4, W - 0.8), Math.min(1.8, D - 0.9)))
      put(ctx, u1 - 0.8, v1 - (lib ? 1.4 : 1.0), -0.7, -1, () => F.loungeChair(b, p))
      downlights(ctx, r)
      light(ctx, r, 0.7)
      break
    }
    case 'bath':
    case 'ensuite':
    case 'powder': {
      const wall = bestWall(r, ['N', 'E', 'W'], 1.2)
      const vw = wall ? Math.min(wall.len - 0.3, r.def.type === 'ensuite' ? 1.9 : 1.2) : 1
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.27)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.vanity(b, p, vw, vw > 1.6))
      }
      const other = bestWall(r, ['E', 'W', 'N', 'S'].filter((s) => s !== wall?.side) as Side[], 0.8)
      if (other) {
        const wp = wallPos(r, other.side, other.c + (other.len > 1.6 ? other.len / 2 - 0.5 : 0), 0.32)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.toilet(b))
      }
      if (r.def.type !== 'powder') {
        if (W * D > 7 && Math.max(W, D) >= 2.4) {
          const alongU = W >= D
          put(ctx, alongU ? cu : u1 - 0.65, alongU ? v1 - 0.7 : cv, alongU ? 0 : -1, alongU ? -1 : 0, () => F.bathtub(b, 1.6))
          if (r.def.type === 'ensuite' && Math.min(W, D) > 2.6) put(ctx, u0 + 0.7, v0 + 0.7, 1, 1, () => F.shower(b, 1.1, 1.1))
        } else put(ctx, u1 - 0.6, v1 - 0.6, -1, -1, () => F.shower(b, 0.95, 0.95))
        put(ctx, u0 + 0.12, cv, 1, 0, () => F.towelRail(b), 0)
      }
      put(ctx, u0 + 0.35, v0 + 0.35, 1, 1, () => F.plant(b, 1, 0.55, 'potBlack'))
      downlights(ctx, r, 1.5)
      break
    }
    case 'walkin': {
      const along = W >= D
      for (const s of [-1, 1]) {
        if (along) put(ctx, cu, s < 0 ? v0 + 0.32 : v1 - 0.32, 0, -s, () => F.wardrobe(b, p, W - 0.4))
        else put(ctx, s < 0 ? u0 + 0.32 : u1 - 0.32, cv, -s, 0, () => F.wardrobe(b, p, D - 0.4))
      }
      put(ctx, cu, cv, 0, 1, () => b.cyl(p.accent, 0.38, 0.38, 0.42, 0, 0.21, 0, { seg: 28 }))
      downlights(ctx, r, 1.4)
      break
    }
    case 'hall': {
      const wall = bestWall(r, ['E', 'W', 'S'], 1.2)
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.22)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => {
          b.rbox(p.wood, Math.min(1.3, wall.len - 0.3), 0.06, 0.36, 0.01, 0, 0.82, 0)
          for (const s of [-1, 1]) b.box(p.metal, 0.03, 0.8, 0.3, s * (Math.min(1.3, wall.len - 0.3) / 2 - 0.08), 0.4, 0)
          F.vase(b, 'ceramic', 0.3, 0.85, 0, 0.4)
          b.pushTR(0, 1.65, -0.17, 0)
          F.art(b, p.arts[1], 0.7, 0.9, 'brass')
          b.pop()
        })
      }
      downlights(ctx, r, 1.6)
      break
    }
    case 'storage': {
      const wall = bestWall(r, ['N', 'E', 'W'], 0.8)
      if (wall) {
        const wp = wallPos(r, wall.side, wall.c, 0.2)
        put(ctx, wp.u, wp.v, wp.du, wp.dv, () => F.bookshelf(b, p, Math.min(2, wall.len - 0.2), 2.2, 3))
      }
      break
    }
  }
  if (r.edges.S.facade || r.edges.W.facade) curtains(ctx, r)
}

// ----------------------------------------------------------------------------------------------------
function walls(ctx: Ctx, info: ReturnType<typeof analyse>) {
  const { unit, b, p } = ctx
  const wallKey = unit.lit ? 'plasterLit' : p.wall
  for (const w of info.walls) {
    const [x0, z0] = toWorld(unit.frame, w.u0, w.v0)
    const [x1, z1] = toWorld(unit.frame, w.u1, w.v1)
    const horiz = Math.abs(z0 - z1) < 0.01
    const a0 = horiz ? Math.min(x0, x1) : Math.min(z0, z1)
    const a1 = horiz ? Math.max(x0, x1) : Math.max(z0, z1)
    const fixed = horiz ? z0 : x0
    const seg = (s: number, e: number, y0: number, y1: number) => {
      if (e - s < 0.01) return
      if (horiz) b.span(wallKey, s, e, y0, y1, fixed - w.t / 2, fixed + w.t / 2)
      else b.span(wallKey, fixed - w.t / 2, fixed + w.t / 2, y0, y1, s, e)
    }
    const ext = w.t / 2
    if (!w.door) seg(a0 - ext * 0.5, a1 + ext * 0.5, 0, WALL_H)
    else {
      // door coordinates are in plan space; convert to world along the same axis
      const [dx0, dz0] = toWorld(unit.frame, horiz ? w.door[0] : w.u0, horiz ? w.v0 : w.door[0])
      const [dx1, dz1] = toWorld(unit.frame, horiz ? w.door[1] : w.u0, horiz ? w.v0 : w.door[1])
      const g0 = horiz ? Math.min(dx0, dx1) : Math.min(dz0, dz1)
      const g1 = horiz ? Math.max(dx0, dx1) : Math.max(dz0, dz1)
      seg(a0 - ext * 0.5, g0, 0, WALL_H)
      seg(g1, a1 + ext * 0.5, 0, WALL_H)
      seg(g0, g1, 2.2, WALL_H)
      // door leaf, swung open
      const leafKey = w.entry ? 'walnutFurn' : p.cabinet === 'lacquerK' ? 'walnutFurn' : 'lacquerW'
      const ang = w.entry ? 0.35 : 1.25
      const hw = g1 - g0 - 0.04
      if (horiz) {
        const side = fixed > 0 === w.entry ? -1 : 1
        const hx = g0 + 0.02
        const cx = hx + Math.cos(ang) * hw * 0.5
        const cz = fixed + side * Math.sin(ang) * hw * 0.5
        b.box(leafKey, hw, 2.15, 0.045, cx, 1.075, cz, { ry: -side * ang })
        b.box('brass', 0.02, 0.02, 0.14, hx + Math.cos(ang) * (hw - 0.08), 1.0, fixed + side * Math.sin(ang) * (hw - 0.08), { ry: -side * ang })
      } else {
        const hz = g0 + 0.02
        const cz = hz + Math.cos(ang) * hw * 0.5
        const cx = fixed + Math.sin(ang) * hw * 0.5
        b.box(leafKey, 0.045, 2.15, hw, cx, 1.075, cz, { ry: -ang })
      }
      // frame
      if (horiz) {
        b.box('blackMetal', 0.03, 2.2, w.t + 0.02, g0, 1.1, fixed)
        b.box('blackMetal', 0.03, 2.2, w.t + 0.02, g1, 1.1, fixed)
      } else {
        b.box('blackMetal', w.t + 0.02, 2.2, 0.03, fixed, 1.1, g0)
        b.box('blackMetal', w.t + 0.02, 2.2, 0.03, fixed, 1.1, g1)
      }
    }
  }
}

function buildUnit(b: Builder, c: Builder, unit: Unit, lights: LightSpot[]) {
  reseed(unit.floor * 31 + unit.letter.charCodeAt(0))
  const p = PALETTES[unit.palette]
  const info = analyse(unit)
  const ctx: Ctx = { b, c, unit, p, lights }
  for (const r of info.rooms) floorFinish(ctx, r)
  walls(ctx, info)
  b.fineBelow = FINE_RADIUS
  b.microBelow = MICRO_RADIUS
  for (const r of info.rooms) furnish(ctx, r, info)
  b.fineBelow = b.microBelow = 0
}

/** bounding radius (metres) under which furnishing parts go to the distance-culled LOD batches */
const FINE_RADIUS = 0.45
const MICRO_RADIUS = 0.14

// =====================================================================================================
// Facade
function facadeFront(b: Builder, floor: number, H: number) {
  const top = H - 0.42
  const ph = floor === RESIDENTIAL_FLOORS
  for (let k = 0; k < PIERS.length; k++) {
    const x = PIERS[k]
    const corner = k === 0 || k === PIERS.length - 1
    const w = corner ? 0.7 : 0.46
    const xc = corner ? x + (k === 0 ? 0.2 : -0.2) : x
    b.span('stone', xc - w / 2, xc + w / 2, 0.1, top, Z_MAX - 0.22, Z_MAX + 0.52)
    if (!corner) b.span('bronze', x - 0.03, x + 0.03, 0.1, top, Z_MAX + 0.52, Z_MAX + 0.56)
  }
  const gz = ph ? PH_SETBACK_Z : Z_MAX - 0.2
  if (ph) {
    for (let x = X_MIN + 0.3; x < X_MAX - 0.3; x += 1.75) {
      b.span('glass', x, Math.min(x + 1.75, X_MAX - 0.3), 0.04, WALL_H, gz - 0.02, gz + 0.01)
      b.span('bronze', x - 0.025, x + 0.025, 0.04, WALL_H, gz - 0.05, gz + 0.05)
    }
    b.span('bronze', X_MIN + 0.3, X_MAX - 0.3, WALL_H - 0.06, WALL_H, gz - 0.05, gz + 0.05)
    b.span('bronze', X_MIN + 0.3, X_MAX - 0.3, 0.02, 0.08, gz - 0.05, gz + 0.05)
    // terrace: deck, balustrade, planters, lounge
    b.span('deck', X_MIN + 0.3, X_MAX - 0.3, 0, 0.04, gz + 0.05, Z_MAX - 0.22)
    for (let k = 0; k < 8; k++) {
      const x0 = PIERS[k] + 0.3
      const x1 = PIERS[k + 1] - 0.3
      b.span('railGlass', x0, x1, 0.1, 1.1, Z_MAX + 0.1, Z_MAX + 0.12)
      b.span('bronze', x0, x1, 1.1, 1.14, Z_MAX + 0.08, Z_MAX + 0.14)
    }
    for (const x of [-10.5, -3.5, 3.5, 10.5]) {
      b.span('stoneWarm', x - 1.2, x + 1.2, 0.04, 0.5, Z_MAX - 0.95, Z_MAX - 0.3)
      for (let i = 0; i < 7; i++) b.geo(i % 2 ? 'leaf' : 'leafOlive', G.blob(i + 20), x - 1.0 + i * 0.33, 0.62, Z_MAX - 0.62, 0.26, 0.24, 0.24)
    }
    const p = PALETTES[1]
    b.pushTR(-7.0, 0.04, 8.45, PI)
    F.outdoorLounger(b)
    b.pop()
    b.pushTR(-5.6, 0.04, 8.45, PI)
    F.outdoorLounger(b)
    b.pop()
    b.pushTR(7, 0.04, 8.45, 0)
    F.diningSet(b, { ...p, accent: 'linen', wood: 'deck', stone: 'stone' }, 1.8, 2)
    b.pop()
  } else {
    for (let k = 0; k < 8; k++) {
      const x0 = PIERS[k] + 0.23
      const x1 = PIERS[k + 1] - 0.23
      b.span('glass', x0, x1, 0.06, WALL_H, gz - 0.02, gz + 0.01)
      const xm = (x0 + x1) / 2
      b.span('bronze', xm - 0.025, xm + 0.025, 0.06, WALL_H, gz - 0.05, gz + 0.04)
      b.span('bronze', x0, x1, 0.02, 0.1, gz - 0.05, gz + 0.04)
      b.span('frame', x0, x1, WALL_H - 0.05, WALL_H + 0.02, gz - 0.05, gz + 0.04)
    }
    // balconies (staggered rhythm)
    const bays = floor === 7 ? [[2, 5]] : floor % 2 === 0 ? [[0, 1], [6, 7]] : [[1, 2], [5, 6]]
    for (const [k0, k1] of bays) {
      const x0 = PIERS[k0] + 0.23
      const x1 = PIERS[k1 + 1] - 0.23
      const zf = Z_MAX + 1.75
      b.span('stone', x0, x1, -0.3, 0.0, Z_MAX + 0.52, zf)
      b.span('deck', x0, x1, 0.0, 0.03, Z_MAX - 0.15, zf - 0.04)
      b.span('railGlass', x0, x1, 0.06, 1.08, zf - 0.05, zf - 0.03)
      b.span('bronze', x0, x1, 1.08, 1.12, zf - 0.07, zf - 0.01)
      for (const x of [x0, x1]) {
        b.span('railGlass', x - 0.01, x + 0.01, 0.06, 1.08, Z_MAX + 0.56, zf - 0.05)
        b.span('bronze', x - 0.02, x + 0.02, 1.08, 1.12, Z_MAX + 0.56, zf - 0.05)
      }
      for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.7) b.cyl('bulb', 0.05, 0.05, 0.012, x, -0.307, Z_MAX + 1.15, { seg: 12 })
      // balcony life
      reseed(floor * 13 + k0)
      const p = PALETTES[(floor + k0) % 4]
      const choice = rnd()
      const xmid = (x0 + x1) / 2
      if (choice < 0.45) {
        b.pushTR(xmid - 0.9, 0.03, Z_MAX + 1.0, 0)
        b.cyl(p.stone, 0.32, 0.32, 0.03, 0, 0.72, 0, { seg: 24 })
        b.cyl('bronzeDark', 0.02, 0.02, 0.7, 0, 0.36, 0, { seg: 8 })
        for (const s of [-1, 1]) {
          b.pushTR(s * 0.65, 0, 0, -s * PI / 2)
          F.diningChair(b, { ...p, accent: 'linen', wood: 'bronzeDark' })
          b.pop()
        }
        b.pop()
      } else if (choice < 0.8) {
        b.pushTR(xmid, 0.03, Z_MAX + 1.0, PI / 2)
        F.outdoorLounger(b)
        b.pop()
      }
      b.pushTR(x1 - 0.45, 0.03, zf - 0.45, 0)
      F.plant(b, choice > 0.5 ? 2 : 1, 0.75, 'potStone')
      b.pop()
    }
  }
  // slab edge band
  b.span('stone', X_MIN - 0.14, X_MAX + 0.14, -SLAB - 0.1, 0.1, Z_MAX - 0.05, Z_MAX + 0.56)
}

function facadeSides(b: Builder, H: number, zMax: number) {
  const top = H - 0.42
  for (const s of [-1, 1]) {
    const xf = s * X_MAX
    const spans = SIDE_GLASS.filter(([a]) => a < zMax - 0.4).map(([a, c]) => [a, Math.min(c, zMax - 0.4)] as [number, number])
    const solid = subtract([Z_MIN + 0.3, zMax - 0.05], spans)
    for (const [a, c] of solid) b.span('stone', s < 0 ? xf - 0.22 : xf - 0.04, s < 0 ? xf + 0.04 : xf + 0.22, 0.1, top, a, c)
    for (const [a, c] of spans) {
      b.span('glass', xf - 0.16 * s - 0.015, xf - 0.16 * s + 0.015, 0.06, WALL_H, a, c)
      b.span('bronze', xf - 0.2 * s - 0.03, xf - 0.2 * s + 0.03, 0.02, 0.1, a, c)
      b.span('frame', xf - 0.2 * s - 0.03, xf - 0.2 * s + 0.03, WALL_H - 0.05, WALL_H + 0.02, a, c)
      if (c - a > 2.5) b.span('bronze', xf - 0.2 * s - 0.03, xf - 0.2 * s + 0.03, 0.06, WALL_H, (a + c) / 2 - 0.025, (a + c) / 2 + 0.025)
      // vertical bronze fins outside
      b.span('bronze', s < 0 ? xf - 0.42 : xf + 0.04, s < 0 ? xf - 0.04 : xf + 0.42, 0.1, top, a + 0.02, a + 0.08)
    }
    b.span('stone', s < 0 ? xf - 0.14 : xf - 0.05, s < 0 ? xf + 0.05 : xf + 0.14, -SLAB - 0.1, 0.1, Z_MIN - 0.14, Z_MAX + 0.14)
  }
}

function facadeBack(b: Builder, H: number) {
  const top = H - 0.42
  for (let k = 0; k < PIERS.length; k++) {
    const x = PIERS[k]
    const corner = k === 0 || k === PIERS.length - 1
    const w = corner ? 0.7 : 0.4
    const xc = corner ? x + (k === 0 ? 0.2 : -0.2) : x
    b.span('stone', xc - w / 2, xc + w / 2, 0.1, top, Z_MIN - 0.4, Z_MIN + 0.22)
  }
  for (let k = 0; k < 8; k++) {
    let x0 = PIERS[k] + 0.2
    let x1 = PIERS[k + 1] - 0.2
    if (x1 > CORE.x0 && x0 < CORE.x1) {
      // core: solid stone with a slender slot
      b.span('stone', Math.max(x0, CORE.x0) - 0.01, Math.min(x1, CORE.x1) + 0.01, 0.1, top, Z_MIN - 0.08, Z_MIN + 0.2)
      if (x0 < CORE.x0) x1 = CORE.x0
      else if (x1 > CORE.x1) x0 = CORE.x1
      else continue
    }
    const gz = Z_MIN + 0.2
    b.span('glass', x0, x1, 0.06, WALL_H, gz - 0.01, gz + 0.02)
    b.span('bronze', x0, x1, 0.02, 0.1, gz - 0.04, gz + 0.05)
    b.span('frame', x0, x1, WALL_H - 0.05, WALL_H + 0.02, gz - 0.04, gz + 0.05)
    for (const y of [2.45, 2.72, 2.99]) b.span('bronze', x0, x1, y, y + 0.035, Z_MIN - 0.32, Z_MIN - 0.04)
  }
  b.span('stone', X_MIN - 0.14, X_MAX + 0.14, -SLAB - 0.1, 0.1, Z_MIN - 0.4, Z_MIN + 0.05)
}

// =====================================================================================================
function coreAndCorridor(b: Builder, c: Builder, H: number, floorIdx: number, lights: LightSpot[]) {
  // corridor
  b.span('carpet', X_MIN + 0.3, X_MAX - 0.3, 0, 0.02, -0.9, 0.9)
  b.span('marbleB', X_MIN + 0.3, X_MAX - 0.3, 0, 0.018, -1.0, 1.0)
  for (let x = -11; x <= 11; x += 4.4) {
    if (Math.abs(x) < 2.8) continue
    for (const s of [-1, 1]) b.box('sconce', 0.08, 0.36, 0.06, x, 1.95, s * 0.86)
    c.cyl('bulb', 0.04, 0.04, 0.012, x, WALL_H - 0.006, 0, { seg: 10 })
  }
  lights.push({ x: -7, y: 2.3, z: 0, power: 0.4 }, { x: 7, y: 2.3, z: 0, power: 0.4 })
  // core walls
  const t = 0.25
  b.span('concrete', CORE.x0 - t / 2, CORE.x0 + t / 2, 0, WALL_H, CORE.z0 + 0.2, CORE.z1)
  b.span('concrete', CORE.x1 - t / 2, CORE.x1 + t / 2, 0, WALL_H, CORE.z0 + 0.2, CORE.z1)
  // lift lobby wall with bronze doors
  const lifts = [-1.3, 1.3]
  let last = CORE.x0
  for (const lx of lifts) {
    b.span('stoneWarm', last, lx - 0.55, 0, WALL_H, CORE.z1 - 0.25, CORE.z1)
    b.span('stoneWarm', lx - 0.55, lx + 0.55, 2.3, WALL_H, CORE.z1 - 0.25, CORE.z1)
    b.span('bronze', lx - 0.52, lx + 0.52, 0.02, 2.3, CORE.z1 - 0.2, CORE.z1 - 0.15)
    b.span('bronzeDark', lx - 0.003, lx + 0.003, 0.02, 2.3, CORE.z1 - 0.15, CORE.z1 - 0.14)
    b.span('shaft', lx - 0.95, lx + 0.95, -0.2, 0.01, -3.6, CORE.z1 - 0.25)
    last = lx + 0.55
  }
  b.span('stoneWarm', last, CORE.x1, 0, WALL_H, CORE.z1 - 0.25, CORE.z1)
  b.span('concrete', CORE.x0, CORE.x1, 0, WALL_H, -3.75, -3.6)
  b.span('concrete', -0.12, 0.12, 0, WALL_H, -3.6, CORE.z1 - 0.25)
  // stair: two flights + landings
  if (floorIdx > 0) {
    const steps = 10
    const rise = H / (steps * 2)
    for (let i = 0; i < steps; i++) {
      b.span('concrete', CORE.x0 + 0.15, -0.08, 0, rise * (i + 1), -4.3 - i * 0.28, -4.3 - (i + 1) * 0.28)
      b.span('concrete', 0.08, CORE.x1 - 0.15, 0, H / 2 + rise * (i + 1), -9.1 + i * 0.28, -9.1 + (i + 1) * 0.28)
    }
    b.span('concrete', CORE.x0 + 0.15, CORE.x1 - 0.15, 0, H / 2, -9.3, -7.1 + 0.0)
    b.span('bronzeDark', -0.06, 0.06, 0, WALL_H, -9.1, -4.3)
    b.span('bronze', -0.08, 0.08, 1.0, 1.04, -9.1, -4.3)
  }
}

// =====================================================================================================
function buildResidential(i: number): FloorBuild {
  const b = new Builder()
  const c = new Builder()
  const lights: LightSpot[] = []
  const H = FLOOR_H
  b.span('slab', X_MIN, X_MAX, -SLAB, 0, Z_MIN, Z_MAX)
  c.span('ceiling', X_MIN + 0.2, X_MAX - 0.2, WALL_H - 0.002, WALL_H, -1.0, 1.0)
  c.span('ceiling', CORE.x0, CORE.x1, WALL_H - 0.002, WALL_H, Z_MIN + 0.2, -1.0)
  for (const u of unitsOnFloor(i)) {
    const r = u.rect
    c.span(u.lit ? 'ceilingLit' : 'ceiling', Math.max(r.x0, X_MIN + 0.2), Math.min(r.x1, X_MAX - 0.2), WALL_H - 0.002, WALL_H, Math.max(r.z0, Z_MIN + 0.2), Math.min(r.z1, Z_MAX - 0.2))
  }
  facadeFront(b, i, H)
  facadeSides(b, H, i === RESIDENTIAL_FLOORS ? PH_SETBACK_Z : Z_MAX)
  facadeBack(b, H)
  coreAndCorridor(b, c, H, i, lights)
  for (const u of unitsOnFloor(i)) buildUnit(b, c, u, lights)
  return { main: b.build(), fine: b.buildFine(), micro: b.buildMicro(), ceiling: c.build(), lights }
}

function buildLobby(): FloorBuild {
  const b = new Builder()
  const c = new Builder()
  const lights: LightSpot[] = []
  const H = 5.4
  const top = H - 0.42
  b.span('granite', X_MIN - 0.3, X_MAX + 0.3, 0, 0.15, Z_MIN - 0.3, Z_MAX + 0.6)
  b.span('marbleW', X_MIN + 0.2, X_MAX - 0.2, 0.15, 0.17, Z_MIN + 0.2, Z_MAX - 0.2)
  // front: piers + double-height glazing
  for (let k = 0; k < PIERS.length; k++) {
    const x = PIERS[k]
    const corner = k === 0 || k === PIERS.length - 1
    const w = corner ? 0.7 : 0.5
    const xc = corner ? x + (k === 0 ? 0.2 : -0.2) : x
    b.span('stone', xc - w / 2, xc + w / 2, 0.15, top, Z_MAX - 0.22, Z_MAX + 0.56)
  }
  const gz = Z_MAX - 0.25
  for (let x = X_MIN + 0.3; x < X_MAX - 0.3; x += 1.75) {
    const door = Math.abs(x + 0.875) < 2.5
    b.span('glass', x, x + 1.75, 0.17, top, gz - 0.015, gz + 0.015)
    b.span('bronze', x - 0.025, x + 0.025, 0.17, top, gz - 0.06, gz + 0.06)
    if (door) b.span('bronze', x + 0.75, x + 0.8, 0.9, 2.2, gz + 0.03, gz + 0.09)
  }
  b.span('bronze', X_MIN + 0.3, X_MAX - 0.3, 3.0, 3.06, gz - 0.06, gz + 0.06)
  // entrance canopy
  b.span('bronzeDark', -7.1, 7.1, 4.05, 4.4, Z_MAX + 0.56, Z_MAX + 4.6)
  b.span('stone', -7.2, 7.2, 4.4, 4.48, Z_MAX + 0.56, Z_MAX + 4.7)
  for (let x = -6.3; x <= 6.31; x += 1.4) for (const z of [Z_MAX + 1.6, Z_MAX + 3.4]) b.cyl('bulb', 0.06, 0.06, 0.012, x, 4.043, z, { seg: 12 })
  // sides + back
  for (const s of [-1, 1]) {
    const xf = s * X_MAX
    b.span('stone', s < 0 ? xf - 0.22 : xf - 0.04, s < 0 ? xf + 0.04 : xf + 0.22, 0.15, top, Z_MIN + 0.3, Z_MAX - 0.3)
    for (const z of [-5.5, 0, 5.5]) {
      b.span('glass', xf - s * 0.1 - 0.015, xf - s * 0.1 + 0.015, 0.6, top - 0.4, z - 0.6, z + 0.6)
      b.span('frame', s < 0 ? xf - 0.26 : xf - 0.04, s < 0 ? xf + 0.04 : xf + 0.26, 0.6, top - 0.4, z - 0.64, z - 0.6)
      b.span('frame', s < 0 ? xf - 0.26 : xf - 0.04, s < 0 ? xf + 0.04 : xf + 0.26, 0.6, top - 0.4, z + 0.6, z + 0.64)
    }
  }
  b.span('stone', X_MIN + 0.3, X_MAX - 0.3, 0.15, top, Z_MIN - 0.2, Z_MIN + 0.22)
  b.span('stone', X_MIN - 0.14, X_MAX + 0.14, top, H + 0.1, Z_MAX - 0.05, Z_MAX + 0.56)
  // interior: reception, lounge, art wall, chandelier
  const p = PALETTES[1]
  b.pushTR(6.4, 0.17, 3.0, 0)
  b.rbox('marbleB', 3.4, 1.05, 0.8, 0.02, 0, 0.525, 0)
  b.box('bronze', 3.42, 0.04, 0.82, 0, 0.75, 0)
  b.box('walnutFurn', 3.6, 0.05, 0.9, 0, 1.07, -0.05)
  F.tableLamp(b, p, -1.2, 1.095, -0.1)
  b.pop()
  b.pushTR(6.4, 0.17, -0.2, 0)
  F.art(b, 'art1', 3.0, 2.2, 'brass')
  b.pop()
  b.pushTR(-7, 0.17, 3.2, 0)
  F.rug(b, 'rug1', 5.2, 3.6)
  b.pushTR(0, 0, -1.25, 0)
  F.sofa(b, p, 2.8)
  b.pop()
  b.pushTR(0, 0, 1.3, PI)
  F.sofa(b, { ...p, sofa: 'fabricCream' }, 2.8)
  b.pop()
  F.coffeeTable(b, p, 0.7)
  b.pop()
  b.pushTR(-7, 0.17, -0.2, 0)
  F.art(b, 'art0', 4.2, 2.4, 'bronze')
  b.pop()
  for (const [x, z] of [[-12.6, 8.2], [12.6, 8.2], [-12.6, -1.2], [12.6, -1.8]]) {
    b.pushTR(x, 0.17, z, 0)
    F.plant(b, 2, 1.5, 'potBlack')
    b.pop()
  }
  // slatted bronze screens framing the lift hall
  for (const s of [-1, 1]) {
    for (let z = -8.6; z < -1.5; z += 0.24) b.span('bronze', s * 3.6 - 0.07, s * 3.6 + 0.07, 0.17, 3.1, z, z + 0.035)
    b.span('bronzeDark', s * 3.6 - 0.1, s * 3.6 + 0.1, 3.1, 3.16, -8.7, -1.4)
  }
  // floor inlay: travertine border + walnut threshold along the entry axis
  b.span('travertine', X_MIN + 0.8, X_MAX - 0.8, 0.17, 0.172, Z_MAX - 1.4, Z_MAX - 0.9)
  b.span('travertine', -3.0, 3.0, 0.17, 0.172, -1.4, Z_MAX - 1.4)
  b.span('marbleB', -2.6, 2.6, 0.172, 0.174, -1.0, Z_MAX - 1.8)
  // centrepiece: round stone table with an arrangement, under the main chandelier axis
  b.pushTR(0, 0.17, 3.2, 0)
  b.cyl('marbleB', 0.7, 0.62, 0.78, 0, 0.39, 0, { seg: 40 })
  b.cyl('travertine', 1.05, 1.05, 0.06, 0, 0.81, 0, { seg: 48 })
  F.vase(b, 'ceramic', 0, 0.84, 0, 0.55)
  F.vase(b, 'potBlack', 0.55, 0.84, 0.2, 0.28)
  b.pushTR(-0.1, 1.2, 0, 0)
  F.plant(b, 1, 0.55, 'ceramic')
  b.pop()
  b.pop()
  // second lounge, front right by the glazing
  const p2 = PALETTES[0]
  b.pushTR(7.6, 0.17, 7.3, PI)
  F.rug(b, 'rug0', 5.4, 3.4)
  F.sectional(b, { ...p2, sofa: 'fabricCream' }, 3.4)
  b.pushTR(0.2, 0, 1.25, 0)
  F.coffeeTable(b, p2, 0.6)
  b.pop()
  for (const s of [-1, 1]) {
    b.pushTR(s * 2.3, 0, 1.3, s * -PI / 2)
    F.loungeChair(b, { ...p2, sofa: 'leatherCognac' })
    b.pop()
  }
  b.pop()
  // residents' library: shelving along the west wall + reading chairs
  const p3 = PALETTES[1]
  for (const [z, seed] of [[-7.6, 3], [-3.4, 7]] as const) {
    b.pushTR(X_MIN + 0.45, 0.17, z, PI / 2)
    F.bookshelf(b, p3, 2.6, 2.9, seed)
    b.pop()
  }
  b.pushTR(-10.2, 0.17, -5.0, 0)
  F.rug(b, 'rug2', 3.6, 3.4)
  for (const [x, z, r] of [[-0.9, -0.6, PI / 2 - 0.4], [0.9, 0.7, -PI / 2 - 0.4]] as const) {
    b.pushTR(x, 0, z, r)
    F.loungeChair(b, p3)
    b.pop()
  }
  b.pushTR(0.1, 0, 0, 0)
  F.sideTable(b, p3, true)
  b.pop()
  b.pushTR(1.4, 0, -1.3, 0)
  F.floorLamp(b, p3)
  b.pop()
  b.pop()
  // parcel room / residents' lockers along the east wall
  b.pushTR(X_MAX - 0.4, 0.17, -2.7, -PI / 2)
  b.box('walnutFurn', 3.6, 2.6, 0.5, 0, 1.3, 0)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    b.box('bronzeDark', 0.62, 0.56, 0.02, -1.4 + i * 0.7, 0.32 + j * 0.62, 0.26)
    b.box('brass', 0.12, 0.015, 0.03, -1.25 + i * 0.7, 0.45 + j * 0.62, 0.28)
  }
  b.box('stoneWarm', 3.8, 0.06, 0.6, 0, 2.63, 0.02)
  b.pop()
  b.pushTR(10.2, 0.17, -7.4, 0)
  F.bench(b, p3, 2.2)
  b.pop()
  // gallery benches along the screens
  for (const s of [-1, 1]) {
    b.pushTR(s * 4.4, 0.17, -0.4, s * PI / 2)
    F.bench(b, p2, 1.8)
    b.pop()
  }
  // tall planters around the lounge edges
  for (const [x, z] of [[-3.8, 6.8], [3.8, 6.8], [-12.6, 3.6], [12.6, 3.8], [-4.6, -8.6], [4.6, -8.6]]) {
    b.pushTR(x, 0.17, z, 0)
    F.plant(b, x < 0 ? 0 : 1, 1.25, 'potStone')
    b.pop()
  }
  c.pushTR(-7, 0, 3.2, 0)
  F.chandelier(c, 3.7, H - 0.3, 1.1)
  F.chandelier(c, 3.4, H - 0.3, 0.7)
  c.pop()
  c.span('ceilingLit', X_MIN + 0.2, X_MAX - 0.2, H - SLAB - 0.002, H - SLAB, Z_MIN + 0.2, Z_MAX - 0.2)
  for (let x = -12; x <= 12; x += 3) for (let z = -7; z <= 8; z += 3) c.cyl('bulb', 0.05, 0.05, 0.012, x, H - SLAB - 0.006, z, { seg: 12 })
  // lift walls at ground
  for (const lx of [-1.3, 1.3]) {
    b.span('bronze', lx - 0.55, lx + 0.55, 0.17, 2.5, CORE.z1 - 0.2, CORE.z1 - 0.15)
    b.span('stoneWarm', lx - 0.9, lx + 0.9, 0.17, H - SLAB, CORE.z1 - 0.4, CORE.z1 - 0.2)
  }
  lights.push({ x: -7, y: 3.6, z: 3.2, power: 2.2 }, { x: 6.4, y: 3.2, z: 2.6, power: 1.4 }, { x: 0, y: 3.6, z: 5, power: 1.2 }, { x: -10, y: 3.2, z: -5, power: 1.1 }, { x: 7.6, y: 3.4, z: 7, power: 1.1 })
  return { main: b.build(), fine: [], micro: [], ceiling: c.build(), lights }
}

function buildRoof(): FloorBuild {
  const b = new Builder()
  const c = new Builder()
  const lights: LightSpot[] = []
  b.span('slab', X_MIN, X_MAX, -SLAB, 0, Z_MIN, Z_MAX)
  b.span('travertine', X_MIN + 0.3, X_MAX - 0.3, 0, 0.03, Z_MIN + 0.3, Z_MAX - 0.1)
  // perimeter band + parapet + glass balustrade
  b.span('stone', X_MIN - 0.14, X_MAX + 0.14, -SLAB - 0.1, 0.55, Z_MAX - 0.05, Z_MAX + 0.56)
  b.span('stone', X_MIN - 0.14, X_MAX + 0.14, -SLAB - 0.1, 0.55, Z_MIN - 0.4, Z_MIN + 0.05)
  for (const s of [-1, 1]) b.span('stone', s < 0 ? X_MIN - 0.14 : X_MAX - 0.05, s < 0 ? X_MIN + 0.05 : X_MAX + 0.14, -SLAB - 0.1, 0.55, Z_MIN, Z_MAX)
  const rail = (x0: number, x1: number, z0: number, z1: number) => {
    b.span('railGlass', x0, x1, 0.55, 1.35, z0, z1)
    b.span('bronze', x0 - 0.01, x1 + 0.01, 1.35, 1.39, z0 - 0.02, z1 + 0.02)
  }
  rail(X_MIN, X_MAX, Z_MAX + 0.2, Z_MAX + 0.22)
  rail(X_MIN, X_MAX, Z_MIN - 0.12, Z_MIN - 0.1)
  rail(X_MIN - 0.04, X_MIN - 0.02, Z_MIN, Z_MAX)
  rail(X_MAX + 0.02, X_MAX + 0.04, Z_MIN, Z_MAX)
  // infinity pool
  const P = { x0: -12.8, x1: -1.6, z0: 1.4, z1: 8.4 }
  b.span('deck', X_MIN + 0.3, -0.8, 0.03, 0.08, -1.6, Z_MAX - 0.3)
  b.span('stoneWarm', P.x0 - 0.35, P.x1 + 0.35, 0.08, 0.5, P.z0 - 0.35, P.z0)
  b.span('stoneWarm', P.x0 - 0.35, P.x0, 0.08, 0.5, P.z0, P.z1)
  b.span('stoneWarm', P.x1, P.x1 + 0.35, 0.08, 0.5, P.z0, P.z1)
  b.span('stoneWarm', P.x0 - 0.35, P.x1 + 0.35, 0.08, 0.42, P.z1, P.z1 + 0.2)
  b.span('bronze', P.x0, P.x1, 0.42, 0.44, P.z1, P.z1 + 0.2)
  b.span('poolTile', P.x0, P.x1, 0.08, 0.1, P.z0, P.z1)
  b.span('water', P.x0, P.x1, 0.38, 0.4, P.z0, P.z1)
  for (let x = P.x0 + 1; x < P.x1; x += 2.2) b.span('sconce', x - 0.2, x + 0.2, 0.25, 0.3, P.z0 + 0.01, P.z0 + 0.04)
  for (let i = 0; i < 4; i++) {
    b.pushTR(-12 + i * 1.6, 0.08, -0.2, 0)
    F.outdoorLounger(b)
    b.pop()
  }
  b.pushTR(-4.4, 0.08, -0.6, 0)
  F.parasol(b)
  b.pop()
  // pergola lounge
  const g = { x0: 1, x1: 13.2, z0: 0.4, z1: 8.6 }
  for (const x of [g.x0, (g.x0 + g.x1) / 2, g.x1]) for (const z of [g.z0, g.z1]) b.span('bronzeDark', x - 0.09, x + 0.09, 0.03, 3.2, z - 0.09, z + 0.09)
  for (const z of [g.z0, g.z1]) b.span('bronzeDark', g.x0 - 0.2, g.x1 + 0.2, 3.0, 3.25, z - 0.08, z + 0.08)
  for (let x = g.x0; x <= g.x1; x += 0.34) b.span('bronze', x - 0.025, x + 0.025, 3.25, 3.43, g.z0 - 0.4, g.z1 + 0.4)
  b.span('deck', g.x0 - 0.4, g.x1 + 0.4, 0.03, 0.08, g.z0 - 0.4, g.z1 + 0.4)
  const pO: Palette = { ...PALETTES[2], sofa: 'linen', accent: 'fabricTaupe', accent2: 'throwRust', wood: 'deck', stone: 'stoneWarm', metal: 'bronzeDark' }
  b.pushTR(4.4, 0.08, 3.4, 0)
  F.rug(b, 'rug2', 4.6, 3.6)
  b.pushTR(0, 0, -1.3, 0)
  F.sofa(b, pO, 3.2)
  b.pop()
  for (const s of [-1, 1]) {
    b.pushTR(s * 2.0, 0, 0.1, (s * PI) / 2 * -1)
    F.armchair(b, pO, 'linen')
    b.pop()
  }
  b.box('stoneWarm', 1.6, 0.42, 0.8, 0, 0.21, 0.3)
  b.box('fire', 1.2, 0.04, 0.18, 0, 0.44, 0.3)
  b.pop()
  b.pushTR(10.2, 0.08, 4.4, PI / 2)
  F.diningSet(b, pO, 2.6, 3)
  b.pop()
  c.pushTR(10.2, 0, 4.4, PI / 2)
  F.pendant(c, pO, 2.5, 3.1, 1)
  c.pop()
  lights.push({ x: 4.4, y: 1.4, z: 3.7, power: 1.2 }, { x: 10.2, y: 2.2, z: 4.4, power: 0.9 }, { x: -7, y: 1.2, z: 5, power: 0.8 })
  // festoon string lights across the pool deck
  for (let k = 0; k < 4; k++) {
    const z = -1 + k * 3.2
    const n = 36
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const x = X_MIN + 0.6 + t * 14.0
      const y = 3.4 - Math.sin(t * PI) * 0.7
      b.sphere('bulb', 0.045, 0.045, 0.045, x, y, z, { seg: 8 })
    }
    b.add('blackMetal', G.tube('fest' + k, Array.from({ length: 12 }, (_, i) => new THREE.Vector3(X_MIN + 0.6 + (i / 11) * 14, 3.44 - Math.sin((i / 11) * PI) * 0.7, z)), 0.006), new THREE.Matrix4())
  }
  for (const x of [X_MIN + 0.6, X_MIN + 14.6]) for (let k = 0; k < 4; k++) b.cyl('bronzeDark', 0.04, 0.05, 3.5, x, 1.75, -1 + k * 3.2, { seg: 8 })
  // sky lounge pavilion around the core
  const L = { x0: -6.5, x1: 6.5, z0: -9.0, z1: -2.4 }
  b.span('marbleW', L.x0, L.x1, 0.03, 0.06, L.z0, L.z1)
  for (let x = L.x0; x <= L.x1 + 0.01; x += 1.625) b.span('bronze', x - 0.03, x + 0.03, 0.06, 3.3, L.z1 - 0.03, L.z1 + 0.03)
  b.span('glass', L.x0, L.x1, 0.06, 3.3, L.z1 - 0.015, L.z1 + 0.015)
  for (const x of [L.x0, L.x1]) b.span('glass', x - 0.015, x + 0.015, 0.06, 3.3, L.z0, L.z1)
  b.span('stone', L.x0, L.x1, 0.06, 3.3, L.z0 - 0.2, L.z0)
  b.span('stone', L.x0 - 0.7, L.x1 + 0.7, 3.3, 3.62, L.z0 - 0.3, L.z1 + 0.9)
  b.span('bronze', L.x0 - 0.7, L.x1 + 0.7, 3.3, 3.36, L.z1 + 0.88, L.z1 + 0.92)
  for (let x = L.x0 + 0.3; x < L.x1; x += 1.3) b.cyl('bulb', 0.05, 0.05, 0.012, x, 3.293, L.z1 + 0.45, { seg: 10 })
  const pL = PALETTES[1]
  b.pushTR(0, 0.06, L.z0 + 0.7, 0)
  b.rbox('marbleB', 5.2, 1.05, 0.7, 0.02, 0, 0.525, 0)
  b.box('bronze', 5.25, 0.05, 0.75, 0, 1.08, 0)
  for (let i = 0; i < 6; i++) b.cyl(i % 2 ? 'book3' : 'bronze', 0.04, 0.04, 0.3, -2 + i * 0.8, 1.25, -0.1, { seg: 10 })
  b.pop()
  for (const x of [-4.2, 4.2]) {
    b.pushTR(x, 0.06, -4.8, x < 0 ? 0.4 : -0.4)
    F.loungeChair(b, pL)
    b.pop()
  }
  b.pushTR(0, 0.06, -4.3, 0)
  F.rug(b, 'rug1', 3.4, 2.2)
  F.coffeeTable(b, pL, 0.45)
  b.pop()
  c.pushTR(0, 0, -6.0, 0)
  for (const x of [-2, 0, 2]) {
    c.pushTR(x, 0, 0, 0)
    F.pendant(c, pL, 2.3, 3.3, 1)
    c.pop()
  }
  c.pop()
  // core overrun / plant screen on pavilion roof
  b.span('bronzeDark', -2.4, 2.4, 3.62, 4.6, -8.6, -5.2)
  for (let x = -2.4; x <= 2.4; x += 0.2) b.span('bronze', x - 0.02, x + 0.02, 3.62, 4.6, -5.22, -5.12)
  // perimeter planters with grasses & olive trees
  const planter = (x0: number, x1: number, z0: number, z1: number) => {
    b.span('stoneWarm', x0, x1, 0.03, 0.62, z0, z1)
    b.span('soil', x0 + 0.06, x1 - 0.06, 0.62, 0.64, z0 + 0.06, z1 - 0.06)
    const along = x1 - x0 > z1 - z0
    const len = along ? x1 - x0 : z1 - z0
    const n = Math.floor(len / 0.36)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const x = along ? x0 + t * (x1 - x0) : (x0 + x1) / 2
      const z = along ? (z0 + z1) / 2 : z0 + t * (z1 - z0)
      b.geo(i % 3 === 0 ? 'leafOlive' : i % 3 === 1 ? 'leaf' : 'leafDark', G.blob(30 + (i % 6)), x, 0.82, z, 0.28, 0.3 + (i % 4) * 0.05, 0.26)
    }
  }
  planter(X_MIN + 0.3, X_MIN + 1.2, -8.6, -2.0)
  planter(X_MAX - 1.2, X_MAX - 0.3, -8.6, -1.0)
  planter(L.x1 + 1.2, X_MAX - 1.6, -9.0, -8.1)
  planter(X_MIN + 1.6, L.x0 - 1.2, -9.0, -8.1)
  for (const [x, z] of [[-9.5, -5.5], [9.5, -5.5], [-0.3, 8.6], [-0.3, 1.0]]) {
    b.pushTR(x, 0.03, z, 0)
    F.plant(b, 2, 1.7, 'stoneWarm')
    b.pop()
  }
  lights.push({ x: 0, y: 2.6, z: -5.2, power: 1.4 })
  return { main: b.build(), fine: [], micro: [], ceiling: c.build(), lights }
}

export function buildFloor(i: number): FloorBuild {
  if (i === 0) return buildLobby()
  if (i === 9) return buildRoof()
  return buildResidential(i)
}

export const ALL_UNITS = UNITS
