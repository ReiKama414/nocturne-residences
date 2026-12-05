import * as THREE from 'three'
import { Builder, G } from '../lib/builder'

// Furniture atelier. Every piece is modelled at the origin, standing on y=0, facing +Z.

export interface Palette {
  name: string
  floor: string
  wall: string
  sofa: string
  accent: string
  accent2: string
  rug: string
  wood: string
  stone: string
  metal: string
  bed: string
  cabinet: string
  arts: string[]
}

export const PALETTES: Palette[] = [
  { name: 'Ivory Oak', floor: 'oak', wall: 'plaster', sofa: 'fabricCream', accent: 'fabricSage', accent2: 'throwRust', rug: 'rug0', wood: 'oakFurn', stone: 'marbleW', metal: 'brass', bed: 'linen', cabinet: 'lacquerW', arts: ['art0', 'art3'] },
  { name: 'Walnut Noir', floor: 'walnut', wall: 'plasterWarm', sofa: 'leatherCognac', accent: 'fabricCharcoal', accent2: 'fabricCream', rug: 'rug1', wood: 'walnutFurn', stone: 'marbleB', metal: 'blackMetal', bed: 'linenGrey', cabinet: 'lacquerK', arts: ['art1', 'art4'] },
  { name: 'Travertine', floor: 'travertine', wall: 'plasterWarm', sofa: 'fabricTaupe', accent: 'velvetRust', accent2: 'fabricCream', rug: 'rug2', wood: 'oakFurn', stone: 'travertine', metal: 'brass', bed: 'linen', cabinet: 'lacquerG', arts: ['art2', 'art5'] },
  { name: 'Ash & Ink', floor: 'ash', wall: 'plaster', sofa: 'fabricBlue', accent: 'velvetOlive', accent2: 'fabricCream', rug: 'rug0', wood: 'walnutFurn', stone: 'marbleW', metal: 'blackMetal', bed: 'linen', cabinet: 'lacquerW', arts: ['art3', 'art1'] },
]

const PI = Math.PI

export function rug(b: Builder, key: string, w: number, d: number) {
  b.rbox(key, w, 0.016, d, 0.006, 0, 0.008, 0, { uv: 'keep' })
}

export function sofa(b: Builder, p: Palette, len = 2.6, depth = 0.98) {
  const legH = 0.1
  const seatY = legH + 0.2
  b.rbox(p.sofa, len, 0.22, depth, 0.05, 0, legH + 0.11, 0)
  const n = len > 2.3 ? 3 : 2
  const cw = (len - 0.4) / n
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 0.2 + cw * (i + 0.5)
    b.rbox(p.sofa, cw - 0.02, 0.17, depth - 0.3, 0.07, x, seatY + 0.085, 0.1)
    b.rbox(p.sofa, cw - 0.03, 0.46, 0.22, 0.09, x, seatY + 0.33, -depth / 2 + 0.2, { rx: -0.14 })
  }
  for (const s of [-1, 1]) {
    b.rbox(p.sofa, 0.2, 0.36, depth, 0.07, s * (len / 2 - 0.1), legH + 0.4, 0)
    b.cyl(p.metal, 0.018, 0.014, legH, s * (len / 2 - 0.12), legH / 2, depth / 2 - 0.1, { seg: 8 })
    b.cyl(p.metal, 0.018, 0.014, legH, s * (len / 2 - 0.12), legH / 2, -depth / 2 + 0.1, { seg: 8 })
  }
  b.rbox(p.sofa, len, 0.14, 0.22, 0.05, 0, seatY + 0.5, -depth / 2 + 0.11)
  // scatter cushions
  b.rbox(p.accent, 0.46, 0.44, 0.13, 0.06, -len / 2 + 0.48, seatY + 0.36, -depth / 2 + 0.38, { rx: -0.25, ry: 0.25 })
  b.rbox(p.accent2, 0.42, 0.4, 0.12, 0.06, len / 2 - 0.46, seatY + 0.34, -depth / 2 + 0.38, { rx: -0.25, ry: -0.3 })
  b.rbox(p.accent, 0.4, 0.38, 0.12, 0.06, len / 2 - 0.82, seatY + 0.33, -depth / 2 + 0.4, { rx: -0.3, ry: 0.1 })
  // folded throw over the arm
  b.rbox(p.accent2, 0.24, 0.03, depth * 0.8, 0.012, len / 2 - 0.1, legH + 0.59, 0.02)
}

export function sectional(b: Builder, p: Palette, len = 3.4) {
  sofa(b, p, len)
  // chaise
  b.pushTR(len / 2 - 0.5, 0, 0.95, 0)
  b.rbox(p.sofa, 1.0, 0.22, 1.0, 0.05, 0, 0.21, 0)
  b.rbox(p.sofa, 0.96, 0.17, 0.96, 0.07, 0, 0.385, 0)
  b.rbox(p.sofa, 0.2, 0.36, 1.0, 0.07, 0.4, 0.5, 0)
  b.pop()
}

