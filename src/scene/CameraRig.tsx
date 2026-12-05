import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { CameraControls } from '@react-three/drei'
import CameraControlsImpl from 'camera-controls'
import gsap from 'gsap'
import { useStore, type ViewPreset } from '../state/store'
import { floorY, unitById, type Unit } from '../data/building'
import { registry } from './registry'

const ACTION = CameraControlsImpl.ACTION
// portrait screens get a wider lens so the whole tower fits without backing into neighbouring blocks
const baseFov = () => (typeof window !== 'undefined' && window.innerWidth < window.innerHeight ? 46 : 32)
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

interface Pose {
  pos: THREE.Vector3
  target: THREE.Vector3
}

function unitOutward(u: Unit) {
  return v(-u.frame.vx, 0, -u.frame.vz).normalize()
}

export function poseFor(s: ReturnType<typeof useStore.getState>): Pose {
  let target: THREE.Vector3
  let dist: number
  let dir: THREE.Vector3
  const view: ViewPreset = s.view
  if (s.explode) {
    target = v(0, 45, 0)
    dist = 204
    dir = v(96, 60, 112)
  } else if (s.mode === 'unit' && s.unit) {
    const u = unitById(s.unit)!
    const fy = floorY(u.floor)
    target = v((u.rect.x0 + u.rect.x1) / 2, fy + 1.0, (u.rect.z0 + u.rect.z1) / 2)
    const out = unitOutward(u)
    const lateral = v(out.z, 0, -out.x)
    dir = out.clone().multiplyScalar(0.55).add(v(0, 1, 0)).add(lateral.multiplyScalar(0.28 * (target.x >= 0 ? 1 : -1)))
    dist = u.template.w > 20 ? 40 : 27
  } else if (s.mode === 'level' && s.floor !== null) {
    const fy = floorY(s.floor)
    target = v(0, fy + 0.8, 0.8)
    dir = v(20, 40, 36)
    dist = s.floor === 0 || s.floor === 9 ? 46 : 50
  } else if (s.section) {
    target = v(0, 19, 0)
    dist = 98
    dir = v(0.16, 0.04, 1)
  } else {
    target = v(0, 17, 0)
    dist = 100
    dir = v(58, 8, 78)
  }
  // level / unit framing on narrower desktops: step back so the plan fits between the side panels
  if (s.mode === 'level' || s.mode === 'unit') dist *= freeSpace().fit
  // portrait screens: the exploded stack needs extra distance (other framings widen the FOV instead)
  const aspect = typeof window !== 'undefined' ? window.innerWidth / window.innerHeight : 1.7
  if (aspect < 1 && s.explode) dist *= Math.min(1.75, Math.pow(1 / aspect, 0.72))
  if (view === 'iso') dir = s.mode === 'overview' ? v(1, 0.82, 1) : v(1, 1.25, 1)
  if (view === 'front') dir = v(0, s.mode === 'overview' ? 0.06 : 0.45, 1)
  if (view === 'top') dir = v(0.0001, 1, 0.0006)
  if (view === 'top' && s.mode === 'overview') {
    target = v(0, 10, 0)
    dist = 150
  }
  if (view === 'front' && s.mode === 'overview') target = v(0, 19, 0)
  dir.normalize()
  return { pos: target.clone().add(dir.multiplyScalar(dist)), target }
}

/**
 * The screen space left between the level/unit panel (left) and the floor selector (right), mirroring
 * the CSS widths in global.css. `fit` is the camera distance factor that keeps a level plan the same
 * size relative to that space as on the 1600×900 reference layout; `center` is the space's horizontal
 * centre relative to the screen centre, in px. Landscape phones use a left column instead.
 */
export function freeSpace(w = typeof window !== 'undefined' ? window.innerWidth : 1600, h = typeof window !== 'undefined' ? window.innerHeight : 900) {
  if (w <= 900) {
    if (h <= 500) {
      const col = Math.min(w * 0.44, 360) + 16
      const free = w - col
      return { fit: Math.min(1.6, Math.max(1, (0.62 * h) / Math.max(1, free * 0.5))), center: col / 2, landscapePhone: true }
    }
    return { fit: 1, center: 0, landscapePhone: false }
  }
  const pad = Math.min(44, Math.max(18, w * 0.026))
  const narrow = w <= 1240
  const left = pad + (narrow ? 330 : 392) + 24
  const right = pad + (narrow ? 236 : 272) + 24
  const free = Math.max(1, w - left - right)
  const fit = Math.min(2.2, Math.max(1, (0.894 * h) / free))
  return { fit, center: (left + (w - right)) / 2 - w / 2, landscapePhone: false }
}

