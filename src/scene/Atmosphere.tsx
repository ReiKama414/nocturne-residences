import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { easing } from 'maath'
import { useStore } from '../state/store'
import { applyGlow, glowLevels } from '../lib/materials'
import { cityUniforms } from './City'
import { registry } from './registry'
import { floorY, unitById } from '../data/building'

// Keyframes for day (0) → dusk (1) → night (2)
const K = {
  sunPos: [new THREE.Vector3(70, 110, 85), new THREE.Vector3(-120, 26, 70), new THREE.Vector3(-60, 95, 80)],
  sunColor: [new THREE.Color('#fff1de'), new THREE.Color('#ff9f5e'), new THREE.Color('#a9bde0')],
  sunInt: [3.4, 2.4, 0.42],
  hemiSky: [new THREE.Color('#c4d8ee'), new THREE.Color('#7b6f95'), new THREE.Color('#26304a')],
  hemiGround: [new THREE.Color('#8f8574'), new THREE.Color('#3b2a25'), new THREE.Color('#120e0c')],
  hemiInt: [1.25, 0.7, 0.42],
  fog: [new THREE.Color('#cdd8e2'), new THREE.Color('#5b4b5e'), new THREE.Color('#0d1019')],
  fogDensity: [0.00105, 0.0024, 0.0028],
  skyTop: [new THREE.Color('#3d6ea8'), new THREE.Color('#1f2448'), new THREE.Color('#03050b')],
  skyMid: [new THREE.Color('#8fb3d6'), new THREE.Color('#7a5a7a'), new THREE.Color('#0a0e19')],
  skyHorizon: [new THREE.Color('#d9e4ec'), new THREE.Color('#f0a070'), new THREE.Color('#2a2330')],
  env: [1.0, 0.6, 0.45],
  stars: [0, 0.15, 1],
  win: [0.04, 0.65, 1],
  interior: [0.0, 0.75, 1],
  lamp: [0.12, 0.85, 1],
  street: [0, 0.85, 1],
  pool: [0.1, 0.8, 1],
}

function lerpK<T extends THREE.Color | THREE.Vector3>(arr: T[], t: number, out: T): T {
  const i = Math.min(1, Math.floor(t))
  const f = Math.min(1, t - i)
  ;(out as THREE.Color).copy(arr[i] as THREE.Color)
  ;(out as THREE.Color).lerp(arr[i + 1] as THREE.Color, f)
  return out
}
function lerpN(arr: number[], t: number) {
  const i = Math.min(1, Math.floor(t))
  const f = Math.min(1, t - i)
  return arr[i] + (arr[i + 1] - arr[i]) * f
}

