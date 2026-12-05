// Pure pixel painters for the procedural texture atelier.
// No DOM and no three.js: this module runs both on the main thread and inside the atelier worker.

export type RGB = [number, number, number]
type Field = (x: number, y: number) => RGB
type PixelPainter = (s: number, rnd: () => number) => Field

export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- value noise for organic patterns ------------------------------------------------------------
function noiseField(s: number, cells: number, rnd: () => number) {
  const g = new Float32Array((cells + 1) * (cells + 1))
  for (let i = 0; i < g.length; i++) g[i] = rnd()
  // seamless wrap
  for (let i = 0; i <= cells; i++) {
    g[i * (cells + 1) + cells] = g[i * (cells + 1)]
    g[cells * (cells + 1) + i] = g[i]
  }
  return (x: number, y: number) => {
    const fx = (x / s) * cells
    const fy = (y / s) * cells
    const ix = Math.floor(fx) % cells
    const iy = Math.floor(fy) % cells
    const tx = fx - Math.floor(fx)
    const ty = fy - Math.floor(fy)
    const sx = tx * tx * (3 - 2 * tx)
    const sy = ty * ty * (3 - 2 * ty)
    const a = g[iy * (cells + 1) + ix]
    const b = g[iy * (cells + 1) + ix + 1]
    const c = g[(iy + 1) * (cells + 1) + ix]
    const d = g[(iy + 1) * (cells + 1) + ix + 1]
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
}

function fbm(s: number, rnd: () => number, octaves = 4, base = 4) {
  const fields = Array.from({ length: octaves }, (_, i) => noiseField(s, base * 2 ** i, rnd))
  return (x: number, y: number) => {
    let v = 0
    let amp = 0.5
    let norm = 0
    for (const f of fields) {
      v += f(x, y) * amp
      norm += amp
      amp *= 0.5
    }
    return v / norm
  }
}

const mix = (a: number[], b: number[], t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

// --- wood ------------------------------------------------------------------------------------------
function planks(light: number[], dark: number[], plankRows = 6, seed = 1): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, mulberry(seed), 4, 3)
    const grain = noiseField(s, 64, mulberry(seed + 7))
    const rowH = s / plankRows
    const offs = Array.from({ length: plankRows }, () => rnd())
    const tones = Array.from({ length: plankRows * 3 }, () => rnd())
    return (x, y) => {
      const row = Math.floor(y / rowH)
      const len = s / 1.6
      const xo = (x + offs[row] * s) % s
      const seg = Math.floor(xo / len)
      const tone = tones[(row * 3 + seg) % tones.length]
      const ly = (y % rowH) / rowH
      const g = Math.sin((y * 0.9 + n(x * 0.25, y * 3) * 40) * 0.55) * 0.5 + 0.5
      const fine = grain(x * 2.0, y * 0.25)
      let t = 0.25 + tone * 0.45 + g * 0.18 + (fine - 0.5) * 0.25
      const seam = ly < 0.025 || ly > 0.975 || xo % len < 2 ? 0.55 : 1
      t = Math.min(1, Math.max(0, t))
      const c = mix(light, dark, t)
      return [c[0] * seam, c[1] * seam, c[2] * seam]
    }
  }
}

function herringbone(light: number[], dark: number[]): PixelPainter {
  return (s, rnd) => {
    const grain = fbm(s, rnd, 3, 6)
    const L = s / 4
    const W = L / 4
    return (x, y) => {
      const u = (x + y) / Math.SQRT2
      const v = (x - y) / Math.SQRT2
      const col = Math.floor(u / W)
      const dir = col % 2 === 0
      const along = dir ? v : -v
      const idx = Math.floor((along + col * W) / L)
      const local = (((along + col * W) % L) + L) % L
      const h = Math.abs(Math.sin(idx * 12.9898 + col * 78.233) * 43758.5453) % 1
      const seam = local < 1.5 || ((u % W) + W) % W < 1.2 ? 0.6 : 1
      const g = grain(x, y)
      const c = mix(light, dark, Math.min(1, 0.2 + h * 0.5 + (g - 0.5) * 0.6))
      return [c[0] * seam, c[1] * seam, c[2] * seam]
    }
  }
}