export function armchair(b: Builder, p: Palette, fabric?: string) {
  const f = fabric ?? p.accent
  b.rbox(f, 0.82, 0.24, 0.8, 0.06, 0, 0.27, 0)
  b.rbox(f, 0.62, 0.14, 0.62, 0.06, 0, 0.45, 0.06)
  b.rbox(f, 0.78, 0.52, 0.18, 0.08, 0, 0.62, -0.32, { rx: -0.16 })
  for (const s of [-1, 1]) b.rbox(f, 0.14, 0.3, 0.76, 0.06, s * 0.36, 0.52, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(p.wood, 0.02, 0.016, 0.16, sx * 0.32, 0.08, sz * 0.3, { seg: 8 })
}

export function loungeChair(b: Builder, p: Palette) {
  // sculptural lounge chair with ottoman
  b.rbox(p.sofa === 'leatherCognac' ? 'leatherCognac' : p.accent, 0.78, 0.18, 0.82, 0.07, 0, 0.36, 0.02, { rx: 0.12 })
  b.rbox(p.sofa === 'leatherCognac' ? 'leatherCognac' : p.accent, 0.78, 0.7, 0.16, 0.07, 0, 0.72, -0.34, { rx: -0.32 })
  b.rbox(p.wood, 0.86, 0.05, 0.9, 0.02, 0, 0.24, 0, { rx: 0.12 })
  b.cyl(p.metal, 0.03, 0.03, 0.24, 0, 0.12, 0)
  b.cyl(p.metal, 0.3, 0.3, 0.02, 0, 0.01, 0, { seg: 24 })
  b.rbox(p.accent, 0.56, 0.16, 0.44, 0.06, 0, 0.3, 0.85)
  b.cyl(p.metal, 0.025, 0.025, 0.22, 0, 0.11, 0.85, { seg: 8 })
}

export function coffeeTable(b: Builder, p: Palette, r = 0.55) {
  b.cyl(p.stone, r, r, 0.045, 0, 0.38, 0, { seg: 40 })
  b.cyl(p.wood, r * 0.42, r * 0.5, 0.36, 0, 0.18, 0, { seg: 28 })
  // styling: books, bowl, vase
  b.box('book3', 0.32, 0.04, 0.24, -0.12, 0.425, 0.06, { ry: 0.2 })
  b.box('book2', 0.28, 0.035, 0.21, -0.12, 0.463, 0.06, { ry: 0.32 })
  b.add('ceramic', G.lathe('bowl', [[0, 0], [0.1, 0.01], [0.14, 0.05], [0.15, 0.07], [0.145, 0.072], [0.12, 0.04], [0, 0.03]], 24), new THREE.Matrix4().makeTranslation(0.18, 0.4, -0.1))
  vase(b, 'potBlack', 0.2, 0.42, 0.18)
}

export function vase(b: Builder, key: string, x: number, y: number, z: number, h = 0.3) {
  b.add(key, G.lathe('vase', [[0, 0], [0.06, 0.01], [0.09, 0.12], [0.07, 0.24], [0.035, 0.3], [0.045, 0.32], [0, 0.31]], 20), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(h / 0.3, h / 0.3, h / 0.3)))
  // dried stems
  for (let i = 0; i < 3; i++) b.cyl('trunk', 0.004, 0.004, h * 1.2, x + Math.sin(i * 2.1) * 0.03, y + h * 1.0, z + Math.cos(i * 2.1) * 0.03, { rz: (i - 1) * 0.2, seg: 4 })
}

export function sideTable(b: Builder, p: Palette, lamp = true) {
  b.cyl(p.stone, 0.24, 0.24, 0.03, 0, 0.55, 0, { seg: 28 })
  b.cyl(p.metal, 0.02, 0.02, 0.54, 0, 0.27, 0, { seg: 8 })
  b.cyl(p.metal, 0.17, 0.17, 0.02, 0, 0.01, 0, { seg: 20 })
  if (lamp) tableLamp(b, p, 0, 0.565, 0)
}

export function tableLamp(b: Builder, p: Palette, x: number, y: number, z: number) {
  b.add('ceramic', G.lathe('lampbase', [[0, 0], [0.07, 0], [0.09, 0.08], [0.075, 0.2], [0.02, 0.26], [0.012, 0.3], [0, 0.3]], 20), new THREE.Matrix4().makeTranslation(x, y, z))
  b.cyl(p.metal, 0.006, 0.006, 0.12, x, y + 0.34, z, { seg: 6 })
  b.cyl('lampShade', 0.12, 0.17, 0.2, x, y + 0.46, z, { seg: 28 })
}

