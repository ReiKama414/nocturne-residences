import * as THREE from 'three'
import { T } from './textures'

// Shared section plane (vertical cut) applied to every building material.
export const sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1000)

export type GlowKind = 'lamp' | 'bulb' | 'interior' | 'curtain' | 'sconce' | 'pool' | 'fire' | 'tv'

interface Spec {
  tile?: number // world-UV tile size in metres; undefined → keep geometry UVs
  glow?: GlowKind
  glowBase?: number
  make: () => THREE.MeshStandardMaterialParameters | THREE.MeshPhysicalMaterialParameters
  physical?: boolean
  double?: boolean
  noShadow?: boolean
  transparent?: boolean
}

const fab = (rgb: number[], key: string, roughness = 0.95) => () => ({ map: T.fabric(rgb, key), roughness, color: 0xffffff })

export const SPECS: Record<string, Spec> = {
  // ---------- exterior ----------
  stone: { tile: 2.4, make: () => ({ map: T.limestone(), roughness: 0.78, color: 0xf6ebdc }) },
  stoneWarm: { tile: 2.4, make: () => ({ map: T.limestone(), roughness: 0.78, color: 0xe6d6bf }) },
  granite: { tile: 2.0, make: () => ({ map: T.granite(), roughness: 0.55, color: 0xffffff }) },
  slab: { tile: 3, make: () => ({ map: T.plaster(), roughness: 0.92, color: 0xd9d1c4 }) },
  bronze: { make: () => ({ color: 0x9a7a52, metalness: 1, roughness: 0.34, envMapIntensity: 2.4 }) },
  bronzeDark: { make: () => ({ color: 0x4a3b2c, metalness: 0.9, roughness: 0.42, envMapIntensity: 2.0 }) },
  frame: { make: () => ({ color: 0x1c1a18, metalness: 0.7, roughness: 0.45 }) },
  glass: {
    physical: true,
    transparent: true,
    noShadow: true,
    make: () => ({
      color: 0x8796a0,
      metalness: 0.15,
      roughness: 0.04,
      transparent: true,
      opacity: 0.26,
      envMapIntensity: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    }),
  },
  railGlass: {
    physical: true,
    transparent: true,
    noShadow: true,
    make: () => ({ color: 0xa8b4b6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, envMapIntensity: 1.4, depthWrite: false }),
  },
  deck: { tile: 3, make: () => ({ map: T.deck(), roughness: 0.75 }) },
  pavers: { tile: 4, make: () => ({ map: T.pavers(), roughness: 0.85 }) },
  grass: { tile: 4, make: () => ({ map: T.grass(), roughness: 1 }) },
  water: {
    physical: true,
    make: () => {
      const n = T.waterNormal()
      return { color: 0x0f3a44, roughness: 0.04, metalness: 0.1, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.8, clearcoat: 1, emissive: new THREE.Color(0x1a7f8f), emissiveIntensity: 0 }
    },
    glow: 'pool',
    glowBase: 0.55,
  },
  poolTile: { make: () => ({ color: 0xd8e4e2, roughness: 0.3 }) },
  fire: { glow: 'fire', glowBase: 5, make: () => ({ color: 0x1a0f08, emissive: new THREE.Color(0xff7a2a), emissiveIntensity: 5, toneMapped: true }) },
  // ---------- interior shell ----------
  plaster: { tile: 3, make: () => ({ map: T.plaster(), roughness: 0.95, color: 0xf1ebe1 }) },
  plasterWarm: { tile: 3, make: () => ({ map: T.plaster(), roughness: 0.95, color: 0xe7dccb }) },
  plasterLit: { tile: 3, glow: 'interior', glowBase: 0.07, make: () => ({ map: T.plaster(), roughness: 0.95, color: 0xf1ebe1, emissive: new THREE.Color(0xffc88a) }) },
  ceiling: { tile: 3, make: () => ({ color: 0xf4efe7, roughness: 1 }) },
  ceilingLit: { tile: 3, glow: 'interior', glowBase: 0.42, make: () => ({ color: 0xf4efe7, roughness: 1, emissive: new THREE.Color(0xffc993) }) },
  oak: { tile: 2.6, make: () => ({ map: T.oak(), roughness: 0.55 }) },
  walnut: { tile: 2.6, make: () => ({ map: T.walnut(), roughness: 0.5 }) },
  ash: { tile: 2.2, make: () => ({ map: T.ash(), roughness: 0.6 }) },
  travertine: { tile: 2.4, make: () => ({ map: T.travertine(), roughness: 0.6 }) },
  marbleW: { tile: 2.2, make: () => ({ map: T.marbleW(), roughness: 0.18 }) },
  marbleB: { tile: 2.2, make: () => ({ map: T.marbleB(), roughness: 0.16 }) },
  carpet: { tile: 1.2, make: fab([86, 74, 64], 'carpet', 1) },
  oakFurn: { tile: 1.6, make: () => ({ map: T.oakFurn(), roughness: 0.5 }) },
  walnutFurn: { tile: 1.6, make: () => ({ map: T.walnutFurn(), roughness: 0.45 }) },
  lacquerW: { make: () => ({ color: 0xe9e3d8, roughness: 0.35 }) },
  lacquerG: { make: () => ({ color: 0x8c8378, roughness: 0.4 }) },
  lacquerK: { make: () => ({ color: 0x24211f, roughness: 0.35 }) },
  brass: { make: () => ({ color: 0xc8a165, metalness: 1, roughness: 0.26, envMapIntensity: 2.4 }) },
  chrome: { make: () => ({ color: 0xdedede, metalness: 1, roughness: 0.12, envMapIntensity: 2.2 }) },
  blackMetal: { make: () => ({ color: 0x161514, metalness: 0.6, roughness: 0.4 }) },
  ceramic: { make: () => ({ color: 0xf4f1ec, roughness: 0.15 }) },
  mirror: { make: () => ({ color: 0xc9ced0, metalness: 1, roughness: 0.03, envMapIntensity: 2 }) },
  tv: { glow: 'tv', glowBase: 0.18, make: () => ({ color: 0x050506, roughness: 0.08, metalness: 0.4, emissive: new THREE.Color(0x3c4a66) }) },
  fabricCream: { tile: 0.6, make: fab([226, 216, 198], 'cream') },
  fabricTaupe: { tile: 0.6, make: fab([150, 132, 114], 'taupe') },
  fabricSage: { tile: 0.6, make: fab([128, 138, 112], 'sage') },
  fabricCharcoal: { tile: 0.6, make: fab([66, 63, 60], 'charcoal') },
  fabricBlue: { tile: 0.6, make: fab([62, 74, 92], 'blue') },
  velvetRust: { tile: 0.6, make: fab([142, 70, 44], 'rust', 0.75) },
  velvetOlive: { tile: 0.6, make: fab([92, 92, 54], 'olive', 0.75) },
  leatherCognac: { make: () => ({ color: 0x7a4527, roughness: 0.48 }) },
  linen: { tile: 0.8, make: fab([238, 234, 226], 'linen') },
  linenGrey: { tile: 0.8, make: fab([176, 170, 162], 'linenGrey') },
  throwRust: { tile: 0.5, make: fab([160, 92, 58], 'throw') },
  lampShade: { glow: 'lamp', glowBase: 2.4, make: () => ({ color: 0xf3e6cf, roughness: 0.9, emissive: new THREE.Color(0xffc486) }) },
  bulb: { glow: 'bulb', glowBase: 7, make: () => ({ color: 0xfff2dc, roughness: 0.3, emissive: new THREE.Color(0xffd29a) }) },
  sconce: { glow: 'sconce', glowBase: 3.2, make: () => ({ color: 0xfff2dc, roughness: 0.4, emissive: new THREE.Color(0xffc27a) }) },
  curtain: {
    double: true,
    glow: 'curtain',
    glowBase: 0.62,
    tile: 0.8,
    make: () => ({ map: T.fabric([236, 226, 210], 'curtain'), color: 0xffffff, roughness: 1, emissive: new THREE.Color(0xffb46e) }),
  },
  curtainDim: { double: true, tile: 0.8, make: () => ({ map: T.fabric([180, 170, 158], 'curtainD'), roughness: 1 }) },
  leaf: { double: true, make: () => ({ color: 0x4f6338, roughness: 0.62 }) },
  leafDark: { double: true, make: () => ({ color: 0x33452a, roughness: 0.62 }) },
  leafOlive: { double: true, make: () => ({ color: 0x7d8762, roughness: 0.8 }) },
  leafOliveD: { double: true, make: () => ({ color: 0x5c6648, roughness: 0.8 }) },
  trunk: { make: () => ({ color: 0x4a3a2c, roughness: 0.9 }) },
  potStone: { make: () => ({ color: 0xb7aa98, roughness: 0.8 }) },
  potTerracotta: { make: () => ({ color: 0x9b5f43, roughness: 0.85 }) },
  potBlack: { make: () => ({ color: 0x22201e, roughness: 0.6 }) },
  soil: { make: () => ({ color: 0x2a2018, roughness: 1 }) },
  book1: { make: () => ({ color: 0x6b2f24, roughness: 0.8 }) },
  book2: { make: () => ({ color: 0x2c3a4a, roughness: 0.8 }) },
  book3: { make: () => ({ color: 0xcbbf9f, roughness: 0.8 }) },
  book4: { make: () => ({ color: 0x3f4a37, roughness: 0.8 }) },
  rug0: { make: () => ({ map: T.rug(0), roughness: 1 }) },
  rug1: { make: () => ({ map: T.rug(1), roughness: 1 }) },
  rug2: { make: () => ({ map: T.rug(2), roughness: 1 }) },
  art0: { make: () => ({ map: T.art(0), roughness: 0.7 }) },
  art1: { make: () => ({ map: T.art(1), roughness: 0.7 }) },
  art2: { make: () => ({ map: T.art(2), roughness: 0.7 }) },
  art3: { make: () => ({ map: T.art(3), roughness: 0.7 }) },
  art4: { make: () => ({ map: T.art(4), roughness: 0.7 }) },
  art5: { make: () => ({ map: T.art(5), roughness: 0.7 }) },
  shaft: { make: () => ({ color: 0x0b0a09, roughness: 1 }) },
  concrete: { tile: 3, make: () => ({ map: T.concrete(), roughness: 0.9 }) },
  piano: { make: () => ({ color: 0x070707, roughness: 0.08, metalness: 0.2 }) },
  pianoKeys: { make: () => ({ color: 0xf2efe8, roughness: 0.3 }) },
}