const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }
`
const skyFrag = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uStars; uniform float uSunVis;
varying vec3 vDir;
float h(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, y));
  col = mix(col, uTop, smoothstep(0.15, 0.75, y));
  col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.2, y));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(s, 8.0) * 0.35 + pow(s, 600.0) * 4.0) * uSunVis;
  // city light pollution
  col += vec3(0.32, 0.2, 0.12) * uStars * 0.22 * exp(-max(y, 0.0) * 9.0);
  // stars
  vec3 g = floor(d * 380.0);
  float st = step(0.9975, h(g)) * smoothstep(0.08, 0.4, y);
  col += vec3(st) * uStars * (0.5 + h(g + 3.1) * 1.4);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new THREE.Color() },
          uMid: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3() },
          uSunColor: { value: new THREE.Color() },
          uStars: { value: 1 },
          uSunVis: { value: 1 },
        },
        vertexShader: skyVert,
        fragmentShader: skyFrag,
      }),
    [],
  )
  useFrame(({ camera }) => {
    const t = registry.tod
    lerpK(K.skyTop, t, mat.uniforms.uTop.value)
    lerpK(K.skyMid, t, mat.uniforms.uMid.value)
    lerpK(K.skyHorizon, t, mat.uniforms.uHorizon.value)
    lerpK(K.sunPos, t, mat.uniforms.uSunDir.value).normalize()
    lerpK(K.sunColor, t, mat.uniforms.uSunColor.value)
    mat.uniforms.uStars.value = lerpN(K.stars, t)
    mat.uniforms.uSunVis.value = 1 - Math.max(0, t - 1)
    meshRef.current.position.copy(camera.position)
  })
  const meshRef = useRef<THREE.Mesh>(null!)
  return (
    <mesh ref={meshRef} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[1800, 48, 24]} />
    </mesh>
  )
}

export function Atmosphere() {
  const sun = useRef<THREE.DirectionalLight>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const cut = useRef<THREE.DirectionalLight>(null!)
  const { scene } = useThree()
  const fog = useMemo(() => new THREE.FogExp2('#0d1019', 0.003), [])
  scene.fog = fog
  const tmpV = useMemo(() => new THREE.Vector3(), [])
  const quality = useStore((s) => s.quality)
  const st = useRef({ tod: 2, cut: 0, focus: 0 })

  // The sun's shadow map (4096²) is only re-rendered when a caster or the sun moves: floors fading or
  // exploding, the section plane, time of day, quality changes, and the whole loading / intro phase.
  const gl = useThree((s) => s.gl)
  const lastSun = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    // layer 1 holds shadow-only proxies (coarse tree crowns) that the view camera never draws
    sun.current.shadow.camera.layers.enable(1)
    const unsub = useStore.subscribe((a, b) => {
      if (a.quality !== b.quality || a.phase !== b.phase || a.mode !== b.mode) registry.shadowDirty = true
    })
    return () => {
      unsub()
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useFrame(() => {
    if (registry.shadowDirty || useStore.getState().phase !== 'ready' || lastSun.distanceToSquared(sun.current.position) > 1e-6) {
      gl.shadowMap.needsUpdate = true
      registry.shadowDirty = false
      lastSun.copy(sun.current.position)
    }
  })

  useFrame((_, dt) => {
    const s = useStore.getState()
    const target = s.tod === 'day' ? 0 : s.tod === 'dusk' ? 1 : 2
    easing.damp(st.current, 'tod', target, 0.9, dt)
    const t = st.current.tod
    registry.tod = t
    registry.night = Math.min(1, Math.max(0, t - 0.6) / 1.4)
    lerpK(K.sunPos, t, tmpV)
    sun.current.position.copy(tmpV)
    lerpK(K.sunColor, t, sun.current.color)
    sun.current.intensity = lerpN(K.sunInt, t)
    lerpK(K.hemiSky, t, hemi.current.color)
    lerpK(K.hemiGround, t, hemi.current.groundColor)
    hemi.current.intensity = lerpN(K.hemiInt, t)
    lerpK(K.fog, t, fog.color)
    // exploded / section diagrams: let the city recede so the building reads as the subject
    easing.damp(st.current, 'focus', s.explode ? 1 : s.section ? 0.5 : 0, 0.6, dt)
    const focus = st.current.focus
    fog.density = lerpN(K.fogDensity, t) * (1 + 0.3 * focus)
    scene.environmentIntensity = lerpN(K.env, t)
    cityUniforms.uWin.value = lerpN(K.win, t) * (1 - 0.6 * focus)
    cityUniforms.uNight.value = Math.min(1, t / 2 + 0.25)
    cityUniforms.uStreet.value = lerpN(K.street, t)
    glowLevels.interior = lerpN(K.interior, t)
    glowLevels.curtain = 0.25 + 0.75 * lerpN(K.interior, t)
    glowLevels.lamp = lerpN(K.lamp, t)
    glowLevels.bulb = lerpN(K.lamp, t)
    glowLevels.sconce = lerpN(K.lamp, t)
    glowLevels.pool = lerpN(K.pool, t)
    glowLevels.tv = 0.5 + 0.5 * lerpN(K.lamp, t)
    applyGlow()
    // warm overhead fill used when a floor is opened up
    const cutTarget = s.mode === 'level' || s.mode === 'unit' ? 1 : 0
    easing.damp(st.current, 'cut', cutTarget, 0.4, dt)
    cut.current.intensity = st.current.cut * (0.35 + registry.night * 0.55)
    const fy = s.floor !== null ? floorY(s.floor) : 0
    cut.current.position.set(6, fy + 30, 12)
    cut.current.target.position.set(0, fy, 0)
    cut.current.target.updateMatrixWorld()
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#26304a', '#120e0c', 0.4]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[-60, 95, 80]}
        intensity={0.4}
        shadow-mapSize={quality === 'high' ? [4096, 4096] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.035}
        shadow-camera-left={-48}
        shadow-camera-right={48}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-camera-near={10}
        shadow-camera-far={400}
      >
        <object3D attach="target" position={[0, 12, 0]} />
      </directionalLight>
      <directionalLight ref={cut} color="#ffd6a3" intensity={0} position={[6, 40, 12]} />
      <FacadeLights />
      <StudioEnvironment />
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Interior light pool: a fixed set of point lights repositioned to wherever the story is.
const POOL = 8
export function InteriorLights() {
  const refs = useRef<(THREE.PointLight | null)[]>([])
  const state = useRef({ key: '', pending: '', targets: [] as { x: number; y: number; z: number; power: number }[], levels: new Array(POOL).fill(0) })

  useFrame((_, dt) => {
    const s = useStore.getState()
    let key = 'overview'
    let spots: { x: number; y: number; z: number; power: number }[] = []
    if ((s.mode === 'level' || s.mode === 'unit') && s.floor !== null) {
      key = 'f' + s.floor
      const fy = floorY(s.floor)
      spots = (registry.floorLights[s.floor] ?? []).map((l) => ({ ...l, y: l.y + fy }))
      if (s.mode === 'unit' && s.unit) {
        key += s.unit
        spots.sort((a, b) => Number((b as { unit?: string }).unit === s.unit) - Number((a as { unit?: string }).unit === s.unit) || b.power - a.power)
      } else {
        // spread across units: take strongest per unit first
        const byUnit = new Map<string, typeof spots>()
        for (const sp of spots) {
          const u = (sp as { unit?: string }).unit ?? '_'
          if (!byUnit.has(u)) byUnit.set(u, [])
          byUnit.get(u)!.push(sp)
        }
        const lists = [...byUnit.values()].map((l) => l.sort((a, b) => b.power - a.power))
        const out: typeof spots = []
        for (let r = 0; out.length < POOL && r < 6; r++) for (const l of lists) if (l[r] && out.length < POOL) out.push(l[r])
        spots = out
      }
    } else if (s.mode === 'interior' && s.unit) {
      const u = unitById(s.unit)
      if (u) {
        key = 'i' + s.unit
        const fy = floorY(u.floor)
        spots = (registry.floorLights[u.floor] ?? []).filter((l) => l.unit === u.id).map((l) => ({ ...l, y: l.y + fy }))
      }
    } else {
      key = 'overview'
      spots = [...(registry.floorLights[0] ?? []).map((l) => ({ ...l })), ...(registry.floorLights[9] ?? []).map((l) => ({ ...l, y: l.y + floorY(9) + (registry.floorOffsets[9] ?? 0) }))]
    }
    const st = state.current
    if (key !== st.key && key !== st.pending) st.pending = key
    const switching = st.pending && st.pending !== st.key
    let allDark = true
    const night = registry.night
    for (let i = 0; i < POOL; i++) {
      const l = refs.current[i]
      if (!l) continue
      const t = switching ? 0 : st.targets[i] ? st.targets[i].power * (s.mode === 'interior' ? 9 : 14) * (0.35 + night * 0.65) : 0
      st.levels[i] += (t - st.levels[i]) * Math.min(1, dt * (switching ? 9 : 3))
      if (st.levels[i] > 0.05) allDark = false
      l.intensity = st.levels[i]
    }
    if (switching && allDark) {
      st.key = st.pending
      st.pending = ''
      st.targets = spots.slice(0, POOL)
      st.targets.forEach((t, i) => refs.current[i]?.position.set(t.x, t.y, t.z))
    }
  })
  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight key={i} ref={(l) => (refs.current[i] = l)} color="#ffc98f" intensity={0} distance={11} decay={2} />
      ))}
    </>
  )
}

// Warm grazing up-lights washing the stone piers of the front facade at dusk / night.
function FacadeLights() {
  const refs = useRef<(THREE.SpotLight | null)[]>([])
  const xs = [-10.5, 0, 10.5]
  useFrame(() => {
    const k = Math.max(0, registry.tod - 0.8) / 1.2
    refs.current.forEach((l) => l && (l.intensity = 520 * k))
  })
  return (
    <>
      {xs.map((x, i) => (
        <spotLight
          key={x}
          ref={(l) => {
            refs.current[i] = l
            if (l) {
              l.target.position.set(x * 0.92, 30, 9.6)
              l.target.updateMatrixWorld()
            }
          }}
          position={[x, 0.6, 15.5]}
          angle={0.32}
          penumbra={0.9}
          distance={60}
          decay={1.6}
          color="#ffc58c"
          intensity={0}
        />
      ))}
    </>
  )
}

// Reflection environment: a few soft light cards rendered once into a cube map. This replaces drei's
// <Environment>, which pulls in HDR / EXR / gain-map loaders this project never uses.
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const env = new THREE.Scene()
    const card = (form: 'rect' | 'ring', color: string, intensity: number, pos: [number, number, number], scale: [number, number, number], rot?: [number, number, number]) => {
      const geo = form === 'ring' ? new THREE.RingGeometry(0.25, 0.5, 64) : new THREE.PlaneGeometry(1, 1)
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide, toneMapped: false })
      const m = new THREE.Mesh(geo, mat)
      m.position.set(...pos)
      m.scale.set(...scale)
      if (rot) m.rotation.set(...rot)
      else m.lookAt(0, 0, 0)
      env.add(m)
    }
    card('rect', '#fff2e0', 2.2, [0, 40, 0], [80, 80, 1], [Math.PI / 2, 0, 0])
    card('rect', '#ffd2a0', 1.2, [60, 8, 30], [60, 10, 1], [0, -Math.PI / 2, 0])
    card('rect', '#9fb6d8', 0.8, [-60, 10, -20], [60, 14, 1], [0, Math.PI / 2, 0])
    card('ring', '#ffcf9a', 1.4, [0, 6, 60], [12, 12, 12])
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: '#1a1c24', side: THREE.BackSide }))
    dome.scale.setScalar(300)
    env.add(dome)
    const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType })
    const cam = new THREE.CubeCamera(0.1, 1000, target)
    cam.update(gl, env)
    const prev = scene.environment
    scene.environment = target.texture
    return () => {
      scene.environment = prev
      target.dispose()
      env.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
    }
  }, [gl, scene])
  return null
}