export function floorLamp(b: Builder, p: Palette) {
  // arc lamp
  b.cyl(p.stone, 0.17, 0.19, 0.06, 0, 0.03, 0, { seg: 28 })
  const pts = [new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 1.4, 0.05), new THREE.Vector3(0.2, 2.0, 0.5), new THREE.Vector3(0.25, 1.95, 1.1), new THREE.Vector3(0.25, 1.75, 1.45)]
  b.add(p.metal === 'brass' ? 'brass' : 'blackMetal', G.tube('arc', pts, 0.014), new THREE.Matrix4())
  b.add(p.metal, G.hemi(24), new THREE.Matrix4().compose(new THREE.Vector3(0.25, 1.72, 1.45), new THREE.Quaternion(), new THREE.Vector3(0.22, 0.16, 0.22)))
  b.sphere('bulb', 0.06, 0.06, 0.06, 0.25, 1.69, 1.45, { seg: 10 })
}

export function standingLamp(b: Builder, p: Palette) {
  b.cyl(p.metal, 0.14, 0.15, 0.03, 0, 0.015, 0, { seg: 20 })
  b.cyl(p.metal, 0.012, 0.012, 1.45, 0, 0.74, 0, { seg: 8 })
  b.cyl('lampShade', 0.17, 0.22, 0.32, 0, 1.55, 0, { seg: 28 })
}

export function plant(b: Builder, kind: number, scale = 1, pot = 'potStone') {
  const s = scale
  if (kind === 0) {
    // fiddle-leaf / tall bush in a tapered pot
    b.add(pot, G.lathe('pot1', [[0, 0], [0.17, 0], [0.22, 0.42], [0.24, 0.44], [0.2, 0.44], [0, 0.4]], 24), new THREE.Matrix4().makeScale(s, s, s))
    b.cyl('soil', 0.2 * s, 0.2 * s, 0.02, 0, 0.42 * s, 0, { seg: 16 })
    b.cyl('trunk', 0.018 * s, 0.025 * s, 1.0 * s, 0, 0.9 * s, 0, { seg: 6 })
    // fiddle-leaf fig: large cupped leaves spiralling up three stems
    const leafG = G.leaf(0.62, 0.22)
    for (let st = 0; st < 3; st++) {
      const lean = 0.12 + st * 0.05
      const ba = st * 2.1
      b.cyl('trunk', 0.012 * s, 0.018 * s, 0.9 * s, Math.cos(ba) * lean * 0.5 * s, 1.35 * s, Math.sin(ba) * lean * 0.5 * s, { seg: 5, rz: Math.cos(ba) * lean, rx: -Math.sin(ba) * lean })
      for (let k = 0; k < 13; k++) {
        const t = k / 12
        const a = ba + k * 2.4
        const y = (0.95 + t * 0.95 + st * 0.08) * s
        const rad = (0.04 + lean * t * 0.9) * s
        const size = (0.2 + 0.07 * Math.sin(k * 1.7 + st)) * s * (1.05 - t * 0.25)
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * rad + Math.cos(ba) * lean * t * s, y, Math.sin(a) * rad + Math.sin(ba) * lean * t * s),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55 - t * 0.35 + Math.sin(k * 3.1) * 0.2, -a + Math.PI / 2, 0, 'YXZ')),
          new THREE.Vector3(size, size, size),
        )
        b.add(k % 3 === 0 ? 'leafDark' : 'leaf', leafG, m)
      }
    }
  } else if (kind === 1) {
    // low sculptural pot with spiky foliage
    b.add(pot, G.lathe('pot2', [[0, 0], [0.26, 0], [0.32, 0.18], [0.3, 0.34], [0.26, 0.36], [0, 0.33]], 24), new THREE.Matrix4().makeScale(s, s, s))
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2
      b.geo('leaf', G.cyl(0.0, 0.035, 0.9, 5), Math.cos(a) * 0.1 * s, 0.75 * s, Math.sin(a) * 0.1 * s, s, s, s, { rx: Math.sin(a) * 0.45, rz: -Math.cos(a) * 0.45 })
    }
    b.geo('leafDark', G.blob(7), 0, 0.5 * s, 0, 0.22 * s, 0.16 * s, 0.22 * s)
  } else {
    // olive tree
    b.add(pot, G.lathe('pot3', [[0, 0], [0.25, 0], [0.25, 0.55], [0.27, 0.57], [0, 0.55]], 24), new THREE.Matrix4().makeScale(s, s, s))
    b.cyl('trunk', 0.03 * s, 0.05 * s, 1.2 * s, 0, 1.1 * s, 0, { seg: 7, rz: 0.08 })
    // olive: airy clusters of small narrow leaves around four crown points
    const leafG = G.leaf(0.28, 0.1)
    const crowns = [[0.05, 1.85, 0, 0.36], [-0.25, 1.7, 0.12, 0.26], [0.28, 1.62, -0.1, 0.26], [0, 2.1, -0.1, 0.26]]
    let r = 7
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
    crowns.forEach(([cx, cy, cz, cr], ci) => {
      b.cyl('trunk', 0.008 * s, 0.014 * s, cr * 1.4 * s, cx * 0.5 * s, (cy - cr * 0.6) * s, cz * 0.5 * s, { seg: 4, rz: -cx * 1.2, rx: cz * 1.2 })
      for (let k = 0; k < 46; k++) {
        const u = rnd() * Math.PI * 2
        const v = Math.acos(2 * rnd() - 1)
        const rr = cr * (0.55 + rnd() * 0.45)
        const pos = new THREE.Vector3(Math.sin(v) * Math.cos(u) * rr, Math.cos(v) * rr * 0.8, Math.sin(v) * Math.sin(u) * rr)
        const size = (0.09 + rnd() * 0.05) * s
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3((cx + pos.x) * s, (cy + pos.y) * s, (cz + pos.z) * s),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 2 - 1, rnd() * Math.PI * 2, rnd() * 2 - 1, 'YXZ')),
          new THREE.Vector3(size, size, size),
        )
        b.add(ci % 2 ? 'leafOlive' : 'leafOliveD', leafG, m)
      }
    })
  }
}

