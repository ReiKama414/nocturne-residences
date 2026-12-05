/// <reference lib="webworker" />
// Off-main-thread atelier: paints procedural textures and builds/merges floor geometry.
import { paintPixels, type PaintJob } from '../lib/paint'
import { buildFloor } from '../scene/buildFloor'
import { floorToWire } from '../lib/floorWire'

type Msg = { id: number; type: 'tex'; job: PaintJob } | { id: number; type: 'floor'; floor: number }

const ctx = self as unknown as DedicatedWorkerGlobalScope

ctx.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data
  try {
    if (m.type === 'tex') {
      const px = paintPixels(m.job)
      ctx.postMessage({ id: m.id, ok: true, result: px }, [px.buffer])
    } else {
      const { wire, transfer } = floorToWire(buildFloor(m.floor))
      ctx.postMessage({ id: m.id, ok: true, result: wire }, transfer)
    }
  } catch (err) {
    ctx.postMessage({ id: m.id, ok: false, error: String(err) })
  }
}
