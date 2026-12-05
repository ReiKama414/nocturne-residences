import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { easing } from 'maath'
import {
  FLOOR_COUNT, PH_SETBACK_Z, UNITS, WALL_H, X_MAX, X_MIN, Z_MAX, Z_MIN, floorHeight, floorY, unitsOnFloor, STATUS_LABEL, FLOOR_META, floorLabel,
} from '../data/building'
import { FloorMaterials, sectionPlane } from '../lib/materials'
import { buildFloor, type FloorBuild } from './buildFloor'
import { floorWire } from '../lib/atelier'
import { floorFromWire } from '../lib/floorWire'
import { usePrecompiled } from './precompile'
import { createEdgeMaterial } from './highlight'
import { useStore } from '../state/store'
import { registry } from './registry'

interface FloorData {
  i: number
  build: FloorBuild
  mats: FloorMaterials
}

const EXPLODE_GAP = 5.6
// LOD: small furniture is drawn only when the camera is within this range of the floor (with hysteresis).
// At the overview distance a 0.4 m object spans under two pixels; it is shown again well before it would.
const LOD = { fine: [125, 145], micro: [62, 75] } as const
const SECTION_Z = 4.9

function Floor({ data }: { data: FloorData }) {
  const group = useRef<THREE.Group>(null!)
  const ceil = useRef<THREE.Group>(null!)
  const fine = useRef<THREE.Group>(null!)
  const micro = useRef<THREE.Group>(null!)
  const state = useRef({ offset: 0, fade: 0 })
  const base = floorY(data.i)

  useEffect(() => {
    registry.floorGroups[data.i] = group.current
    registry.floorLights[data.i] = data.build.lights
  }, [data])

  useFrame(({ camera }, dt) => {
    const s = useStore.getState()
    const i = data.i
    let offset = 0
    let fade = 0
    let ceiling = true
    if (s.explode) offset = i * EXPLODE_GAP
    if ((s.mode === 'level' || s.mode === 'unit') && s.floor !== null) {
      if (i > s.floor) {
        fade = 1
        offset = 2.5 + (i - s.floor) * 0.8
      }
      if (i === s.floor) ceiling = false
    }
    const st = state.current
    const before = st.offset + st.fade * 7
    easing.damp(st, 'offset', offset, fade > st.fade ? 0.35 : 0.3, dt)
    easing.damp(st, 'fade', fade, fade > st.fade ? 0.32 : 0.28, dt)
    if (Math.abs(st.fade - fade) < 0.002) st.fade = fade
    group.current.position.y = base + st.offset
    registry.floorOffsets[i] = st.offset
    data.mats.fade.value = st.fade
    group.current.visible = st.fade < 0.995
    const ceilOn = ceiling && st.fade < 0.02 && !s.explode && !s.section
    if (Math.abs(st.offset + st.fade * 7 - before) > 1e-4 || ceil.current.visible !== ceilOn) registry.shadowDirty = true
    ceil.current.visible = ceilOn
    const dy = camera.position.y - (base + st.offset + 1.5)
    const dist = Math.sqrt(camera.position.x ** 2 + dy * dy + camera.position.z ** 2)
    const k = registry.lodScale
    for (const [g, [show, hide]] of [[fine.current, LOD.fine], [micro.current, LOD.micro]] as const) {
      const on = g.visible ? dist < hide * k : dist < show * k
      if (on !== g.visible) {
        g.visible = on
        registry.shadowDirty = true
      }
    }
  })

  return (
    <group ref={group} position={[0, base, 0]}>
      {data.build.main.map(({ key, geometry }) => (
        <mesh
          key={key}
          geometry={geometry}
          material={data.mats.get(key)}
          castShadow={data.mats.castsShadow(key)}
          receiveShadow={!data.mats.isTransparent(key)}
          customDepthMaterial={data.mats.depth}
          renderOrder={data.mats.isTransparent(key) ? 2 : 0}
        />
      ))}
      <group ref={fine}>
        {data.build.fine.map(({ key, geometry }) => (
          <mesh
            key={key}
            geometry={geometry}
            material={data.mats.get(key)}
            castShadow={data.mats.castsShadow(key)}
            receiveShadow={!data.mats.isTransparent(key)}
            customDepthMaterial={data.mats.depth}
            renderOrder={data.mats.isTransparent(key) ? 2 : 0}
          />
        ))}
      </group>
      <group ref={micro}>
        {data.build.micro.map(({ key, geometry }) => (
          <mesh
            key={key}
            geometry={geometry}
            material={data.mats.get(key)}
            castShadow={data.mats.castsShadow(key)}
            receiveShadow={!data.mats.isTransparent(key)}
            customDepthMaterial={data.mats.depth}
            renderOrder={data.mats.isTransparent(key) ? 2 : 0}
          />
        ))}
      </group>
      <group ref={ceil}>
        {data.build.ceiling.map(({ key, geometry }) => (
          <mesh key={key} geometry={geometry} material={data.mats.get(key)} receiveShadow castShadow={false} />
        ))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------
function FloorHits() {
  const mode = useStore((s) => s.mode)
  const floor = useStore((s) => s.floor)
  const explode = useStore((s) => s.explode)
  const phase = useStore((s) => s.phase)
  const setHoverFloor = useStore((s) => s.setHoverFloor)
  const selectFloor = useStore((s) => s.selectFloor)
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    refs.current.forEach((m, i) => {
      if (m) m.position.y = floorY(i) + (registry.floorOffsets[i] ?? 0) + floorHeight(i) / 2 - 0.3
    })
  })
  if (mode === 'interior' || phase !== 'ready') return null
  return (
    <group>
      {Array.from({ length: FLOOR_COUNT }, (_, i) => {
        const active = mode === 'overview' || explode || ((mode === 'level' || mode === 'unit') && floor !== null && i < floor)
        if (!active) return null
        return (
          <mesh
            key={i}
            ref={(m) => (refs.current[i] = m)}
            position={[0, floorY(i) + floorHeight(i) / 2, 0.8]}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation()
              setHoverFloor(i)
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              setHoverFloor(null)
              document.body.style.cursor = ''
            }}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation()
              if (e.delta > 6) return
              setHoverFloor(null)
              document.body.style.cursor = ''
              selectFloor(i)
            }}
          >
            <boxGeometry args={[X_MAX - X_MIN + 1.4, floorHeight(i) - 0.05, Z_MAX - Z_MIN + 3.4]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        )
      })}
    </group>
  )
}