export function art(b: Builder, key: string, w: number, h: number, frame = 'blackMetal') {
  // hung on a wall: back of frame at z=0, facing +z
  b.box(frame, w + 0.06, h + 0.06, 0.04, 0, 0, 0.02)
  b.box(key, w, h, 0.01, 0, 0, 0.045, { uv: 'keep' })
}

export function tvConsole(b: Builder, p: Palette, w = 2.2) {
  b.rbox(p.wood, w, 0.46, 0.45, 0.02, 0, 0.27, 0)
  for (let i = 0; i < 3; i++) b.box(p.metal, 0.012, 0.3, 0.01, -w / 2 + (w / 3) * (i + 0.5), 0.28, 0.226)
  b.box(p.metal, w - 0.1, 0.04, 0.4, 0, 0.02, 0)
  b.box('tv', 1.45, 0.83, 0.035, 0, 1.15, -0.1)
  b.box('blackMetal', 0.3, 0.05, 0.18, 0, 0.52, -0.08)
  b.box('blackMetal', 0.04, 0.24, 0.03, 0, 0.66, -0.1)
  vase(b, p.stone === 'marbleB' ? 'ceramic' : 'potBlack', w / 2 - 0.25, 0.5, 0.02, 0.32)
  b.box('book1', 0.26, 0.05, 0.2, -w / 2 + 0.3, 0.525, 0.02)
}

export function credenza(b: Builder, p: Palette, w = 2.0) {
  b.rbox(p.wood, w, 0.72, 0.46, 0.02, 0, 0.46, 0)
  b.box(p.metal, w - 0.04, 0.1, 0.42, 0, 0.05, 0)
  for (let i = 1; i < 4; i++) b.box('blackMetal', 0.006, 0.6, 0.006, -w / 2 + (w / 4) * i, 0.46, 0.231)
  tableLamp(b, p, -w / 2 + 0.3, 0.82, 0)
  vase(b, 'ceramic', w / 2 - 0.3, 0.82, 0.02, 0.36)
}

export function diningSet(b: Builder, p: Palette, len = 2.2, chairsPerSide = 3, round = false) {
  if (round) {
    b.cyl(p.stone, 0.7, 0.7, 0.05, 0, 0.75, 0, { seg: 40 })
    b.cyl(p.wood, 0.18, 0.36, 0.72, 0, 0.36, 0, { seg: 24 })
    const n = 5
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2
      b.pushTR(Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95, a + PI)
      diningChair(b, p)
      b.pop()
    }
  } else {
    b.rbox(p.wood, len, 0.05, 1.0, 0.012, 0, 0.75, 0)
    for (const s of [-1, 1]) b.rbox(p.wood, 0.08, 0.72, 0.8, 0.01, s * (len / 2 - 0.3), 0.36, 0)
    for (let i = 0; i < chairsPerSide; i++) {
      const x = -len / 2 + (len / chairsPerSide) * (i + 0.5)
      b.pushTR(x, 0, 0.68, PI)
      diningChair(b, p)
      b.pop()
      b.pushTR(x, 0, -0.68, 0)
      diningChair(b, p)
      b.pop()
    }
  }
  // centrepiece
  vase(b, 'ceramic', 0, 0.775, 0, 0.26)
  b.cyl('lampShade', 0.025, 0.025, 0.12, 0.25, 0.835, 0.08, { seg: 10 })
  b.cyl('lampShade', 0.025, 0.025, 0.09, -0.28, 0.82, -0.06, { seg: 10 })
}

export function diningChair(b: Builder, p: Palette) {
  b.rbox(p.accent, 0.46, 0.07, 0.46, 0.03, 0, 0.47, 0)
  b.rbox(p.accent, 0.46, 0.4, 0.06, 0.03, 0, 0.75, -0.21, { rx: -0.08 })
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(p.wood, 0.018, 0.014, 0.44, sx * 0.19, 0.22, sz * 0.19, { seg: 8 })
}

