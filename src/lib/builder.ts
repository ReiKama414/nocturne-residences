import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { glowsAt, tileOf } from './materials'

// Geometry builder: collects transformed primitives per material key, then merges them into a
// single geometry per material. Keeps a whole floor (furniture included) at a few dozen draw calls.

const geoCache = new Map<string, THREE.BufferGeometry>()
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key)
  if (!g) {
    g = make()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.index) {
      const n = g.attributes.position.count
      const idx = new Uint32Array(n)
      for (let i = 0; i < n; i++) idx[i] = i
      g.setIndex(new THREE.BufferAttribute(idx, 1))
    }
    geoCache.set(key, g)
  }
  return g
}

const f3 = (n: number) => n.toFixed(3)

export const G = {
  box: () => cached('box', () => new THREE.BoxGeometry(1, 1, 1)),
  rbox: (w: number, h: number, d: number, r: number, seg = 2) => {
    const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)
    return cached(`rb${f3(w)}_${f3(h)}_${f3(d)}_${f3(rr)}_${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, rr)))
  },
  cyl: (rt: number, rb: number, h: number, seg = 20, open = false) =>
    cached(`cy${f3(rt)}_${f3(rb)}_${f3(h)}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
  sphere: (seg = 16) => cached('sp' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(8, seg * 0.75))),
  hemi: (seg = 20) => cached('hemi' + seg, () => new THREE.SphereGeometry(1, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI / 2)),
  plane: () => cached('plane', () => new THREE.PlaneGeometry(1, 1)),
  torus: (r: number, t: number, seg = 32) => cached(`to${f3(r)}_${f3(t)}_${seg}`, () => new THREE.TorusGeometry(r, t, 8, seg)),
  lathe: (key: string, pts: [number, number][], seg = 24) =>
    cached('la' + key, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)),
  // single cupped leaf, stem at origin, blade along +y, facing +z (length 1, width ~0.5)
  leaf: (w = 0.5, cup = 0.18) =>
    cached(`leaf${f3(w)}_${f3(cup)}`, () => {
      const sh = new THREE.Shape()
      sh.moveTo(0, 0)
      sh.bezierCurveTo(w * 0.9, 0.15, w * 0.7, 0.75, 0, 1)
      sh.bezierCurveTo(-w * 0.7, 0.75, -w * 0.9, 0.15, 0, 0)
      const g = new THREE.ShapeGeometry(sh, 6)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i)
        const y = p.getY(i)
        // cup across the blade + gentle droop toward the tip
        p.setZ(i, (x * x) / (w * w) * cup * 0.5 - y * y * 0.22)
      }
      g.computeVertexNormals()
      return g
    }),
  blob: (seed: number, detail = 3) =>
    cached('blob' + seed + '_' + detail, () => {
      let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail)
      g.deleteAttribute('uv')
      g.deleteAttribute('normal')
      g = mergeVertices(g)
      const p = g.attributes.position
      const v = new THREE.Vector3()
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i)
        const n =
          Math.sin(v.x * 3.1 + seed) * 0.08 + Math.sin(v.y * 4.3 + seed * 2.1) * 0.07 + Math.sin(v.z * 5.7 + seed * 0.7) * 0.06 +
          Math.sin((v.x + v.y) * 9 + seed) * 0.035 + Math.sin((v.y - v.z) * 13 + seed * 3) * 0.025 + Math.sin((v.x * 17 + v.z * 11) + seed) * 0.015
        v.multiplyScalar(1 + n)
        p.setXYZ(i, v.x, v.y, v.z)
      }
      g.computeVertexNormals()
      return g
    }),
  curtain: (w: number, h: number) =>
    cached(`cu${f3(w)}_${f3(h)}`, () => {
      const folds = Math.max(4, Math.round(w / 0.16))
      const g = new THREE.PlaneGeometry(w, h, folds * 4, 1)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i)
        p.setZ(i, Math.sin((x / w) * folds * Math.PI * 2) * 0.045)
      }
      g.computeVertexNormals()
      return g
    }),
  tube: (key: string, pts: THREE.Vector3[], r: number) =>
    cached('tu' + key, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 8, false)),
}

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _s = new THREE.Vector3()
const _p = new THREE.Vector3()
const _n = new THREE.Vector3()
const _nm = new THREE.Matrix3()

export interface AddOpts {
  rx?: number
  ry?: number
  rz?: number
  uv?: 'keep' | 'world'
}