export const tileOf = (key: string) => SPECS[key]?.tile
export const glowsAt = (key: string) => !!SPECS[key]?.glow

// ---------------------------------------------------------------------------------------------------
// Glow registry: every emissive material registers itself; the atmosphere controller scales them.
interface GlowEntry {
  mat: THREE.MeshStandardMaterial
  kind: GlowKind
  base: number
}
const glowRegistry: GlowEntry[] = []
export const glowLevels: Record<GlowKind, number> = { lamp: 1, bulb: 1, interior: 1, curtain: 1, sconce: 1, pool: 1, fire: 1, tv: 1 }
export function applyGlow() {
  for (const g of glowRegistry) g.mat.emissiveIntensity = g.base * glowLevels[g.kind]
}

// ---------------------------------------------------------------------------------------------------
// Dissolve: each floor owns one uFade uniform; its materials discard fragments through world-space noise
// and draw a thin champagne seam at the dissolve front.
const NOISE = /* glsl */ `
varying vec3 vFadeW;
uniform float uFade;
float fHash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float fNoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(fHash(i+vec3(0,0,0)),fHash(i+vec3(1,0,0)),f.x),mix(fHash(i+vec3(0,1,0)),fHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(fHash(i+vec3(0,0,1)),fHash(i+vec3(1,0,1)),f.x),mix(fHash(i+vec3(0,1,1)),fHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`