export function bed(b: Builder, p: Palette, w = 1.8, len = 2.1) {
  b.rbox(p.wood, w + 0.12, 0.3, len + 0.08, 0.03, 0, 0.17, 0)
  b.rbox(p.bed, w, 0.24, len - 0.05, 0.06, 0, 0.42, 0.02)
  // duvet, slightly draped
  b.rbox(p.bed, w + 0.08, 0.1, len * 0.7, 0.05, 0, 0.56, len * 0.15)
  b.rbox(p.accent, w + 0.14, 0.04, 0.5, 0.02, 0, 0.62, len / 2 - 0.35)
  // pillows
  const pw = w / 2 - 0.06
  for (const s of [-1, 1]) {
    b.rbox(p.bed, pw, 0.16, 0.42, 0.07, s * (pw / 2 + 0.03), 0.62, -len / 2 + 0.32, { rx: -0.4 })
    b.rbox(p.accent2 === 'throwRust' ? p.accent : p.accent2, pw * 0.8, 0.14, 0.36, 0.06, s * (pw / 2 + 0.03), 0.66, -len / 2 + 0.5, { rx: -0.5 })
  }
  b.rbox(p.accent, 0.5, 0.3, 0.12, 0.05, 0, 0.7, -len / 2 + 0.6, { rx: -0.3 })
  // upholstered headboard with channel tufting
  b.rbox(p.sofa === 'leatherCognac' ? 'fabricCharcoal' : p.sofa, w + 0.5, 1.15, 0.12, 0.04, 0, 0.6, -len / 2 - 0.05)
  for (let i = -3; i <= 3; i++) b.box(p.wood, 0.01, 0.9, 0.01, i * ((w + 0.4) / 7), 0.62, -len / 2 + 0.017)
  // nightstands with lamps
  for (const s of [-1, 1]) {
    b.pushTR(s * (w / 2 + 0.55), 0, -len / 2 + 0.25, 0)
    b.rbox(p.wood, 0.5, 0.48, 0.42, 0.02, 0, 0.3, 0)
    b.box(p.metal, 0.46, 0.06, 0.38, 0, 0.03, 0)
    tableLamp(b, p, 0, 0.54, -0.02)
    b.pop()
  }
}

export function bench(b: Builder, p: Palette, w = 1.4) {
  b.rbox(p.accent, w, 0.12, 0.42, 0.04, 0, 0.42, 0)
  for (const s of [-1, 1]) b.box(p.metal, 0.03, 0.38, 0.36, s * (w / 2 - 0.08), 0.19, 0)
}

export function wardrobe(b: Builder, p: Palette, w: number) {
  b.box(p.cabinet, w, 2.45, 0.6, 0, 1.225, 0)
  const doors = Math.max(2, Math.round(w / 0.6))
  for (let i = 1; i < doors; i++) b.box('blackMetal', 0.006, 2.4, 0.004, -w / 2 + (w / doors) * i, 1.225, 0.302)
  for (let i = 0; i < doors; i++) b.box(p.metal, 0.02, 0.5, 0.02, -w / 2 + (w / doors) * (i + 0.5) + (i % 2 ? -0.22 : 0.22) * (w / doors) / 0.6, 1.15, 0.32)
}

export function desk(b: Builder, p: Palette, w = 1.5) {
  b.rbox(p.wood, w, 0.04, 0.7, 0.01, 0, 0.75, 0)
  for (const s of [-1, 1]) b.box(p.metal, 0.04, 0.73, 0.6, s * (w / 2 - 0.08), 0.365, 0)
  b.box('blackMetal', 0.34, 0.012, 0.24, 0.1, 0.778, 0.05)
  b.box('blackMetal', 0.34, 0.22, 0.01, 0.1, 0.89, -0.07, { rx: -0.25 })
  b.box('book3', 0.22, 0.05, 0.3, -w / 2 + 0.25, 0.795, -0.12)
  // task lamp
  b.cyl(p.metal, 0.07, 0.07, 0.02, w / 2 - 0.2, 0.78, -0.18, { seg: 16 })
  b.cyl(p.metal, 0.008, 0.008, 0.45, w / 2 - 0.2, 1.0, -0.18, { seg: 6 })
  b.cyl('lampShade', 0.05, 0.09, 0.12, w / 2 - 0.2, 1.22, -0.1, { seg: 18, rx: 0.5 })
  // chair
  b.pushTR(0, 0, 0.55, PI)
  b.rbox(p.accent, 0.5, 0.08, 0.48, 0.03, 0, 0.48, 0)
  b.rbox(p.accent, 0.48, 0.48, 0.06, 0.03, 0, 0.8, -0.22, { rx: -0.1 })
  b.cyl(p.metal, 0.025, 0.025, 0.4, 0, 0.25, 0, { seg: 8 })
  for (let i = 0; i < 5; i++) b.box(p.metal, 0.3, 0.025, 0.04, Math.sin((i / 5) * PI * 2) * 0.13, 0.04, Math.cos((i / 5) * PI * 2) * 0.13, { ry: (i / 5) * PI * 2 + PI / 2 })
  b.pop()
}

