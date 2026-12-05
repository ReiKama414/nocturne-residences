import * as THREE from 'three'
import type { FloorBuild, LightSpot } from '../scene/buildFloor'

// Transferable form of a FloorBuild: raw typed arrays per merged material batch.

interface WireGeo {
  key: string
  position: Float32Array
  normal: Float32Array
  uv: Float32Array
  index: Uint32Array | Uint16Array | null
  sphere: [number, number, number, number]
  box: [number, number, number, number, number, number]
}
export interface WireFloor {
  main: WireGeo[]
  fine: WireGeo[]
  micro: WireGeo[]
  ceiling: WireGeo[]
  lights: LightSpot[]
}

function toWire({ key, geometry: g }: { key: string; geometry: THREE.BufferGeometry }, transfer: ArrayBuffer[]): WireGeo {
  const arr = (name: string) => (g.getAttribute(name) as THREE.BufferAttribute).array as Float32Array
  const w: WireGeo = {
    key,
    position: arr('position'),
    normal: arr('normal'),
    uv: arr('uv'),
    index: g.index ? (g.index.array as Uint32Array | Uint16Array) : null,
    sphere: [g.boundingSphere!.center.x, g.boundingSphere!.center.y, g.boundingSphere!.center.z, g.boundingSphere!.radius],
    box: [...g.boundingBox!.min.toArray(), ...g.boundingBox!.max.toArray()] as WireGeo['box'],
  }
  for (const a of [w.position, w.normal, w.uv, w.index]) if (a && !transfer.includes(a.buffer as ArrayBuffer)) transfer.push(a.buffer as ArrayBuffer)
  return w
}

export function floorToWire(b: FloorBuild): { wire: WireFloor; transfer: ArrayBuffer[] } {
  const transfer: ArrayBuffer[] = []
  return { wire: { main: b.main.map((m) => toWire(m, transfer)), fine: b.fine.map((m) => toWire(m, transfer)), micro: b.micro.map((m) => toWire(m, transfer)), ceiling: b.ceiling.map((m) => toWire(m, transfer)), lights: b.lights }, transfer }
}

function fromWire(w: WireGeo) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(w.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(w.normal, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(w.uv, 2))
  if (w.index) g.setIndex(new THREE.BufferAttribute(w.index, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(w.sphere[0], w.sphere[1], w.sphere[2]), w.sphere[3])
  g.boundingBox = new THREE.Box3(new THREE.Vector3(w.box[0], w.box[1], w.box[2]), new THREE.Vector3(w.box[3], w.box[4], w.box[5]))
  return { key: w.key, geometry: g }
}

export function floorFromWire(w: WireFloor): FloorBuild {
  return { main: w.main.map(fromWire), fine: w.fine.map(fromWire), micro: w.micro.map(fromWire), ceiling: w.ceiling.map(fromWire), lights: w.lights }
}