function interiorEye(u: Unit, roomId: string): Pose {
  const room = u.template.rooms.find((r) => r.id === roomId) ?? u.template.rooms[0]
  const [u0, u1, v0, v1] = room.r
  const fy = floorY(u.floor)
  const f = u.frame
  const world = (pu: number, pv: number) => v(f.ox + pu * f.ux + pv * f.vx, 0, f.oz + pu * f.uz + pv * f.vz)
  const D = v1 - v0
  const W = u1 - u0
  // stand near the inner side of the room, look toward the facade/view
  const eyeP = world(u0 + W * 0.62, v0 + D * 0.82)
  const lookP = world(u0 + W * 0.42, v0 + (v0 < 0.01 ? 0 : D * 0.1))
  const eye = v(eyeP.x, fy + 1.58, eyeP.z)
  const look = v(lookP.x, fy + 1.35, lookP.z)
  const dir = look.clone().sub(eye).normalize()
  return { pos: eye, target: eye.clone().add(dir.multiplyScalar(0.05)) }
}

export function CameraRig() {
  const ref = useRef<CameraControlsImpl>(null!)
  const { camera, size, gl } = useThree()
  const persp = camera as THREE.PerspectiveCamera
  const offset = useRef({ x: 0, y: 0 })
  const fov = useRef({ v: baseFov() })
  const tourT = useRef(0)

  // configure + intro
  useEffect(() => {
    const c = ref.current
    c.smoothTime = 0.75
    c.draggingSmoothTime = 0.12
    c.minDistance = 6
    c.maxDistance = 460
    c.maxPolarAngle = Math.PI * 0.485
    c.dollyToCursor = true
    c.setLookAt(210, 150, 300, 0, 8, 0, false)
    const stop = () => {
      if (useStore.getState().tour) useStore.getState().setTour(false)
    }
    c.addEventListener('controlstart', stop)
    return () => c.removeEventListener('controlstart', stop)
  }, [])

  // intro choreography once the building is ready
  const phase = useStore((s) => s.phase)
  useEffect(() => {
    if (phase !== 'intro') return
    const c = ref.current
    const from = { px: 210, py: 150, pz: 300, tx: 0, ty: 8, tz: 0 }
    const hero = poseFor(useStore.getState())
    const mid = { px: 150, py: 46, pz: 150 }
    const o = { t: 0 }
    const curve = new THREE.CatmullRomCurve3([v(from.px, from.py, from.pz), v(mid.px, mid.py, mid.pz), hero.pos.clone()])
    const tgt0 = v(from.tx, from.ty, from.tz)
    const tw = gsap.to(o, {
      t: 1,
      duration: 4.6,
      ease: 'power3.inOut',
      onUpdate: () => {
        const p = curve.getPoint(o.t)
        const t = tgt0.clone().lerp(hero.target, o.t)
        c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, false)
      },
      onComplete: () => settle(),
    })
    // the fly-in is skippable: any pointer, wheel or touch input hands control to the user at once
    function settle() {
      if (useStore.getState().phase === 'ready') return
      tw.kill()
      el.removeEventListener('pointerdown', skip)
      el.removeEventListener('wheel', skip)
      useStore.getState().setPhase('ready')
      // state may have changed during the intro (e.g. a floor was picked early): settle into it
      const s = useStore.getState()
      if (s.mode !== 'interior' && (s.explode || s.section || s.mode !== 'overview' || s.view !== 'free')) {
        const p = poseFor(s)
        c.setLookAt(p.pos.x, p.pos.y, p.pos.z, p.target.x, p.target.y, p.target.z, true)
      }
    }
    const skip = () => {
      if (o.t > 0.85) return // nearly there: let it land
      const p = poseFor(useStore.getState())
      settle()
      c.setLookAt(p.pos.x, p.pos.y, p.pos.z, p.target.x, p.target.y, p.target.z, true)
    }
    const el = gl.domElement
    el.addEventListener('pointerdown', skip)
    el.addEventListener('wheel', skip, { passive: true })
    return () => {
      tw.kill()
      el.removeEventListener('pointerdown', skip)
      el.removeEventListener('wheel', skip)
    }
  }, [phase, gl])

  // react to state changes
  useEffect(() => {
    let prev = useStore.getState()
    return useStore.subscribe((s) => {
      const c = ref.current
      const changed =
        s.mode !== prev.mode || s.floor !== prev.floor || s.unit !== prev.unit || s.view !== prev.view || s.explode !== prev.explode ||
        s.section !== prev.section || s.resetTick !== prev.resetTick || s.room !== prev.room
      if (s.zoomTick.n !== prev.zoomTick.n) c.dolly(s.zoomTick.dir * c.distance * 0.22, true)
      const enteringInterior = s.mode === 'interior' && prev.mode !== 'interior'
      const leavingInterior = s.mode !== 'interior' && prev.mode === 'interior'
      prev = s
      if (s.phase !== 'ready' || !changed) return
      if (s.mode === 'interior' && s.unit) {
        const u = unitById(s.unit)!
        const pose = interiorEye(u, s.room ?? 'living')
        if (enteringInterior) {
          c.minDistance = 0
          c.maxDistance = 0.5
          c.maxPolarAngle = Math.PI * 0.68
          c.minPolarAngle = Math.PI * 0.3
          c.smoothTime = 1.0
          c.mouseButtons.wheel = ACTION.ZOOM
          c.mouseButtons.right = ACTION.NONE
          c.mouseButtons.middle = ACTION.NONE
          c.touches.two = ACTION.TOUCH_ZOOM
          c.touches.three = ACTION.NONE
          c.minZoom = 0.8
          c.maxZoom = 2.2
          c.azimuthRotateSpeed = -0.45
          c.polarRotateSpeed = -0.45
          gsap.to(fov.current, { v: 64, duration: 1.4, ease: 'power2.inOut' })
        }
        c.setLookAt(pose.pos.x, pose.pos.y, pose.pos.z, pose.target.x, pose.target.y, pose.target.z, true)
        return
      }
      if (leavingInterior) {
        c.minDistance = 6
        c.maxDistance = 460
        c.minPolarAngle = 0
        c.maxPolarAngle = Math.PI * 0.485
        c.mouseButtons.wheel = ACTION.DOLLY
        c.mouseButtons.right = ACTION.TRUCK
        c.mouseButtons.middle = ACTION.DOLLY
        c.touches.two = ACTION.TOUCH_DOLLY_TRUCK
        c.azimuthRotateSpeed = 1
        c.polarRotateSpeed = 1
        c.zoomTo(1, true)
        gsap.to(fov.current, { v: baseFov(), duration: 1.2, ease: 'power2.inOut' })
      }
      c.smoothTime = 0.75
      c.maxPolarAngle = s.view === 'top' ? Math.PI * 0.485 : Math.PI * 0.485
      const pose = poseFor(s)
      c.setLookAt(pose.pos.x, pose.pos.y, pose.pos.z, pose.target.x, pose.target.y, pose.target.z, true)
    })
  }, [])

  useFrame((st, dt) => {
    const s = useStore.getState()
    const c = ref.current
    // fov + near plane
    if (s.mode !== 'interior' && !gsap.isTweening(fov.current) && fov.current.v !== baseFov()) fov.current.v = baseFov() // orientation change
    if (Math.abs(persp.fov - fov.current.v) > 0.01) {
      persp.fov = fov.current.v
      persp.near = fov.current.v > baseFov() + 8 ? 0.05 : 0.5
      persp.updateProjectionMatrix()
    }
    // auto tour: slow orbit + floor highlight cycle
    if (s.tour && s.phase === 'ready') {
      c.rotate(dt * 0.085, Math.sin(st.clock.elapsedTime * 0.25) * dt * 0.02, false)
      tourT.current += dt
      const k = Math.floor(tourT.current / 2.2) % 12
      registry.tourFloor = k >= 1 && k <= 8 ? 9 - k : null
    } else {
      registry.tourFloor = null
      tourT.current = 0
    }
    registry.azimuth = c.azimuthAngle
    // view offset: keep the model centred in the space the UI leaves free
    const desktop = size.width >= 900
    let tx = 0
    let ty = 0
    const space = freeSpace(size.width, size.height)
    if (desktop) {
      if (s.mode === 'overview' && !s.explode) tx = size.width * (s.section ? 0.04 : 0.1)
      // centre of the free space, plus a small composition bias (1600×900 reference) that keeps every
      // unit pin clear of both panels; it fades out faster than the plan shrinks on narrow layouts
      else if (s.mode === 'level' || s.mode === 'unit') tx = space.center + (60 * (size.height / 900)) / (space.fit * space.fit)
      else if (s.explode) tx = size.width * 0.02
    } else if (space.landscapePhone) {
      // info column on the left, floor strip + toolbar along the bottom
      if (s.mode === 'unit' || s.mode === 'level') tx = space.center
      if (s.mode !== 'interior') ty = size.height * 0.1
    } else {
      if (s.mode === 'unit' || s.mode === 'level') ty = size.height * 0.16
      else if (s.mode === 'overview') ty = size.height * 0.06
    }
    offset.current.x += (tx - offset.current.x) * Math.min(1, dt * 3.2)
    offset.current.y += (ty - offset.current.y) * Math.min(1, dt * 3.2)
    persp.setViewOffset(size.width, size.height, -offset.current.x, offset.current.y, size.width, size.height)
  })

  return <CameraControls ref={ref} makeDefault />
}