export function bookshelf(b: Builder, p: Palette, w: number, h = 2.3, seed = 1) {
  const d = 0.36
  b.box(p.wood, w, 0.04, d, 0, h, 0)
  b.box(p.wood, w, 0.08, d, 0, 0.04, 0)
  const cols = Math.max(2, Math.round(w / 0.9))
  for (let i = 0; i <= cols; i++) b.box(p.wood, 0.035, h, d, -w / 2 + (w / cols) * i, h / 2, 0)
  const shelves = 5
  let r = seed * 9301
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  for (let s = 1; s < shelves; s++) {
    const y = (h / shelves) * s
    b.box(p.wood, w, 0.03, d, 0, y, 0)
    for (let c = 0; c < cols; c++) {
      const x0 = -w / 2 + (w / cols) * c + 0.04
      const cw = w / cols - 0.08
      const mode = rnd()
      if (mode < 0.65) {
        let x = x0
        while (x < x0 + cw * (0.55 + rnd() * 0.4)) {
          const bw = 0.025 + rnd() * 0.03
          const bh = 0.2 + rnd() * 0.12
          b.box(['book1', 'book2', 'book3', 'book4'][Math.floor(rnd() * 4)], bw, bh, 0.22, x + bw / 2, y + 0.015 + bh / 2, 0.02)
          x += bw + 0.003
        }
      } else if (mode < 0.85) {
        vase(b, rnd() > 0.5 ? 'ceramic' : 'potBlack', x0 + cw / 2, y + 0.015, 0, 0.22)
      } else {
        for (let k = 0; k < 3; k++) b.box(['book3', 'book2'][k % 2], 0.24, 0.035, 0.18, x0 + cw / 2, y + 0.035 + k * 0.036, 0, { ry: k * 0.15 })
      }
    }
  }
}

export function kitchenRun(b: Builder, p: Palette, w: number, withUpper = true, withFridge = true) {
  const cab = p.cabinet
  const fridgeW = withFridge ? 0.9 : 0
  const runW = w - fridgeW
  const rx = -w / 2 + runW / 2
  b.box(cab, runW, 0.78, 0.6, rx, 0.47, 0)
  b.box('blackMetal', runW, 0.08, 0.54, rx, 0.04, -0.02)
  b.box(p.stone, runW + 0.02, 0.04, 0.64, rx, 0.88, 0.02)
  b.box(p.stone, runW, 0.6, 0.02, rx, 1.2, -0.3)
  const doors = Math.max(2, Math.round(runW / 0.6))
  for (let i = 1; i < doors; i++) b.box('blackMetal', 0.004, 0.72, 0.004, rx - runW / 2 + (runW / doors) * i, 0.47, 0.301)
  b.box(p.metal, runW - 0.1, 0.012, 0.015, rx, 0.8, 0.31)
  // sink + tap
  const sx = rx - runW * 0.18
  b.box('blackMetal', 0.6, 0.02, 0.42, sx, 0.892, 0.02)
  b.cyl('chrome', 0.015, 0.015, 0.32, sx, 1.05, -0.2, { seg: 10 })
  b.add('chrome', G.torus(0.09, 0.012, 16), new THREE.Matrix4().compose(new THREE.Vector3(sx, 1.21, -0.11), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2, 0)), new THREE.Vector3(1, 1, 1)))
  // cooktop + hood
  const cx = rx + runW * 0.22
  b.box('lacquerK', 0.7, 0.012, 0.5, cx, 0.906, 0.02)
  for (const ox of [-0.17, 0.17]) for (const oz of [-0.12, 0.12]) b.add('blackMetal', G.torus(0.07, 0.006, 20), new THREE.Matrix4().compose(new THREE.Vector3(cx + ox, 0.914, 0.02 + oz), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)))
  if (withUpper) {
    b.box(cab, runW, 0.72, 0.36, rx, 2.25, -0.12)
    for (let i = 1; i < doors; i++) b.box('blackMetal', 0.004, 0.68, 0.004, rx - runW / 2 + (runW / doors) * i, 2.25, 0.061)
    b.box('sconce', runW - 0.2, 0.012, 0.03, rx, 1.885, 0.0)
  } else {
    b.box(p.metal, 0.8, 0.5, 0.45, cx, 2.3, -0.08)
    b.box(p.wood, runW * 0.4, 0.04, 0.26, rx - runW * 0.25, 1.65, -0.17)
    for (let i = 0; i < 4; i++) vase(b, i % 2 ? 'ceramic' : 'potBlack', rx - runW * 0.4 + i * 0.22, 1.67, -0.17, 0.14)
  }
  if (withFridge) {
    b.box(cab, fridgeW, 2.4, 0.64, w / 2 - fridgeW / 2, 1.2, 0)
    b.box(p.metal, 0.02, 0.9, 0.03, w / 2 - fridgeW + 0.06, 1.25, 0.33)
    b.box('blackMetal', 0.004, 2.36, 0.004, w / 2 - fridgeW / 2, 1.2, 0.321)
  }
  // styling
  b.box(p.wood, 0.4, 0.025, 0.28, rx - runW * 0.42, 0.915, -0.05, { ry: 0.15 })
  vase(b, 'ceramic', rx + runW * 0.4, 0.9, -0.12, 0.2)
}

