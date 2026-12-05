import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { T, mulberry } from '../lib/textures'
import { Builder, G } from '../lib/builder'
import { FloorMaterials } from '../lib/materials'
import * as F from './furniture'
import { PALETTES } from './furniture'
import { registry } from './registry'

export const cityUniforms = {
  uWin: { value: 1 },
  uNight: { value: 1 },
  uStreet: { value: 1 },
}

// ----------------------------------------------------------------------------------------------------
// Street grid
const AVENUE_Z = 33
const AVENUE_W = 18
const STREET_W = 14
const PITCH_X = 86
const PITCH_Z = 70
const NX = 6
const NZ = 7
const xStreets = Array.from({ length: NX * 2 + 2 }, (_, i) => -43 - PITCH_X * NX + PITCH_X * i) // constant-x streets
const zStreets = Array.from({ length: NZ * 2 + 2 }, (_, i) => AVENUE_Z - PITCH_Z * NZ + PITCH_Z * i) // constant-z streets
const zWidth = (z: number) => (z === AVENUE_Z ? AVENUE_W : STREET_W)

interface Block {
  x0: number
  x1: number
  z0: number
  z1: number
  ours: boolean
  park: boolean
}
const BLOCKS: Block[] = []
for (let i = 0; i < xStreets.length - 1; i++)
  for (let j = 0; j < zStreets.length - 1; j++) {
    const x0 = xStreets[i] + STREET_W / 2
    const x1 = xStreets[i + 1] - STREET_W / 2
    const z0 = zStreets[j] + zWidth(zStreets[j]) / 2
    const z1 = zStreets[j + 1] - zWidth(zStreets[j + 1]) / 2
    const cx = (x0 + x1) / 2
    BLOCKS.push({ x0, x1, z0, z1, ours: x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0, park: Math.abs(z0 - (AVENUE_Z + AVENUE_W / 2)) < 0.1 && Math.abs(cx) < 130 })
  }

// ----------------------------------------------------------------------------------------------------
function worldUV(mat: THREE.MeshStandardMaterial, scale: number) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_MAP
        vec4 wuvP = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wuvP = instanceMatrix * wuvP;
        #endif
        wuvP = modelMatrix * wuvP;
        vMapUv = wuvP.xz * ${scale.toFixed(4)};
      #endif`,
    )
  }
  mat.customProgramCacheKey = () => 'wuv' + scale
  return mat
}

const WINDOW_SHADER = {
  vertexHead: /* glsl */ `
    attribute vec3 aSize; attribute float aSeed; attribute float aStyle;
    varying vec3 vLP; varying vec3 vLN; flat varying vec3 vSize; flat varying float vSeed; flat varying float vStyle;`,
  vertexBody: /* glsl */ `
    vLP = position; vLN = normal; vSize = aSize; vSeed = aSeed; vStyle = aStyle;`,
  fragHead: /* glsl */ `
    uniform float uWin; uniform float uNight;
    varying vec3 vLP; varying vec3 vLN; flat varying vec3 vSize; flat varying float vSeed; flat varying float vStyle;
    float wh(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`,
  fragMask: /* glsl */ `
    float wMask = 0.0; float wLit = 0.0; vec3 wCol = vec3(0.0); float wRetail = 0.0; float wGlass = 0.0;
    float office = step(1.5, vStyle);
    if (abs(vLN.y) < 0.5) {
      bool sideX = abs(vLN.x) > 0.5;
      float a = sideX ? (vLP.z + 0.5) * vSize.z : (vLP.x + 0.5) * vSize.x;
      float faceLen = sideX ? vSize.z : vSize.x;
      float h = (vLP.y + 0.5) * vSize.y;
      float faceId = sideX ? (vLN.x > 0.0 ? 1.0 : 2.0) : (vLN.z > 0.0 ? 3.0 : 4.0);
      float fh = mix(3.2, 3.9, office);
      float cw = mix(2.7, 1.6, office);
      float baseH = 4.8;
      float cols = max(1.0, floor((faceLen - 1.6) / cw));
      float cwFit = (faceLen - 1.6) / cols;
      vec2 cell = vec2((a - 0.8) / cwFit, (h - baseH) / fh);
      vec2 id = floor(cell);
      vec2 f = fract(cell);
      float wx = mix(0.5, 0.94, office);
      float wy = mix(0.56, 0.84, office);
      float inside = step(0.8, a) * step(a, faceLen - 0.8) * step(baseH, h) * step(h, vSize.y - 1.3);
      vec2 dw = vec2(abs(f.x - 0.5) - wx * 0.5, abs(f.y - 0.48) - wy * 0.5);
      wMask = step(dw.x, 0.0) * step(dw.y, 0.0) * inside;
      // recess shadow ring and mullions
      float ring = inside * (1.0 - wMask) * step(dw.x, 0.07) * step(dw.y, 0.07);
      float mull = wMask * (1.0 - office) * (step(abs(f.x - 0.5), 0.012) + step(abs(f.y - 0.62), 0.01));
      mull += wMask * office * step(abs(fract(f.x * 2.0) - 0.5), 0.02);
      float band = (1.0 - office) * inside * step(fract((h - baseH) / fh), 0.05);
      float floorRand = wh(vec3(id.y, vSeed, faceId));
      float prob = mix(0.05, 0.52, uNight) * (floorRand > 0.8 ? 0.15 : 1.0) * mix(1.0, 0.75, office);
      float hsh = wh(vec3(id.x * 1.37 + 0.5, id.y * 2.11 + 0.3, vSeed + faceId * 7.0));
      wLit = step(hsh, prob) * wMask * (1.0 - mull);
      float tone = wh(vec3(id.yx * 1.7 + 0.2, vSeed + 3.7));
      wCol = tone > 0.9 ? vec3(0.55, 0.68, 0.95) : mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.72, 0.45), tone / 0.9);
      wCol *= 0.35 + wh(vec3(id + 0.3, vSeed + 9.1)) * 0.85;
      // room light: brighter near the ceiling and centre; some with blinds
      float room = (0.45 + 0.55 * smoothstep(0.0, 1.0, (f.y - 0.2) / 0.6)) * (1.0 - 0.45 * pow(abs(f.x - 0.5) * 2.0 / wx, 2.0));
      float blinds = step(0.72, wh(vec3(id, vSeed + 5.3))) ;
      room *= mix(1.0, 0.55 + 0.45 * step(0.45, fract(f.y * 12.0)), blinds);
      wLit *= room;
      float rk = wh(vec3(floor(a / 5.0), vSeed, faceId + 11.0));
      wRetail = step(0.7, h) * step(h, 3.9) * step(0.6, a) * step(a, faceLen - 0.6) * step(0.4, rk) * step(abs(fract(a / 5.0) - 0.5), 0.44);
      wGlass = max(wMask, wRetail);
      diffuseColor.rgb *= 1.0 - ring * 0.45;
      diffuseColor.rgb *= 1.0 + band * 0.18;
      // cornice: darker band at the top, plinth at the base
      diffuseColor.rgb *= mix(1.0, 0.72, step(vSize.y - 0.9, h));
      diffuseColor.rgb *= mix(1.0, 0.62, step(h, 0.6));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.022, 0.028), mull);
    }
    diffuseColor.rgb *= mix(1.0, 0.62, step(0.5, vLN.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.035, 0.04, 0.05), vec3(0.09, 0.11, 0.13), office), wGlass * 0.9);`,
  fragRough: /* glsl */ `
    roughnessFactor = mix(roughnessFactor, 0.08, wGlass);
    metalnessFactor = mix(metalnessFactor, 0.6, wGlass * office);`,
  fragEmissive: /* glsl */ `
    totalEmissiveRadiance += wCol * wLit * uWin * 1.7 + wRetail * vec3(1.0, 0.66, 0.36) * uWin * 1.1;`,
}

function windowMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.0 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWin = cityUniforms.uWin
    sh.uniforms.uNight = cityUniforms.uNight
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + WINDOW_SHADER.vertexHead)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WINDOW_SHADER.vertexBody)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WINDOW_SHADER.fragHead)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + WINDOW_SHADER.fragMask)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + WINDOW_SHADER.fragRough)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + WINDOW_SHADER.fragEmissive)
  }
  m.customProgramCacheKey = () => 'cityWindows'
  return m
}

// ----------------------------------------------------------------------------------------------------
const FACADE_TINTS = ['#a39684', '#8a7a6a', '#8f8d88', '#6c6863', '#b5ab9c', '#7a5f50', '#80868c', '#56575b', '#c2b7a5', '#9b8f80']

function CityBuildings() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const data = useMemo(() => {
    const rnd = mulberry(77)
    const list: { x: number; z: number; w: number; d: number; h: number; y: number; style: number; tint: string }[] = []
    for (const b of BLOCKS) {
      const lx0 = b.x0 + 5
      const lx1 = b.x1 - 5
      const lz0 = b.z0 + 5
      const lz1 = b.z1 - 5
      if (b.park) continue
      if (b.ours) {
        list.push({ x: -25, z: -7.5, w: 12, d: 34, h: 21, y: 0, style: 0, tint: '#857766' })
        list.push({ x: 25, z: -6.5, w: 12, d: 37, h: 27, y: 0, style: 0, tint: '#6f6258' })
        continue
      }
      const cx = (b.x0 + b.x1) / 2
      const cz = (b.z0 + b.z1) / 2
      const dist = Math.hypot(cx, cz)
      const nx = rnd() < 0.5 ? 2 : 3
      const nz = rnd() < 0.5 ? 2 : 3
      const gx = (lx1 - lx0) / nx
      const gz = (lz1 - lz0) / nz
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          if (rnd() < 0.08) continue
          const inner = i > 0 && i < nx - 1 && j > 0 && j < nz - 1
          if (inner && rnd() < 0.5) continue
          const gap = 1.5 + rnd() * 3
          const w = gx - gap
          const d = gz - gap
          let h = 12 + rnd() * 26
          let style = rnd() < 0.3 ? 2 : 0
          if (dist > 160 && rnd() < 0.16) {
            h = 60 + rnd() * 90
            style = 2
          }
          if (dist < 110) h = Math.min(h, 30)
          if (Math.abs(b.z1 - (AVENUE_Z - AVENUE_W / 2)) < 0.1 && Math.abs(cx) < 220) h = Math.min(h, 22)
          const x = lx0 + gx * (i + 0.5)
          const z = lz0 + gz * (j + 0.5)
          const tint = FACADE_TINTS[Math.floor(rnd() * FACADE_TINTS.length)]
          list.push({ x, z, w, d, h, y: 0, style, tint })
          if (rnd() < 0.3 && h > 18) list.push({ x: x + (rnd() - 0.5) * 2, z: z + (rnd() - 0.5) * 2, w: w * 0.7, d: d * 0.72, h: 3.5 + rnd() * 8, y: h, style, tint })
        }
    }
    return list
  }, [])

  const { geo, mat } = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1)
    const n = data.length
    const aSize = new Float32Array(n * 3)
    const aSeed = new Float32Array(n)
    const aStyle = new Float32Array(n)
    data.forEach((b, i) => {
      aSize.set([b.w, b.h, b.d], i * 3)
      aSeed[i] = ((i * 0.61803) % 1) * 97 + 1.3
      aStyle[i] = b.style
    })
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 3))
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1))
    g.setAttribute('aStyle', new THREE.InstancedBufferAttribute(aStyle, 1))
    return { geo: g, mat: windowMaterial() }
  }, [data])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    data.forEach((b, i) => {
      m.compose(new THREE.Vector3(b.x, b.y + b.h / 2 + 0.16, b.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d))
      ref.current.setMatrixAt(i, m)
      ref.current.setColorAt(i, c.set(b.tint))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [data])

  // rooftop clutter
  const roofRef = useRef<THREE.InstancedMesh>(null!)
  const roofs = useMemo(() => {
    const rnd = mulberry(5)
    const out: THREE.Matrix4[] = []
    for (const b of data) {
      if (b.y > 0 || b.w < 8) continue
      const n = Math.floor(rnd() * 3)
      for (let k = 0; k < n; k++) {
        const s = new THREE.Vector3(1.5 + rnd() * 3, 1 + rnd() * 2.2, 1.5 + rnd() * 3)
        out.push(new THREE.Matrix4().compose(new THREE.Vector3(b.x + (rnd() - 0.5) * (b.w - 4), b.h + 0.16 + s.y / 2, b.z + (rnd() - 0.5) * (b.d - 4)), new THREE.Quaternion(), s))
      }
    }
    return out
  }, [data])
  useLayoutEffect(() => {
    roofs.forEach((m, i) => roofRef.current.setMatrixAt(i, m))
    roofRef.current.instanceMatrix.needsUpdate = true
    roofRef.current.computeBoundingSphere()
  }, [roofs])

  return (
    <>
      <instancedMesh ref={ref} args={[geo, mat, data.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={roofRef} args={[undefined, undefined, roofs.length]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4a4744" roughness={0.8} metalness={0.2} />
      </instancedMesh>
    </>
  )
}

// ----------------------------------------------------------------------------------------------------
function Ground() {
  const asphalt = useMemo(() => {
    const t = T.asphalt()
    return worldUV(new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, color: 0xffffff }), 1 / 9)
  }, [])
  const pav = useMemo(() => worldUV(new THREE.MeshStandardMaterial({ map: T.pavers(), roughness: 0.82, color: 0xdcd6cc }), 1 / 3.2), [])
  const kerb = useMemo(() => new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: 0.7 }), [])
  const ref = useRef<THREE.InstancedMesh>(null!)
  const kref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    BLOCKS.forEach((b, i) => {
      m.compose(new THREE.Vector3((b.x0 + b.x1) / 2, 0.08, (b.z0 + b.z1) / 2), new THREE.Quaternion(), new THREE.Vector3(b.x1 - b.x0, 0.16, b.z1 - b.z0))
      ref.current.setMatrixAt(i, m)
      m.compose(new THREE.Vector3((b.x0 + b.x1) / 2, 0.075, (b.z0 + b.z1) / 2), new THREE.Quaternion(), new THREE.Vector3(b.x1 - b.x0 + 0.5, 0.15, b.z1 - b.z0 + 0.5))
      kref.current.setMatrixAt(i, m)
    })
    ref.current.instanceMatrix.needsUpdate = true
    kref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
    kref.current.computeBoundingSphere()
  }, [])
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={asphalt}>
        <planeGeometry args={[4000, 4000]} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, pav, BLOCKS.length]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={kref} args={[undefined, kerb, BLOCKS.length]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </>
  )
}