// --- stone -----------------------------------------------------------------------------------------
function marble(base: number[], vein: number[], strength = 1, seed = 3): PixelPainter {
  return (s) => {
    const n = fbm(s, mulberry(seed), 5, 2)
    const m = fbm(s, mulberry(seed + 11), 4, 3)
    return (x, y) => {
      const t = n(x, y) * 7 + ((x + y) / s) * 3
      const v = Math.pow(1 - Math.abs(Math.sin(t * Math.PI)), 12) * strength
      const soft = (m(x, y) - 0.5) * 0.18
      const c = mix(base, vein, Math.min(1, v * 0.85))
      return [c[0] + soft * 255 * 0.3, c[1] + soft * 255 * 0.3, c[2] + soft * 255 * 0.3]
    }
  }
}

function travertine(base: number[], dark: number[]): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 5, 2)
    const pits = noiseField(s, 90, rnd)
    return (x, y) => {
      const band = Math.sin((y / s) * Math.PI * 14 + n(x, y) * 6) * 0.5 + 0.5
      const p = pits(x, y * 0.35) > 0.86 ? 0.75 : 1
      const c = mix(base, dark, band * 0.35 + (n(x, y) - 0.5) * 0.4)
      const j = x % (s / 2) < 2 || y % (s / 4) < 2 ? 0.82 : 1
      return [c[0] * p * j, c[1] * p * j, c[2] * p * j]
    }
  }
}

function stoneFacade(base: number[], seed = 9): PixelPainter {
  return (s) => {
    const n = fbm(s, mulberry(seed), 5, 4)
    const fine = noiseField(s, 128, mulberry(seed + 2))
    return (x, y) => {
      const v = (n(x, y) - 0.5) * 0.16 + (fine(x, y) - 0.5) * 0.08
      const joint = y % (s / 2) < 2 || x % s < 2 ? 0.86 : 1
      return [base[0] * (1 + v) * joint, base[1] * (1 + v) * joint, base[2] * (1 + v) * joint]
    }
  }
}

function concrete(base: number[], seed = 21): PixelPainter {
  return (s) => {
    const n = fbm(s, mulberry(seed), 6, 3)
    const spots = noiseField(s, 160, mulberry(seed + 4))
    return (x, y) => {
      const v = (n(x, y) - 0.5) * 0.22 + (spots(x, y) > 0.9 ? -0.08 : 0)
      return [base[0] * (1 + v), base[1] * (1 + v), base[2] * (1 + v)]
    }
  }
}

function fabric(base: number[], weave = 0.08): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 3, 8)
    return (x, y) => {
      const w = ((x % 4 < 2) !== (y % 4 < 2) ? 1 : -1) * weave
      const v = w + (n(x, y) - 0.5) * 0.12
      return [base[0] * (1 + v), base[1] * (1 + v), base[2] * (1 + v)]
    }
  }
}

// --- rugs ------------------------------------------------------------------------------------------
const RUG_PALETTES = [
  [[205, 192, 170], [150, 128, 100], [92, 78, 64]],
  [[64, 58, 54], [120, 96, 72], [170, 140, 100]],
  [[180, 150, 120], [120, 70, 52], [210, 196, 172]],
]
function rug(kind: number): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 3, 16)
    const [a, b, c] = RUG_PALETTES[kind]
    return (x, y) => {
      const u = x / s
      const v = y / s
      const edge = Math.min(u, v, 1 - u, 1 - v)
      let col: number[] = a
      if (kind === 0) {
        col = edge < 0.06 ? b : edge < 0.07 ? c : a
        const f = n(x * 0.5, y * 0.5)
        if (edge >= 0.07 && f > 0.62) col = mix(a, b, 0.45)
      } else if (kind === 1) {
        const band = Math.floor(v * 14) % 4 === 0
        col = edge < 0.04 ? c : band ? b : a
        if (Math.abs(u - 0.5) < 0.008 && edge > 0.04) col = c
      } else {
        const d = Math.abs(((u * 6) % 1) - 0.5) + Math.abs(((v * 4) % 1) - 0.5)
        col = edge < 0.05 ? b : Math.abs(d - 0.45) < 0.03 ? b : a
      }
      const k = 1 + (n(x, y) - 0.5) * 0.22 + ((x + y) % 3 === 0 ? -0.04 : 0)
      return [col[0] * k, col[1] * k, col[2] * k]
    }
  }
}