export function island(b: Builder, p: Palette, w = 2.2, stools = 3) {
  b.box(p.cabinet, w - 0.1, 0.86, 0.8, 0, 0.45, -0.05)
  b.box(p.stone, w, 0.05, 1.0, 0, 0.905, 0)
  for (const s of [-1, 1]) b.box(p.stone, 0.05, 0.9, 1.0, s * (w / 2 - 0.025), 0.45, 0)
  for (let i = 0; i < stools; i++) {
    const x = -w / 2 + (w / stools) * (i + 0.5)
    b.pushTR(x, 0, 0.72, PI)
    b.cyl(p.accent, 0.19, 0.19, 0.07, 0, 0.68, 0, { seg: 20 })
    b.cyl(p.metal, 0.02, 0.02, 0.65, 0, 0.33, 0, { seg: 8 })
    b.add(p.metal, G.torus(0.16, 0.01, 20), new THREE.Matrix4().compose(new THREE.Vector3(0, 0.25, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)))
    b.cyl(p.metal, 0.18, 0.2, 0.015, 0, 0.008, 0, { seg: 20 })
    b.pop()
  }
  b.add('ceramic', G.lathe('fruitbowl', [[0, 0], [0.16, 0.02], [0.2, 0.08], [0.19, 0.085], [0, 0.04]], 24), new THREE.Matrix4().makeTranslation(0.2, 0.93, -0.1))
  for (let i = 0; i < 4; i++) b.sphere(i % 2 ? 'throwRust' : 'leafOlive', 0.045, 0.045, 0.045, 0.16 + Math.sin(i * 1.7) * 0.07, 1.0, -0.1 + Math.cos(i * 1.7) * 0.07, { seg: 10 })
}

export function vanity(b: Builder, p: Palette, w = 1.4, double = false) {
  b.box(p.wood, w, 0.48, 0.5, 0, 0.62, 0)
  b.box(p.stone, w + 0.02, 0.04, 0.54, 0, 0.88, 0.01)
  const basins = double ? [-w / 4, w / 4] : [0]
  for (const x of basins) {
    b.add('ceramic', G.lathe('basin', [[0, 0], [0.12, 0.0], [0.2, 0.06], [0.22, 0.14], [0.21, 0.145], [0.18, 0.06], [0, 0.02]], 28), new THREE.Matrix4().makeTranslation(x, 0.9, 0.02))
    b.cyl('chrome', 0.012, 0.012, 0.26, x, 1.03, -0.21, { seg: 8 })
    b.box('chrome', 0.02, 0.02, 0.14, x, 1.15, -0.15)
  }
  b.box('mirror', w * 0.9, 0.9, 0.02, 0, 1.65, -0.24)
  b.box('sconce', w * 0.9, 0.03, 0.03, 0, 2.13, -0.22)
  b.box(p.stone, w + 0.2, 2.0, 0.02, 0, 1.4, -0.26)
  b.box('linen', 0.3, 0.06, 0.2, w / 2 - 0.25, 0.93, 0.08)
}

export function toilet(b: Builder) {
  b.rbox('ceramic', 0.38, 0.4, 0.55, 0.1, 0, 0.2, 0.05)
  b.rbox('ceramic', 0.4, 0.05, 0.56, 0.02, 0, 0.42, 0.06)
  b.rbox('ceramic', 0.4, 0.4, 0.16, 0.04, 0, 0.62, -0.24)
}

export function bathtub(b: Builder, len = 1.7) {
  b.rbox('ceramic', len, 0.56, 0.8, 0.22, 0, 0.29, 0)
  b.rbox('water', len - 0.14, 0.02, 0.62, 0.008, 0, 0.5, 0)
  b.cyl('chrome', 0.018, 0.018, 0.9, len / 2 + 0.12, 0.45, 0, { seg: 10 })
  b.box('chrome', 0.18, 0.02, 0.02, len / 2 + 0.05, 0.9, 0)
}

export function shower(b: Builder, w = 1.0, d = 1.0) {
  b.box('marbleW', w, 0.04, d, 0, 0.02, 0)
  b.box('railGlass', 0.012, 2.0, d, w / 2, 1.04, 0)
  b.box('chrome', 0.02, 0.02, 0.35, -w / 2 + 0.1, 2.1, -d / 2 + 0.2)
  b.cyl('chrome', 0.12, 0.12, 0.01, -w / 2 + 0.1, 2.08, -d / 2 + 0.38, { seg: 20 })
}

