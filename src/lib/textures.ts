import * as THREE from 'three'
import { mulberry, averageColor, paintPixels, type PaintJob } from './paint'

export { mulberry }

// Procedural texture atelier: every surface texture is painted at runtime. No external images.
// Pixel-noise textures are painted off the main thread (see ./atelier.ts); each one starts as a flat
// stand-in of its average colour and is filled in when its pixels arrive. Canvas-drawn textures
// (art, glow) are cheap and stay on the main thread.

type Painter = (ctx: CanvasRenderingContext2D, s: number, rnd: () => number) => void
type Scheduler = (job: PaintJob) => Promise<Uint8Array>

const cache = new Map<string, THREE.Texture>()
let scheduler: Scheduler | null = null
let pending = 0
const settleListeners = new Set<() => void>()

/** Route pixel painting to a worker pool. Without one, textures are painted synchronously. */
export function setPaintScheduler(fn: Scheduler | null) {
  scheduler = fn
}
/** Number of textures still being painted off-thread. */
export const texturesPending = () => pending
export function onTexturesSettled(fn: () => void) {
  if (pending === 0) fn()
  else settleListeners.add(fn)
}

function finish(t: THREE.DataTexture, size: number, data: Uint8Array) {
  t.image = { data, width: size, height: size }
  t.needsUpdate = true
}

