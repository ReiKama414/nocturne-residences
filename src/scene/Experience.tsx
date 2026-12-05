import { Suspense, useEffect, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, Vignette, N8AO, HueSaturation, BrightnessContrast, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Building } from './Building'
import { City } from './City'
import { Atmosphere, InteriorLights, Sky } from './Atmosphere'
import { CameraRig } from './CameraRig'
import { Precompiled } from './precompile'
import { useStore } from '../state/store'
import { registry } from './registry'
import '../lib/shaderPatches'
import { paintScheduler } from '../lib/atelier'
import { setPaintScheduler } from '../lib/textures'

// procedural textures are painted on the atelier worker pool (main-thread fallback inside textures.ts)
setPaintScheduler(paintScheduler())

function Effects() {
  const quality = useStore((s) => s.quality)
  const high = quality === 'high'
  return (
    <EffectComposer multisampling={high ? 4 : 0} enableNormalPass={false}>
      <N8AO aoRadius={2.2} distanceFalloff={1.2} intensity={high ? 2.6 : 1.8} quality={high ? 'medium' : 'performance'} halfRes={!high} />
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.05} luminanceSmoothing={0.25} radius={0.72} />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <BrightnessContrast brightness={0.0} contrast={0.06} />
      <HueSaturation saturation={-0.04} />
      <Vignette offset={0.28} darkness={0.62} />
      {!high ? <SMAA /> : <></>}
    </EffectComposer>
  )
}

// Keeps registry.lodScale in step with the viewport height and lens (see registry.ts).
function LodScale() {
  useFrame(({ size, camera }) => {
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 32
    const k = (size.height / 900) * (Math.tan(THREE.MathUtils.degToRad(16)) / Math.tan(THREE.MathUtils.degToRad(fov / 2)))
    registry.lodScale = Math.round(Math.min(1.4, Math.max(0.4, k)) * 20) / 20
  })
  return null
}

function RendererSetup() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    gl.localClippingEnabled = true
    // synchronous getProgramInfoLog checks stall the main thread while shaders compile; keep them for dev only
    gl.debug.checkShaderErrors = import.meta.env.DEV
    if (import.meta.env.DEV || location.search.includes('qa')) Object.assign(window, { __gl: gl, __scene: scene, __cam: camera, __registry: registry })
  }, [gl, scene, camera])
  return null
}

// Measure frame rate only once the site is interactive. During loading and the intro the main thread is
// busy linking shaders and uploading geometry; judging the GPU by those frames used to drop capable
// machines to low quality, which then recompiled the post stack mid-intro and stalled it a second time.
function QualityWatch() {
  const setQuality = useStore((s) => s.setQuality)
  const ready = useStore((s) => s.phase === 'ready')
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setArmed(true), 1500)
    return () => clearTimeout(t)
  }, [ready])
  return armed ? <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} /> : null
}

export function Experience() {
  const setQuality = useStore((s) => s.setQuality)
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
  useEffect(() => {
    if (mobile) setQuality('low')
  }, [mobile, setQuality])
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={mobile ? [1, 1.5] : [1, 1.75]}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 32, near: 0.5, far: 3000, position: [210, 150, 300] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
    >
      <RendererSetup />
      <LodScale />
      <QualityWatch />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <Precompiled>
          <Sky />
        </Precompiled>
        <Atmosphere />
        <InteriorLights />
        <Precompiled>
          <City />
        </Precompiled>
        <Building />
        <CameraRig />
        <Effects />
      </Suspense>
    </Canvas>
  )
}