export function towelRail(b: Builder) {
  for (const s of [-1, 1]) b.cyl('chrome', 0.01, 0.01, 1.0, s * 0.25, 0.9, 0, { seg: 8 })
  for (let i = 0; i < 4; i++) b.cyl('chrome', 0.008, 0.008, 0.5, 0, 0.5 + i * 0.25, 0, { rz: PI / 2, seg: 6 })
  b.rbox('linen', 0.44, 0.5, 0.04, 0.02, 0, 1.05, 0.03)
}

export function piano(b: Builder) {
  // baby grand
  const shape = new THREE.Shape()
  shape.moveTo(-0.75, 0)
  shape.lineTo(0.75, 0)
  shape.lineTo(0.75, 0.6)
  shape.bezierCurveTo(0.75, 1.3, 0.2, 1.1, 0.05, 1.5)
  shape.bezierCurveTo(-0.1, 1.85, -0.75, 1.8, -0.75, 1.2)
  shape.lineTo(-0.75, 0)
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 18 })
  g.rotateX(PI / 2)
  b.add('piano', g, new THREE.Matrix4().makeTranslation(0, 1.0, 0))
  b.add('piano', g, new THREE.Matrix4().compose(new THREE.Vector3(-0.2, 1.36, 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)), new THREE.Vector3(0.9, 0.06, 0.9)))
  b.box('pianoKeys', 1.36, 0.03, 0.16, 0, 0.72, -0.08)
  for (const [x, z] of [[-0.65, 0.05], [0.65, 0.05], [-0.3, 1.5]]) b.cyl('piano', 0.04, 0.03, 0.66, x, 0.33, z, { seg: 10 })
  b.rbox('piano', 0.8, 0.06, 0.36, 0.02, 0, 0.5, -0.55)
  for (const s of [-1, 1]) b.box('piano', 0.05, 0.48, 0.3, s * 0.34, 0.24, -0.55)
}

export function pendant(b: Builder, p: Palette, y: number, cordTop: number, style = 0) {
  b.cyl('blackMetal', 0.004, 0.004, cordTop - y, 0, (cordTop + y) / 2, 0, { seg: 4 })
  if (style === 0) {
    b.add(p.metal, G.hemi(24), new THREE.Matrix4().compose(new THREE.Vector3(0, y - 0.18, 0), new THREE.Quaternion(), new THREE.Vector3(0.28, 0.18, 0.28)))
    b.sphere('bulb', 0.07, 0.07, 0.07, 0, y - 0.18, 0, { seg: 10 })
  } else if (style === 1) {
    b.sphere('bulb', 0.16, 0.16, 0.16, 0, y - 0.16, 0, { seg: 18 })
  } else {
    // linear pendant
    b.box(p.metal, 1.4, 0.05, 0.08, 0, y - 0.03, 0)
    b.box('bulb', 1.36, 0.012, 0.05, 0, y - 0.06, 0)
  }
}

export function chandelier(b: Builder, y: number, cordTop: number, r = 0.7) {
  b.cyl('brass', 0.006, 0.006, cordTop - y, 0, (cordTop + y) / 2, 0, { seg: 4 })
  b.add('brass', G.torus(r, 0.018, 48), new THREE.Matrix4().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)))
  b.add('bulb', G.torus(r, 0.008, 48), new THREE.Matrix4().compose(new THREE.Vector3(0, y - 0.025, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)))
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2
    b.cyl('brass', 0.004, 0.004, Math.hypot(r, 0.6), Math.sin(a) * r * 0.5, y + 0.3, Math.cos(a) * r * 0.5, { rx: Math.cos(a) * 0.86, rz: -Math.sin(a) * 0.86, seg: 4 })
  }
}

export function outdoorLounger(b: Builder) {
  b.box('deck', 0.7, 0.06, 1.9, 0, 0.3, 0)
  b.rbox('linen', 0.66, 0.08, 1.3, 0.03, 0, 0.37, 0.28)
  b.rbox('linen', 0.66, 0.08, 0.62, 0.03, 0, 0.55, -0.6, { rx: 0.6 })
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('bronzeDark', 0.05, 0.3, 0.05, sx * 0.3, 0.15, sz * 0.85)
}

export function parasol(b: Builder) {
  b.cyl('bronzeDark', 0.25, 0.28, 0.08, 0, 0.04, 0, { seg: 20 })
  b.cyl('bronzeDark', 0.025, 0.025, 2.5, 0, 1.25, 0, { seg: 8 })
  b.add('linen', G.cyl(0.02, 1.4, 0.45, 8, false), new THREE.Matrix4().makeTranslation(0, 2.4, 0))
}