function Markings() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const mats = useMemo(() => {
    const out: THREE.Matrix4[] = []
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
    const add = (x: number, z: number, sx: number, sz: number) => out.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.012, z), q, new THREE.Vector3(sx, sz, 1)))
    const R = 300
    // dashed lane lines along constant-z streets
    for (const zs of zStreets) {
      if (Math.abs(zs) > R) continue
      const lanes = zs === AVENUE_Z ? [-4.5, 4.5] : [0]
      for (const lo of lanes)
        for (let x = -R; x < R; x += 9) {
          if (xStreets.some((xs) => Math.abs(x - xs) < 10)) continue
          add(x, zs + lo, 3.2, 0.14)
        }
      if (zs === AVENUE_Z)
        for (const lo of [-0.35, 0.35]) for (let x = -R; x < R; x += 4) if (!xStreets.some((xs) => Math.abs(x - xs) < 10)) add(x, zs + lo, 4.02, 0.12)
    }
    for (const xs of xStreets) {
      if (Math.abs(xs) > R) continue
      for (let z = -R; z < R; z += 9) {
        if (zStreets.some((zz) => Math.abs(z - zz) < 10)) continue
        const qz = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2))
        out.push(new THREE.Matrix4().compose(new THREE.Vector3(xs, 0.012, z), qz, new THREE.Vector3(3.2, 0.14, 1)))
      }
    }
    // zebra crossings at intersections near the site
    for (const xs of xStreets)
      for (const zs of zStreets) {
        if (Math.hypot(xs, zs) > 260) continue
        const zw = zWidth(zs)
        for (const side of [-1, 1]) {
          // crossing the constant-z street
          for (let k = -zw / 2 + 1; k <= zw / 2 - 1; k += 1.1) add(xs + side * (STREET_W / 2 + 2.2), zs + k, 3.2, 0.55)
          // crossing the constant-x street
          for (let k = -STREET_W / 2 + 1; k <= STREET_W / 2 - 1; k += 1.1) add(xs + k, zs + side * (zw / 2 + 2.2), 0.55, 3.2)
        }
        // stop lines
      }
    return out
  }, [])
  useLayoutEffect(() => {
    mats.forEach((m, i) => ref.current.setMatrixAt(i, m))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [mats])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, mats.length]} receiveShadow>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial color="#d8d2c4" roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
    </instancedMesh>
  )
}

