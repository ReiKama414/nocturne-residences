import type { PaintJob } from './paint'
import type { WireFloor } from './floorWire'

// A small pool of atelier workers. Floors and textures are queued to whichever worker is least busy.
// If workers cannot start (very old browsers, strict CSP), callers fall back to main-thread work.
// This module has no runtime dependency on three, so it ships in the small entry chunk: floor geometry
// starts building on the workers while the 3D chunk is still downloading.

type Job = { type: 'tex'; job: PaintJob } | { type: 'floor'; floor: number }
interface Slot {
  w: Worker
  busy: number
}

let slots: Slot[] | null = null
let seq = 0
const waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>()

function start(): Slot[] | null {
  if (slots) return slots
  if (typeof Worker === 'undefined') return null
  try {
    const n = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))
    slots = Array.from({ length: n }, () => {
      const w = new Worker(new URL('../workers/atelier.worker.ts', import.meta.url), { type: 'module' })
      const slot: Slot = { w, busy: 0 }
      w.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
        slot.busy--
        const p = waiting.get(e.data.id)
        waiting.delete(e.data.id)
        if (!p) return
        if (e.data.ok) p.resolve(e.data.result)
        else p.reject(new Error(e.data.error))
      }
      w.onerror = () => {
        // a worker that fails to load rejects everything it was given; callers fall back
        for (const [id, p] of waiting) {
          waiting.delete(id)
          p.reject(new Error('atelier worker failed'))
        }
      }
      return slot
    })
    return slots
  } catch {
    return null
  }
}

function run<T>(job: Job): Promise<T> {
  const pool = start()
  if (!pool) return Promise.reject(new Error('no workers'))
  const slot = pool.reduce((a, b) => (b.busy < a.busy ? b : a))
  const id = ++seq
  slot.busy++
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (v: unknown) => void, reject })
    slot.w.postMessage({ id, ...job })
  })
}

const floors = new Map<number, Promise<WireFloor>>()

/** Raw floor geometry from the workers. Requests are cached, so an early prefetch is reused. */
export function floorWire(floor: number): Promise<WireFloor> {
  let p = floors.get(floor)
  if (!p) floors.set(floor, (p = run<WireFloor>({ type: 'floor', floor })))
  return p
}

/** Queue every floor at startup, before the 3D chunk has arrived. */
export function prefetchFloors(count: number) {
  if (!start()) return
  for (let i = 0; i < count; i++) floorWire(i).catch(() => floors.delete(i))
}

/** Paint a procedural texture on the pool, or null when workers are unavailable. */
export function paintScheduler(): ((job: PaintJob) => Promise<Uint8Array>) | null {
  return start() ? (job) => run<Uint8Array>({ type: 'tex', job }) : null
}