function patch(mat: THREE.Material, fade: { value: number }, withEdge: boolean) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = fade
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFadeW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFadeW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float fadeN = fNoise(vFadeW * 0.55) * 0.72 + fNoise(vFadeW * 3.1) * 0.28;
        if (uFade > 0.0005 && fadeN < uFade * 1.08) discard;`,
      )
    if (withEdge)
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.5) * 4.0 * step(0.0005, uFade) * (1.0 - smoothstep(0.0, 0.035, fadeN - uFade * 1.08));`,
      )
  }
  mat.customProgramCacheKey = () => (withEdge ? 'fadeE' : 'fadeD')
}

export class FloorMaterials {
  fade = { value: 0 }
  private map = new Map<string, THREE.Material>()
  depth: THREE.MeshDepthMaterial
  constructor() {
    this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    this.depth.clippingPlanes = [sectionPlane]
    patch(this.depth, this.fade, false)
  }
  get(key: string): THREE.Material {
    let m = this.map.get(key)
    if (m) return m
    const spec = SPECS[key]
    if (!spec) throw new Error('Unknown material ' + key)
    const params = spec.make()
    m = spec.physical ? new THREE.MeshPhysicalMaterial(params as THREE.MeshPhysicalMaterialParameters) : new THREE.MeshStandardMaterial(params)
    if (spec.double) m.side = THREE.DoubleSide
    m.clippingPlanes = [sectionPlane]
    m.clipShadows = true
    patch(m, this.fade, true)
    if (spec.glow) {
      const sm = m as THREE.MeshStandardMaterial
      glowRegistry.push({ mat: sm, kind: spec.glow, base: spec.glowBase ?? 1 })
      sm.emissiveIntensity = (spec.glowBase ?? 1) * glowLevels[spec.glow]
    }
    this.map.set(key, m)
    return m
  }
  castsShadow(key: string) {
    return !SPECS[key]?.noShadow && !SPECS[key]?.transparent
  }
  isTransparent(key: string) {
    return !!SPECS[key]?.transparent
  }
}