// ----------------------------------------------------------------------------------------------------
interface Spot {
  x: number
  z: number
  ry: number
}
function useStreetSpots() {
  return useMemo(() => {
    const lights: Spot[] = []
    const trees: { x: number; z: number; s: number }[] = []
    const R = 230
    for (const b of BLOCKS) {
      if (Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > R) continue
      // along z-edges (facing constant-z streets)
      for (const [z, dir] of [[b.z1 - 1.0, 1], [b.z0 + 1.0, -1]] as [number, number][]) {
        for (let x = b.x0 + 6; x < b.x1 - 4; x += 18) lights.push({ x, z, ry: dir > 0 ? 0 : Math.PI })
        for (let x = b.x0 + 15; x < b.x1 - 6; x += 9) if ((x - b.x0) % 18 > 4) trees.push({ x, z: z - dir * 1.6, s: 0.85 + ((x * 13.7) % 1) * 0.35 })
      }
      for (const [x, dir] of [[b.x1 - 1.0, 1], [b.x0 + 1.0, -1]] as [number, number][]) {
        for (let z = b.z0 + 10; z < b.z1 - 8; z += 20) lights.push({ x, z, ry: dir > 0 ? Math.PI / 2 : -Math.PI / 2 })
        for (let z = b.z0 + 15; z < b.z1 - 8; z += 10) trees.push({ x: x - dir * 1.6, z, s: 0.8 + ((z * 7.3) % 1) * 0.35 })
      }
    }
    // avenue median trees
    for (let x = -200; x < 200; x += 12) if (!xStreets.some((xs) => Math.abs(x - xs) < 12)) trees.push({ x, z: AVENUE_Z, s: 0.75 })
    return { lights, trees }
  }, [])
}