function pixelTexture(key: string, size: number, kind: string, args: unknown[], opts: { srgb?: boolean; repeat?: boolean } = {}) {
  const hit = cache.get(key)
  if (hit) return hit
  const job: PaintJob = { key, size, kind, args, seed: key.length * 977 }
  const [r, g, b] = averageColor(kind, args)
  const data = new Uint8Array(size * size * 4)
  const px = new Uint32Array(data.buffer)
  px.fill((255 << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) // little-endian RGBA
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace
  if (opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  cache.set(key, t)
  if (scheduler) {
    pending++
    scheduler(job)
      .then((px) => finish(t, size, px))
      .catch(() => finish(t, size, paintPixels(job)))
      .finally(() => {
        if (--pending === 0) {
          settleListeners.forEach((f) => f())
          settleListeners.clear()
        }
      })
  } else finish(t, size, paintPixels(job))
  return t
}

function make(key: string, size: number, paint: Painter, opts: { srgb?: boolean; repeat?: boolean; seed?: number } = {}) {
  const hit = cache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  paint(ctx, size, mulberry(opts.seed ?? key.length * 977))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace
  if (opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.needsUpdate = true
  cache.set(key, t)
  return t
}

// --- art --------------------------------------------------------------------------------------------
function art(kind: number): Painter {
  return (ctx, s, rnd) => {
    const bgs = ['#e9e1d3', '#2b2622', '#d8c7ad', '#1d2430', '#efe9df', '#c9b79a']
    ctx.fillStyle = bgs[kind % bgs.length]
    ctx.fillRect(0, 0, s, s)
    const inks = [
      ['#1f1b18', '#b2875a', '#7b8a7a'],
      ['#c9a46c', '#8a6b4a', '#e8dcc8'],
      ['#3a2f28', '#a25a3c', '#f1e8da'],
      ['#c6a26a', '#5d6b7a', '#e9e3d8'],
      ['#2a2622', '#9c7a52', '#5f6f62'],
      ['#f3ede2', '#33302c', '#8d4b37'],
    ][kind % 6]
    if (kind % 3 === 0) {
      // soft rothko fields
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = inks[i]
        ctx.globalAlpha = 0.85
        ctx.filter = 'blur(6px)'
        ctx.fillRect(s * 0.1, s * (0.08 + i * 0.3), s * 0.8, s * 0.24)
      }
    } else if (kind % 3 === 1) {
      // arcs & circles
      ctx.lineCap = 'round'
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = inks[i % 3]
        ctx.lineWidth = s * (0.02 + rnd() * 0.05)
        ctx.globalAlpha = 0.9
        ctx.beginPath()
        ctx.arc(s * (0.3 + rnd() * 0.4), s * (0.3 + rnd() * 0.4), s * (0.12 + rnd() * 0.3), rnd() * 6, rnd() * 6 + 2.5)
        ctx.stroke()
      }
      ctx.fillStyle = inks[1]
      ctx.beginPath()
      ctx.arc(s * 0.66, s * 0.36, s * 0.11, 0, Math.PI * 2)
      ctx.fill()
    } else {
      // gestural brush strokes
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = inks[i % 3]
        ctx.globalAlpha = 0.35 + rnd() * 0.5
        ctx.lineWidth = s * (0.01 + rnd() * 0.04)
        ctx.beginPath()
        const x = rnd() * s
        const y = rnd() * s
        ctx.moveTo(x, y)
        ctx.bezierCurveTo(x + rnd() * 200 - 100, y + rnd() * 200 - 100, x + rnd() * 300 - 150, y + rnd() * 120, x + rnd() * 260 - 130, y + rnd() * 260 - 130)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    ctx.filter = 'none'
  }
}

export const T = {
  oak: () => pixelTexture('oak', 1024, 'planks', [[206, 170, 128], [150, 108, 70], 8, 5]),
  walnut: () => pixelTexture('walnut', 1024, 'planks', [[120, 82, 56], [62, 40, 28], 8, 6]),
  ash: () => pixelTexture('ash', 1024, 'herringbone', [[214, 196, 168], [160, 136, 104]]),
  oakFurn: () => pixelTexture('oakFurn', 512, 'planks', [[196, 160, 118], [146, 108, 72], 3, 8]),
  walnutFurn: () => pixelTexture('walnutFurn', 512, 'planks', [[112, 76, 52], [58, 38, 26], 3, 9]),
  marbleW: () => pixelTexture('marbleW', 1024, 'marble', [[232, 228, 220], [140, 134, 128], 1, 3]),
  marbleB: () => pixelTexture('marbleB', 1024, 'marble', [[30, 29, 29], [170, 150, 120], 0.9, 4]),
  travertine: () => pixelTexture('travertine', 1024, 'travertine', [[214, 196, 168], [176, 152, 118]]),
  limestone: () => pixelTexture('limestone', 1024, 'stoneFacade', [[212, 200, 180], 9]),
  granite: () => pixelTexture('granite', 512, 'concrete', [[58, 54, 50], 31]),
  concrete: () => pixelTexture('concrete', 512, 'concrete', [[150, 146, 140], 21]),
  plaster: () => pixelTexture('plaster', 512, 'concrete', [[236, 230, 220], 12]),
  fabric: (base: number[], key: string) => pixelTexture('fab' + key, 256, 'fabric', [base]),
  rug: (k: number) => pixelTexture('rug' + k, 512, 'rug', [k], { repeat: false }),
  art: (k: number) => make('art' + k, 512, art(k), { repeat: false, seed: 100 + k }),
  asphalt: () => pixelTexture('asphalt', 1024, 'asphalt', []),
  pavers: () => pixelTexture('pavers', 512, 'pavers', [[168, 160, 148]]),
  paversDark: () => pixelTexture('paversDark', 512, 'pavers', [[108, 102, 96], 4, 4]),
  grass: () => pixelTexture('grass', 512, 'grass', []),
  deck: () => pixelTexture('deck', 512, 'planks', [[150, 108, 72], [96, 64, 40], 10, 44]),
  glow: () =>
    make(
      'glow',
      256,
      (ctx, s) => {
        const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
        g.addColorStop(0.6, 'rgba(255,255,255,0.14)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, s, s)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, s, s)
      },
      { repeat: false, srgb: false },
    ),
  waterNormal: () => pixelTexture('waterN', 512, 'waterNormal', [], { srgb: false }),
}