export class Builder {
  private parts = new Map<string, THREE.BufferGeometry[]>()
  private fine = new Map<string, THREE.BufferGeometry[]>()
  private micro = new Map<string, THREE.BufferGeometry[]>()
  /**
   * LOD split: while > 0, non-emissive parts whose bounding radius (metres) is below fineBelow go to a
   * "fine" batch (chairs, cushions, vases…) and those below microBelow to a "micro" batch (leaves, books,
   * cups…). Each batch is hidden beyond its own camera distance.
   */
  fineBelow = 0
  microBelow = 0
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()]
  /** current world-from-local transform */
  get top() {
    return this.stack[this.stack.length - 1]
  }
  push(m: THREE.Matrix4) {
    this.stack.push(this.top.clone().multiply(m))
    return this
  }
  pushTR(x: number, y: number, z: number, ry = 0) {
    _q.setFromEuler(_e.set(0, ry, 0))
    return this.push(new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(1, 1, 1)))
  }
  pop() {
    this.stack.pop()
    return this
  }

  add(key: string, geo: THREE.BufferGeometry, local: THREE.Matrix4, uvMode: 'keep' | 'world' = 'world') {
    const g = geo.clone()
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.index) {
      const n = g.attributes.position.count
      const idx = new Uint32Array(n)
      for (let i = 0; i < n; i++) idx[i] = i
      g.setIndex(new THREE.BufferAttribute(idx, 1))
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    const m = this.top.clone().multiply(local)
    g.applyMatrix4(m)
    const tile = tileOf(key)
    if (uvMode === 'world' && tile) {
      const pos = g.attributes.position
      const nor = g.attributes.normal
      const uv = g.attributes.uv
      for (let i = 0; i < pos.count; i++) {
        _p.fromBufferAttribute(pos, i)
        _n.fromBufferAttribute(nor, i)
        const ax = Math.abs(_n.x)
        const ay = Math.abs(_n.y)
        const az = Math.abs(_n.z)
        let u: number
        let v: number
        if (ay >= ax && ay >= az) {
          u = _p.x
          v = _p.z
        } else if (ax >= az) {
          u = _p.z
          v = _p.y
        } else {
          u = _p.x
          v = _p.y
        }
        uv.setXY(i, u / tile, v / tile)
      }
    }
    let into = this.parts
    if (this.fineBelow > 0 && !glowsAt(key)) {
      g.computeBoundingSphere()
      const r = g.boundingSphere!.radius
      if (r < this.microBelow) into = this.micro
      else if (r < this.fineBelow) into = this.fine
    }
    let list = into.get(key)
    if (!list) into.set(key, (list = []))
    list.push(g)
  }

  private mat(x: number, y: number, z: number, sx: number, sy: number, sz: number, o?: AddOpts) {
    _q.setFromEuler(_e.set(o?.rx ?? 0, o?.ry ?? 0, o?.rz ?? 0, 'YXZ'))
    return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone()
  }

  /** axis-aligned (local) box by size, centred at x,y,z */
  box(key: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, o?: AddOpts) {
    this.add(key, G.box(), this.mat(x, y, z, sx, sy, sz, o), o?.uv)
  }
  /** box spanning explicit min/max extents */
  span(key: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o?: AddOpts) {
    this.box(key, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o)
  }
  rbox(key: string, sx: number, sy: number, sz: number, r: number, x: number, y: number, z: number, o?: AddOpts) {
    this.add(key, G.rbox(sx, sy, sz, r), this.mat(x, y, z, 1, 1, 1, o), o?.uv ?? 'world')
  }
  cyl(key: string, rt: number, rb: number, h: number, x: number, y: number, z: number, o?: AddOpts & { seg?: number }) {
    this.add(key, G.cyl(rt, rb, h, o?.seg ?? 20), this.mat(x, y, z, 1, 1, 1, o), o?.uv)
  }
  sphere(key: string, rx: number, ry: number, rz: number, x: number, y: number, z: number, o?: AddOpts & { seg?: number }) {
    this.add(key, G.sphere(o?.seg ?? 16), this.mat(x, y, z, rx, ry, rz, o), o?.uv)
  }
  geo(key: string, g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, o?: AddOpts) {
    this.add(key, g, this.mat(x, y, z, sx, sy, sz, o), o?.uv)
  }

  build(): { key: string; geometry: THREE.BufferGeometry }[] {
    return Builder.merge(this.parts)
  }
  buildFine(): { key: string; geometry: THREE.BufferGeometry }[] {
    return Builder.merge(this.fine)
  }
  buildMicro(): { key: string; geometry: THREE.BufferGeometry }[] {
    return Builder.merge(this.micro)
  }
  private static merge(parts: Map<string, THREE.BufferGeometry[]>) {
    const out: { key: string; geometry: THREE.BufferGeometry }[] = []
    for (const [key, list] of parts) {
      const merged = mergeGeometries(list, false)
      if (!merged) continue
      merged.computeBoundingSphere()
      merged.computeBoundingBox()
      out.push({ key, geometry: merged })
      list.forEach((g) => g.dispose())
    }
    parts.clear()
    return out
  }
}

export const normalMatrixOf = (m: THREE.Matrix4) => _nm.getNormalMatrix(m)