function StreetLights({ spots }: { spots: Spot[] }) {
  const poleRef = useRef<THREE.InstancedMesh>(null!)
  const lampRef = useRef<THREE.InstancedMesh>(null!)
  const poolRef = useRef<THREE.InstancedMesh>(null!)
  const poleGeo = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.07, 0.11, 7.6, 10)
    pole.translate(0, 3.8, 0)
    const arm = new THREE.BoxGeometry(0.08, 0.08, 1.6)
    arm.translate(0, 7.55, 0.8)
    const head = new THREE.BoxGeometry(0.34, 0.12, 0.7)
    head.translate(0, 7.5, 1.55)
    const base = new THREE.CylinderGeometry(0.18, 0.2, 0.5, 10)
    base.translate(0, 0.25, 0)
    return mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed(), head.toNonIndexed(), base.toNonIndexed()])!
  }, [])
  const lampGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(0.28, 0.03, 0.6)
    g.translate(0, 7.43, 1.55)
    return g
  }, [])
  const lampMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.1, 2.0), toneMapped: false }), [])
  const poolMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: T.glow(), color: new THREE.Color('#ffb070'), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    [],
  )
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    spots.forEach((s, i) => {
      q.setFromEuler(new THREE.Euler(0, s.ry, 0))
      m.compose(new THREE.Vector3(s.x, 0.16, s.z), q, new THREE.Vector3(1, 1, 1))
      poleRef.current.setMatrixAt(i, m)
      lampRef.current.setMatrixAt(i, m)
      const off = new THREE.Vector3(0, 0, 1.4).applyQuaternion(q)
      m.compose(new THREE.Vector3(s.x + off.x, 0.175, s.z + off.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(12, 12, 1))
      poolRef.current.setMatrixAt(i, m)
    })
    for (const r of [poleRef, lampRef, poolRef]) {
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [spots])
  useFrame(() => {
    const k = cityUniforms.uStreet.value
    lampMat.color.setRGB(0.3 + 3.7 * k, 0.28 + 2.8 * k, 0.25 + 1.75 * k)
    poolMat.opacity = 0.34 * k
    poolRef.current.visible = k > 0.02
  })
  return (
    <>
      <instancedMesh ref={poleRef} args={[poleGeo, undefined, spots.length]} castShadow>
        <meshStandardMaterial color="#2a2623" metalness={0.7} roughness={0.45} />
      </instancedMesh>
      <instancedMesh ref={lampRef} args={[lampGeo, lampMat, spots.length]} />
      <instancedMesh ref={poolRef} args={[undefined, poolMat, spots.length]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
    </>
  )
}

// Street-tree crown LOD. Crowns were ~44% of all triangles in the hero view (685 trees × ~2k tris).
// Trees near the camera use the full crown; farther ones use the same 11 clumps at a coarser subdivision
// (the ragged silhouette comes from the foliage shader, not from the mesh). Shadows are cast by a
// separate full-detail proxy that only the sun's shadow camera sees (layer 1), so re-bucketing as the
// camera moves never forces a shadow-map re-render and self-shadowing between clumps is unchanged.
const TREE_NEAR = 130
const TREE_LAYER = 1
const CROWN_BLOBS = [
  [0, 5.3, 0, 1.9], [1.4, 4.7, 0.4, 1.35], [-1.3, 4.9, -0.3, 1.45], [0.2, 6.5, -0.4, 1.3], [-0.4, 4.4, 1.3, 1.25], [0.6, 5.1, -1.4, 1.3],
  [1.1, 6.0, 0.9, 1.0], [-1.0, 6.1, 0.7, 1.0], [-0.9, 5.8, -1.2, 0.95], [1.6, 5.6, -0.8, 0.9], [0, 7.2, 0.2, 0.85],
]
function crownGeometry(blobs: number[][], detail: number, grow = 1) {
  const parts = blobs.map(([x, y, z, r], i) => {
    const g = G.blob(40 + i, detail).clone()
    g.scale(r * grow, r * 0.82 * grow, r * grow)
    g.translate(x, y, z)
    return g
  })
  return mergeGeometries(parts)!
}

function Trees({ spots }: { spots: { x: number; z: number; s: number }[] }) {
  const crownRef = useRef<THREE.InstancedMesh>(null!)
  const farRef = useRef<THREE.InstancedMesh>(null!)
  const shadowRef = useRef<THREE.InstancedMesh>(null!)
  const trunkRef = useRef<THREE.InstancedMesh>(null!)
  const crownGeo = useMemo(() => crownGeometry(CROWN_BLOBS, 2), [])
  const farGeo = useMemo(() => crownGeometry(CROWN_BLOBS, 1, 1.03), [])
  const bake = useMemo(() => ({ m: new Float32Array(spots.length * 16), c: new Float32Array(spots.length * 3), at: new THREE.Vector3(1e9, 0, 0), k: 1 }), [spots])
  const foliage = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 })
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFol;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFol = position;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vFol;
          float fh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float fn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float clump = fn(vFol * 2.6) * 0.6 + fn(vFol * 7.0) * 0.4;
          diffuseColor.rgb *= 0.55 + clump * 0.75;
          diffuseColor.rgb *= 0.75 + 0.35 * smoothstep(3.5, 7.0, vFol.y);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          // leafy breakup: ragged silhouette + clumped normals
          vec3 lp = vFol * 5.2;
          float leaf = fn(lp) * 0.62 + fn(lp * 2.3 + 4.1) * 0.38;
          float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          if (leaf < edge * edge * 1.15 - 0.32) discard;
          vec3 jit = vec3(fn(vFol * 3.1), fn(vFol * 3.1 + 11.7), fn(vFol * 3.1 + 23.3)) - 0.5;
          normal = normalize(normal + jit * 1.1);
          diffuseColor.rgb *= 0.78 + leaf * 0.42;`)
    }
    m.customProgramCacheKey = () => 'foliage'
    return m
  }, [])
  const trunkGeo = useMemo(() => {
    const t = new THREE.CylinderGeometry(0.13, 0.22, 4.6, 8)
    t.translate(0, 2.3, 0)
    const b1 = new THREE.CylinderGeometry(0.05, 0.1, 2.2, 6)
    b1.rotateZ(0.6)
    b1.translate(0.6, 4.2, 0)
    const b2 = new THREE.CylinderGeometry(0.05, 0.1, 2.0, 6)
    b2.rotateZ(-0.55)
    b2.translate(-0.55, 4.3, 0.1)
    const grate = new THREE.BoxGeometry(1.6, 0.04, 1.6)
    grate.translate(0, 0.0, 0)
    return mergeGeometries([t.toNonIndexed(), b1.toNonIndexed(), b2.toNonIndexed(), grate.toNonIndexed()])!
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const c = new THREE.Color()
    const rnd = mulberry(11)
    spots.forEach((s, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * Math.PI * 2, 0))
      m.compose(new THREE.Vector3(s.x, 0.16, s.z), q, new THREE.Vector3(s.s, s.s * (0.9 + rnd() * 0.25), s.s))
      m.toArray(bake.m, i * 16)
      trunkRef.current.setMatrixAt(i, m)
      shadowRef.current.setMatrixAt(i, m)
      c.setHSL(0.22 + rnd() * 0.06, 0.28 + rnd() * 0.15, 0.24 + rnd() * 0.08).toArray(bake.c, i * 3)
    })
    for (const r of [crownRef, farRef]) {
      r.current.setColorAt(0, c) // allocates instanceColor
      r.current.frustumCulled = false
    }
    shadowRef.current.layers.set(TREE_LAYER)
    trunkRef.current.instanceMatrix.needsUpdate = true
    shadowRef.current.instanceMatrix.needsUpdate = true
    trunkRef.current.computeBoundingSphere()
    shadowRef.current.computeBoundingSphere()
    bake.at.set(1e9, 0, 0)
  }, [spots, bake])
  // re-bucket near / far crowns whenever the camera has moved a few metres
  useFrame(({ camera }) => {
    if (camera.position.distanceToSquared(bake.at) < 16 && bake.k === registry.lodScale) return
    bake.k = registry.lodScale
    const nearD = TREE_NEAR * bake.k
    bake.at.copy(camera.position)
    const near = crownRef.current
    const far = farRef.current
    let n = 0
    let f = 0
    const cx = camera.position.x
    const cy = camera.position.y
    const cz = camera.position.z
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]
      const d2 = (s.x - cx) ** 2 + (5 - cy) ** 2 + (s.z - cz) ** 2
      const into = d2 < nearD * nearD ? near : far
      const k = into === near ? n++ : f++
      ;(into.instanceMatrix.array as Float32Array).set(bake.m.subarray(i * 16, i * 16 + 16), k * 16)
      ;(into.instanceColor!.array as Float32Array).set(bake.c.subarray(i * 3, i * 3 + 3), k * 3)
    }
    near.count = n
    far.count = f
    for (const mesh of [near, far]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  })
  return (
    <>
      <instancedMesh ref={crownRef} args={[crownGeo, foliage, spots.length]} receiveShadow />
      <instancedMesh ref={farRef} args={[farGeo, foliage, spots.length]} receiveShadow />
      <instancedMesh ref={shadowRef} args={[crownGeo, undefined, spots.length]} castShadow>
        <meshBasicMaterial colorWrite={false} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[trunkGeo, undefined, spots.length]} castShadow>
        <meshStandardMaterial color="#3c3027" roughness={0.95} />
      </instancedMesh>
    </>
  )
}

// ----------------------------------------------------------------------------------------------------
function carGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const color = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => {
    const n = g.attributes.position.count
    const c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k)
    return g.index ? g.toNonIndexed() : g
  }
  const body = new RoundedBoxGeometry(4.5, 0.72, 1.84, 3, 0.22)
  body.translate(0, 0.62, 0)
  parts.push(color(body, 1, 1, 1))
  const cabin = new RoundedBoxGeometry(2.5, 0.6, 1.66, 3, 0.24)
  cabin.translate(-0.25, 1.18, 0)
  parts.push(color(cabin, 0.05, 0.055, 0.06))
  for (const x of [-1.45, 1.4])
    for (const z of [-0.84, 0.84]) {
      const w = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14)
      w.rotateX(Math.PI / 2)
      w.translate(x, 0.34, z)
      parts.push(color(w, 0.03, 0.03, 0.03))
    }
  return mergeGeometries(parts)!
}

interface Car {
  lane: number
  x: number
  speed: number
}
const LANES = [
  { z: AVENUE_Z - 6.8, dir: -1 },
  { z: AVENUE_Z - 2.4, dir: -1 },
  { z: AVENUE_Z + 2.4, dir: 1 },
  { z: AVENUE_Z + 6.8, dir: 1 },
  { z: -37 - 3.2, dir: -1 },
  { z: -37 + 3.2, dir: 1 },
  { z: 103 - 3.2, dir: -1 },
  { z: 103 + 3.2, dir: 1 },
]
const CAR_COLORS = ['#1b1c1f', '#e8e6e1', '#6b6f75', '#2c3440', '#5b1f1f', '#c9c3b6', '#111111', '#3e4a3c', '#8c8f93']

function Traffic() {
  const bodyRef = useRef<THREE.InstancedMesh>(null!)
  const headRef = useRef<THREE.InstancedMesh>(null!)
  const tailRef = useRef<THREE.InstancedMesh>(null!)
  const beamRef = useRef<THREE.InstancedMesh>(null!)
  const geo = useMemo(carGeometry, [])
  const headGeo = useMemo(() => {
    const a = new THREE.BoxGeometry(0.06, 0.12, 0.32)
    a.translate(2.25, 0.72, -0.62)
    const b = a.clone()
    b.translate(0, 0, 1.24)
    return mergeGeometries([a, b])!
  }, [])
  const tailGeo = useMemo(() => {
    const a = new THREE.BoxGeometry(0.06, 0.1, 0.5)
    a.translate(-2.25, 0.8, -0.6)
    const b = a.clone()
    b.translate(0, 0, 1.2)
    return mergeGeometries([a, b])!
  }, [])
  const beamGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(14, 4.2)
    g.rotateX(-Math.PI / 2)
    g.translate(9.2, 0.03, 0)
    return g
  }, [])
  const headMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 4), toneMapped: false }), [])
  const tailMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.25, 0.15), toneMapped: false }), [])
  const beamMat = useMemo(() => new THREE.MeshBasicMaterial({ map: T.glow(), color: new THREE.Color('#fff0d8'), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }), [])

  const cars = useMemo(() => {
    const rnd = mulberry(3)
    const list: (Car & { parked?: boolean; pz?: number; ry?: number })[] = []
    LANES.forEach((_, li) => {
      const n = li < 4 ? 9 : 5
      for (let k = 0; k < n; k++) list.push({ lane: li, x: -300 + (600 / n) * k + rnd() * 20, speed: 9 + rnd() * 6 })
    })
    // parked cars along side streets & avenue kerb
    for (const xs of [-43, 43, -129, 129])
      for (let z = -150; z < 150; z += 7.5) {
        if (zStreets.some((zz) => Math.abs(z - zz) < 16)) continue
        if (rnd() < 0.4) continue
        list.push({ lane: -1, x: xs + (rnd() < 0.5 ? -5.6 : 5.6), pz: z, ry: Math.PI / 2 + (rnd() < 0.5 ? 0 : Math.PI), speed: 0, parked: true })
      }
    return list
  }, [])
  const colors = useMemo(() => {
    const rnd = mulberry(8)
    return cars.map(() => new THREE.Color(CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)]))
  }, [cars])

  useLayoutEffect(() => {
    colors.forEach((c, i) => bodyRef.current.setColorAt(i, c))
    if (bodyRef.current.instanceColor) bodyRef.current.instanceColor.needsUpdate = true
  }, [colors])

  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), [])
  const e = useMemo(() => new THREE.Euler(), [])
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05)
    const night = registry.night
    let beams = 0
    cars.forEach((c, i) => {
      if (c.parked) {
        p.set(c.x, 0, c.pz!)
        q.setFromEuler(e.set(0, c.ry!, 0))
      } else {
        const lane = LANES[c.lane]
        c.x += c.speed * d * lane.dir
        if (c.x > 320) c.x -= 640
        if (c.x < -320) c.x += 640
        p.set(c.x, 0, lane.z)
        q.setFromEuler(e.set(0, lane.dir > 0 ? 0 : Math.PI, 0))
      }
      m.compose(p, q, one)
      bodyRef.current.setMatrixAt(i, m)
      headRef.current.setMatrixAt(i, m)
      tailRef.current.setMatrixAt(i, m)
      if (!c.parked && night > 0.3) beamRef.current.setMatrixAt(beams++, m)
    })
    beamRef.current.count = beams
    bodyRef.current.instanceMatrix.needsUpdate = true
    headRef.current.instanceMatrix.needsUpdate = true
    tailRef.current.instanceMatrix.needsUpdate = true
    beamRef.current.instanceMatrix.needsUpdate = true
    const k = 0.15 + night * 0.85
    headMat.color.setRGB(5 * k, 4.6 * k, 4 * k)
    tailMat.color.setRGB(4 * k, 0.25 * k, 0.15 * k)
    beamMat.opacity = 0.2 * night
  })
  return (
    <>
      {/* no shadow casting: moving casters would force a shadow-map render every frame; N8AO grounds them */}
      <instancedMesh ref={bodyRef} args={[geo, undefined, cars.length]} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.3} metalness={0.55} envMapIntensity={1.2} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[headGeo, headMat, cars.length]} frustumCulled={false} />
      <instancedMesh ref={tailRef} args={[tailGeo, tailMat, cars.length]} frustumCulled={false} />
      <instancedMesh ref={beamRef} args={[beamGeo, beamMat, cars.length]} frustumCulled={false} renderOrder={1} />
    </>
  )
}


// ----------------------------------------------------------------------------------------------------
// Linear park across the avenue: keeps the view corridor to the building open, adds depth and greenery.
const PARKS = BLOCKS.filter((b) => b.park)
function parkTrees() {
  const rnd = mulberry(21)
  const out: { x: number; z: number; s: number }[] = []
  for (const b of PARKS) {
    for (let x = b.x0 + 9; x < b.x1 - 7; x += 9 + rnd() * 4)
      for (let z = b.z0 + 9; z < b.z1 - 7; z += 9 + rnd() * 4) {
        const cx = (b.x0 + b.x1) / 2
        const cz = (b.z0 + b.z1) / 2
        if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4) continue // paths
        if (Math.hypot(x - cx, z - cz) < 13) continue // fountain plaza
        if (rnd() < 0.28) continue
        out.push({ x: x + (rnd() - 0.5) * 3, z: z + (rnd() - 0.5) * 3, s: 0.8 + rnd() * 0.6 })
      }
  }
  return out
}

function Park() {
  const parts = useMemo(() => {
    const mats = new FloorMaterials()
    const b = new Builder()
    for (const p of PARKS) {
      const cx = (p.x0 + p.x1) / 2
      const cz = (p.z0 + p.z1) / 2
      const x0 = p.x0 + 5
      const x1 = p.x1 - 5
      const z0 = p.z0 + 5
      const z1 = p.z1 - 5
      // four lawns separated by cross paths
      for (const [a0, a1] of [[x0, cx - 3], [cx + 3, x1]])
        for (const [c0, c1] of [[z0, cz - 3], [cz + 3, z1]]) {
          b.span('grass', a0, a1, 0.16, 0.24, c0, c1)
          b.span('stoneWarm', a0 - 0.25, a1 + 0.25, 0.16, 0.3, c0 - 0.25, c0)
          b.span('stoneWarm', a0 - 0.25, a1 + 0.25, 0.16, 0.3, c1, c1 + 0.25)
        }
      // fountain plaza
      b.cyl('stoneWarm', 7.2, 7.4, 0.5, cx, 0.4, cz, { seg: 48 })
      b.cyl('water', 6.7, 6.7, 0.05, cx, 0.62, cz, { seg: 48 })
      b.cyl('stoneWarm', 1.2, 1.5, 1.6, cx, 1.2, cz, { seg: 32 })
      b.cyl('water', 0.9, 0.9, 0.04, cx, 2.02, cz, { seg: 32 })
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        b.cyl('sconce', 0.12, 0.12, 0.04, cx + Math.cos(a) * 6.2, 0.64, cz + Math.sin(a) * 6.2, { seg: 10 })
      }
      // benches + lamp posts along paths
      for (let x = x0 + 8; x < x1 - 6; x += 16) {
        if (Math.abs(x - cx) < 10) continue
        for (const s of [-1, 1]) {
          b.box('stoneWarm', 2.2, 0.42, 0.55, x, 0.37, cz + s * 3.6)
          b.box('deck', 2.1, 0.05, 0.5, x, 0.6, cz + s * 3.6)
        }
        b.cyl('bronzeDark', 0.06, 0.08, 4.2, x + 4, 2.26, cz - 3.4, { seg: 8 })
        b.sphere('sconce', 0.24, 0.24, 0.24, x + 4, 4.5, cz - 3.4, { seg: 14 })
      }
    }
    return b.build().map(({ key, geometry }) => ({ key, geometry, material: mats.get(key), cast: mats.castsShadow(key) }))
  }, [])
  return (
    <group>
      {parts.map((pt) => (
        <mesh key={pt.key} geometry={pt.geometry} material={pt.material} castShadow={pt.cast} receiveShadow />
      ))}
    </group>
  )
}

// ----------------------------------------------------------------------------------------------------
// The site: plaza, reflecting pools, planters, bollards, courtyard
function Site() {
  const parts = useMemo(() => {
    const mats = new FloorMaterials()
    const b = new Builder()
    const p = PALETTES[2]
    // plaza paving
    b.span('granite', -17, 17, 0.16, 0.2, 9.8, 18.8)
    b.span('stoneWarm', -2.6, 2.6, 0.16, 0.24, 9.8, 18.8)
    // reflecting pools flanking the entrance
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -13 : 4
      const x1 = s < 0 ? -4 : 13
      b.span('stoneWarm', x0 - 0.3, x1 + 0.3, 0.2, 0.62, 12.4, 12.7)
      b.span('stoneWarm', x0 - 0.3, x1 + 0.3, 0.2, 0.62, 16.6, 16.9)
      b.span('stoneWarm', x0 - 0.3, x0, 0.2, 0.62, 12.7, 16.6)
      b.span('stoneWarm', x1, x1 + 0.3, 0.2, 0.62, 12.7, 16.6)
      b.span('water', x0, x1, 0.5, 0.52, 12.7, 16.6)
      for (let x = x0 + 1.2; x < x1; x += 2.2) b.cyl('sconce', 0.07, 0.07, 0.02, x, 0.53, 16.45, { seg: 10 })
      // planters with hedges and trees along the building
      b.span('stoneWarm', x0, x1, 0.2, 0.75, 10.2, 11.6)
      for (let x = x0 + 0.4; x < x1; x += 0.55) b.geo(x % 2 > 1 ? 'leafDark' : 'leaf', G.blob(Math.floor(x * 3) % 8), x, 0.95, 10.9, 0.42, 0.36, 0.5)
      b.pushTR((x0 + x1) / 2, 0.2, 14.6, 0)
      F.plant(b, 2, 2.0, 'stoneWarm')
      b.pop()
    }
    // bollard lights
    for (let x = -16; x <= 16; x += 4) {
      b.cyl('bronzeDark', 0.09, 0.09, 0.9, x, 0.65, 18.4, { seg: 12 })
      b.cyl('sconce', 0.07, 0.07, 0.08, x, 1.05, 18.4, { seg: 12 })
    }
    // benches
    for (const x of [-9, 9]) {
      b.box('stoneWarm', 2.4, 0.45, 0.6, x, 0.42, 17.8)
      b.box('deck', 2.3, 0.05, 0.55, x, 0.67, 17.8)
    }
    // courtyard garden behind
    b.span('grass', -17, 17, 0.16, 0.2, -24.5, -11)
    b.span('pavers', -2, 2, 0.16, 0.22, -24.5, -9.8)
    for (const [x, z] of [[-12, -15], [-6, -20], [6, -17], [12, -21], [-13, -22], [13, -13]]) {
      b.pushTR(x, 0.2, z, 0)
      F.plant(b, 2, 2.6, 'stoneWarm')
      b.pop()
    }
    for (const x of [-9, 9]) {
      b.pushTR(x, 0.2, -18, x < 0 ? 0.5 : -0.5)
      F.bench(b, { ...p, accent: 'deck', metal: 'bronzeDark' }, 1.8)
      b.pop()
    }
    // side gardens between neighbours
    for (const s of [-1, 1]) b.span('grass', s < 0 ? -18.5 : 14.8, s < 0 ? -14.8 : 18.5, 0.16, 0.2, -24.5, 9.5)
    const built = b.build()
    return built.map(({ key, geometry }) => ({ key, geometry, material: mats.get(key), cast: mats.castsShadow(key) }))
  }, [])
  return (
    <group>
      {parts.map((pt) => (
        <mesh key={pt.key} geometry={pt.geometry} material={pt.material} castShadow={pt.cast} receiveShadow />
      ))}
    </group>
  )
}

export function City() {
  const { lights, trees } = useStreetSpots()
  const parkT = useMemo(parkTrees, [])
  const siteTrees = useMemo(
    () => [
      ...[-14, -6, 6, 14].map((x) => ({ x, z: 21.2, s: 1.05 })),
      ...[-29, -24, 24, 29].map((x) => ({ x, z: 15.5, s: 0.95 })),
    ],
    [],
  )
  return (
    <group>
      <Ground />
      <Markings />
      <CityBuildings />
      <StreetLights spots={lights} />
      <Trees spots={[...trees.filter((t) => !(Math.abs(t.x) < 36 && t.z > 18 && t.z < 24)), ...siteTrees, ...parkT]} />
      <Park />
      <Traffic />
      <Site />
    </group>
  )
}