// --- exterior --------------------------------------------------------------------------------------
function asphalt(): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 5, 4)
    const g = noiseField(s, 256, rnd)
    return (x, y) => {
      const v = 38 + (n(x, y) - 0.5) * 26 + (g(x, y) - 0.5) * 22
      return [v, v * 0.99, v * 0.97]
    }
  }
}

function pavers(base: number[], cols = 8, rows = 4): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 4, 6)
    const tones = Array.from({ length: cols * rows * 2 }, () => rnd())
    return (x, y) => {
      const rh = s / rows
      const row = Math.floor(y / rh)
      const cw = s / cols
      const xo = (x + (row % 2) * cw * 0.5) % s
      const col = Math.floor(xo / cw)
      const t = tones[(row * cols + col) % tones.length]
      const joint = y % rh < 2 || xo % cw < 2 ? 0.62 : 1
      const k = (0.9 + t * 0.16 + (n(x, y) - 0.5) * 0.12) * joint
      return [base[0] * k, base[1] * k, base[2] * k]
    }
  }
}

function grass(): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 5, 4)
    const g = noiseField(s, 200, rnd)
    return (x, y) => mix([42, 58, 34], [86, 104, 58], n(x, y) * 0.6 + g(x, y) * 0.4)
  }
}

function waterNormal(): PixelPainter {
  return (s, rnd) => {
    const n = fbm(s, rnd, 4, 6)
    const e = 1.5
    return (x, y) => {
      const dx = (n(x + e, y) - n(x - e, y)) * 6
      const dy = (n(x, y + e) - n(x, y - e)) * 6
      return [(dx * 0.5 + 0.5) * 255, (dy * 0.5 + 0.5) * 255, 255]
    }
  }
}

// --- job table -------------------------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
const KINDS: Record<string, (...a: any[]) => PixelPainter> = {
  planks, herringbone, marble, travertine, stoneFacade, concrete, fabric, rug, asphalt, pavers, grass, waterNormal,
}

export interface PaintJob {
  key: string
  size: number
  kind: string
  args: unknown[]
  seed: number
}

/** Flat stand-in colour shown until the painted pixels arrive. */
export function averageColor(kind: string, args: unknown[]): RGB {
  const a = args as number[][]
  switch (kind) {
    case 'planks':
    case 'herringbone':
      return mix(a[0], a[1], 0.45)
    case 'rug':
      return RUG_PALETTES[args[0] as number][0] as RGB
    case 'asphalt':
      return [38, 38, 37]
    case 'grass':
      return [62, 80, 45]
    case 'waterNormal':
      return [128, 128, 255]
    case 'pavers':
      return [a[0][0] * 0.94, a[0][1] * 0.94, a[0][2] * 0.94]
    default:
      return a[0] as RGB
  }
}

/** Paint a job into RGBA bytes. Rows are written bottom-up so the result matches a flipped canvas upload. */
export function paintPixels(job: PaintJob): Uint8Array {
  const s = job.size
  const field = KINDS[job.kind](...job.args)(s, mulberry(job.seed))
  const out = new Uint8Array(s * s * 4)
  for (let y = 0; y < s; y++) {
    let i = (s - 1 - y) * s * 4
    for (let x = 0; x < s; x++, i += 4) {
      const c = field(x, y)
      out[i] = c[0] < 0 ? 0 : c[0] > 255 ? 255 : c[0]
      out[i + 1] = c[1] < 0 ? 0 : c[1] > 255 ? 255 : c[1]
      out[i + 2] = c[2] < 0 ? 0 : c[2] > 255 ? 255 : c[2]
      out[i + 3] = 255
    }
  }
  return out
}