function UnitHits() {
  const mode = useStore((s) => s.mode)
  const floor = useStore((s) => s.floor)
  const setHoverUnit = useStore((s) => s.setHoverUnit)
  const selectUnit = useStore((s) => s.selectUnit)
  if ((mode !== 'level' && mode !== 'unit') || floor === null || floor === 0 || floor === 9) return null
  return (
    <group>
      {unitsOnFloor(floor).map((u) => (
        <mesh
          key={u.id}
          position={[(u.rect.x0 + u.rect.x1) / 2, floorY(floor) + WALL_H / 2, (u.rect.z0 + u.rect.z1) / 2]}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation()
            setHoverUnit(u.id)
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            setHoverUnit(null)
            document.body.style.cursor = ''
          }}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation()
            if (e.delta > 6) return
            selectUnit(u.id)
          }}
        >
          <boxGeometry args={[u.rect.x1 - u.rect.x0 - 0.1, WALL_H, u.rect.z1 - u.rect.z0 - 0.1]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------
function FloorGlow() {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useMemo(() => {
    const m = createEdgeMaterial(new THREE.Color('#f0cf93'))
    m.uniforms.uFill.value = 0.2
    m.uniforms.uLine.value = 0.14
    return m
  }, [])
  const cur = useRef(0)
  useFrame((st, dt) => {
    const s = useStore.getState()
    const f = s.hoverFloor ?? registry.tourFloor
    const show = f !== null && s.mode !== 'interior' && (s.mode === 'overview' || s.explode || (s.floor !== null && f < s.floor))
    if (f !== null && show) {
      cur.current = f
      const h = floorHeight(f)
      const zMax = f === 8 ? PH_SETBACK_Z : Z_MAX
      mesh.current.scale.set(X_MAX - X_MIN + 1.6, h + 0.1, zMax - Z_MIN + (f >= 1 && f <= 7 ? 3.3 : 1.6))
      mesh.current.position.set(0, floorY(f) + (registry.floorOffsets[f] ?? 0) + h / 2 - 0.36, (zMax + (f >= 1 && f <= 7 ? 1.75 : 0.6) + Z_MIN - 0.4) / 2)
      mat.uniforms.uSize.value.copy(mesh.current.scale)
    }
    mat.uniforms.uTime.value = st.clock.elapsedTime
    easing.damp(mat.uniforms.uOpacity, 'value', show ? 1 : 0, 0.12, dt)
    mesh.current.visible = mat.uniforms.uOpacity.value > 0.01
  })
  return (
    <mesh ref={mesh} material={mat} renderOrder={10}>
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  )
}

function UnitGlow({ which }: { which: 'hover' | 'selected' }) {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useMemo(() => {
    const m = createEdgeMaterial(new THREE.Color(which === 'selected' ? '#f3d6a0' : '#d9bd8c'))
    m.uniforms.uFill.value = which === 'selected' ? 0.1 : 0.07
    return m
  }, [which])
  useFrame((st, dt) => {
    const s = useStore.getState()
    const id = which === 'hover' ? (s.hoverUnit !== s.unit ? s.hoverUnit : null) : s.unit
    const u = id ? UNITS.find((x) => x.id === id) : null
    const show = !!u && (s.mode === 'level' || s.mode === 'unit')
    if (u) {
      mesh.current.scale.set(u.rect.x1 - u.rect.x0 + 0.06, WALL_H + 0.25, u.rect.z1 - u.rect.z0 + 0.06)
      mesh.current.position.set((u.rect.x0 + u.rect.x1) / 2, floorY(u.floor) + (WALL_H + 0.25) / 2 - 0.02, (u.rect.z0 + u.rect.z1) / 2)
      mat.uniforms.uSize.value.copy(mesh.current.scale)
    }
    mat.uniforms.uTime.value = st.clock.elapsedTime
    easing.damp(mat.uniforms.uOpacity, 'value', show ? (which === 'selected' ? 1.2 : 0.8) : 0, 0.12, dt)
    mesh.current.visible = mat.uniforms.uOpacity.value > 0.01
  })
  return (
    <mesh ref={mesh} material={mat} renderOrder={11}>
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  )
}

function UnitPins() {
  const mode = useStore((s) => s.mode)
  const floor = useStore((s) => s.floor)
  const unit = useStore((s) => s.unit)
  const hoverUnit = useStore((s) => s.hoverUnit)
  const selectUnit = useStore((s) => s.selectUnit)
  const setHoverUnit = useStore((s) => s.setHoverUnit)
  const [show, setShow] = useState(false)
  useEffect(() => {
    setShow(false)
    if ((mode === 'level' || mode === 'unit') && floor !== null && floor >= 1 && floor <= 8) {
      const t = setTimeout(() => setShow(true), 650)
      return () => clearTimeout(t)
    }
  }, [mode, floor])
  if (!show || floor === null) return null
  return (
    <group>
      {unitsOnFloor(floor).map((u) => {
        const cx = (u.rect.x0 + u.rect.x1) / 2
        const cz = (u.rect.z0 + u.rect.z1) / 2
        const active = unit === u.id
        return (
          <Html key={u.id} position={[cx, floorY(floor) + WALL_H + 0.6, cz]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'auto' }}>
            <button
              className={`pin ${active ? 'is-active' : ''} ${hoverUnit === u.id ? 'is-hover' : ''} st-${u.status}`}
              onClick={() => selectUnit(u.id)}
              onPointerEnter={() => setHoverUnit(u.id)}
              onPointerLeave={() => setHoverUnit(null)}
              aria-label={`${u.id} ${u.template.name} ${STATUS_LABEL[u.status]}`}
            >
              <span className="pin-dot" />
              <span className="pin-code">{u.id}</span>
              <span className="pin-name">{u.template.name}</span>
            </button>
          </Html>
        )
      })}
    </group>
  )
}

// Vertical section: animates the shared clipping plane and draws a faint champagne cut-plane.
function SectionCut() {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useMemo(() => {
    const m = createEdgeMaterial(new THREE.Color('#e9cf9c'))
    m.uniforms.uFill.value = 0.035
    return m
  }, [])
  const st = useRef({ c: 13 })
  useFrame((state, dt) => {
    const s = useStore.getState()
    const on = s.section && s.mode !== 'interior'
    easing.damp(st.current, 'c', on ? SECTION_Z : 13, 0.45, dt)
    const c = st.current.c
    const constant = !on && c > 12.8 ? 1000 : c
    if (constant !== sectionPlane.constant) registry.shadowDirty = true
    sectionPlane.constant = constant
    const h = 44
    mesh.current.scale.set(X_MAX - X_MIN + 2, h, 0.05)
    mesh.current.position.set(0, h / 2 - 0.5, c + 0.02)
    mat.uniforms.uSize.value.copy(mesh.current.scale)
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uOpacity.value = on ? Math.min(1, (13 - c) / 4) * 0.55 : Math.max(0, (13 - c) / 8) * 0.55
    mesh.current.visible = mat.uniforms.uOpacity.value > 0.01
  })
  return (
    <mesh ref={mesh} material={mat} renderOrder={9}>
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  )
}

// Exploded axonometric: a hairline leader + caption per level, clickable to open that level.
function ExplodeLabels() {
  const explode = useStore((s) => s.explode)
  const selectFloor = useStore((s) => s.selectFloor)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!explode) return setShow(false)
    const t = setTimeout(() => setShow(true), 900)
    return () => clearTimeout(t)
  }, [explode])
  if (!show) return null
  return (
    <group>
      {FLOOR_META.map((m) => (
        <Html
          key={m.i}
          position={[X_MIN - 4.5, floorY(m.i) + m.i * EXPLODE_GAP + floorHeight(m.i) * 0.45, Z_MAX - 1]}
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'auto' }}
        >
          <button className="xlabel" style={{ animationDelay: `${(9 - m.i) * 45}ms` }} onClick={() => selectFloor(m.i)}>
            <span className="xlabel-line" />
            <span className="xlabel-code">{floorLabel(m.i)}</span>
            <span className="xlabel-name">{m.name}<em>{m.en}</em></span>
          </button>
        </Html>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------
export function Building() {
  const [floors, setFloors] = useState<FloorData[]>([])
  const setPhase = useStore((s) => s.setPhase)
  useEffect(() => {
    let cancelled = false
    let done = 0
    const report = () => {
      registry.progress = ++done / FLOOR_COUNT
      window.dispatchEvent(new CustomEvent('nocturne:progress', { detail: registry.progress }))
    }
    // floors are generated in parallel on the atelier workers; main-thread build is the fallback
    const one = (i: number): Promise<FloorData> =>
      floorWire(i)
        .then(floorFromWire)
        .catch(() => buildFloor(i))
        .then((build) => {
          report()
          return { i, build, mats: new FloorMaterials() }
        })
    Promise.all(Array.from({ length: FLOOR_COUNT }, (_, i) => one(i))).then((out) => {
      if (!cancelled) setFloors(out)
    })
    return () => {
      cancelled = true
    }
  }, [])
  // floors stay hidden until their shader programs have linked off the main thread
  const { ref: root, compiled } = usePrecompiled(floors.length === FLOOR_COUNT)
  useEffect(() => {
    if (compiled) {
      const t = setTimeout(() => setPhase('intro'), 120)
      return () => clearTimeout(t)
    }
  }, [compiled, setPhase])
  return (
    <group ref={root} visible={compiled}>
      {floors.map((f) => (
        <Floor key={f.i} data={f} />
      ))}
      {floors.length === FLOOR_COUNT && (
        <>
          <FloorHits />
          <UnitHits />
          <FloorGlow />
          <UnitGlow which="hover" />
          <UnitGlow which="selected" />
          <UnitPins />
          <SectionCut />
          <ExplodeLabels />
        </>
      )}
    </group>
  )
}
