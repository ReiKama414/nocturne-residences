import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'

// Shader programs for a subtree are compiled with renderer.compileAsync while the subtree is hidden.
// With KHR_parallel_shader_compile the GPU process links them without blocking the main thread;
// the subtree only becomes visible (and is only drawn) once every program is ready. This removes the
// multi-second first-visit stall where the first draw of each material waits for a synchronous link.
const SAFETY_MS = 8000
let rt: THREE.WebGLRenderTarget | null = null
const offscreen = () => (rt ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }))

// Even after KHR_parallel_shader_compile reports a program complete, Chrome on D3D finishes the native
// compile the first time the program's uniforms are reflected, which three does on first draw. For the
// large building shaders that is ~0.2 s each, all inside one frame. Reflect them here instead, one per
// task, so the cost is spread across loading-screen frames and the first visible frame stays light.
type ProgramLike = { getUniforms: () => unknown }
async function warmUniforms(gl: THREE.WebGLRenderer, root: THREE.Object3D, alive: () => boolean) {
  const props = (gl as unknown as { properties: { get: (m: THREE.Material) => { currentProgram?: ProgramLike } } }).properties
  const programs = new Set<ProgramLike>()
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material
    if (!m) return
    for (const mat of Array.isArray(m) ? m : [m]) {
      const p = props.get(mat).currentProgram
      if (p) programs.add(p)
    }
  })
  for (const p of programs) {
    if (!alive()) return
    p.getUniforms()
    await new Promise((r) => setTimeout(r, 0))
  }
}

export function usePrecompiled(ready: boolean) {
  const ref = useRef<THREE.Group>(null!)
  const [compiled, setCompiled] = useState(false)
  const { gl, camera, scene } = useThree()
  useLayoutEffect(() => {
    if (!ready || compiled) return
    let alive = true
    const done = () => {
      if (alive) setCompiled(true)
    }
    // compile() walks the whole subtree, hidden objects included. The scene is drawn into the effect
    // composer's off-screen target, so compile against an off-screen target too: program keys depend on
    // the output colour space, and compiling for the canvas would produce variants that are never used.
    const prev = gl.getRenderTarget()
    gl.setRenderTarget(offscreen())
    const job = gl.compileAsync(ref.current, camera, scene).then(() => warmUniforms(gl, ref.current, () => alive))
    gl.setRenderTarget(prev)
    Promise.race([job, new Promise((r) => setTimeout(r, SAFETY_MS))]).then(done, done)
    return () => {
      alive = false
    }
  }, [ready, compiled, gl, camera, scene])
  return { ref, compiled }
}

export function Precompiled({ children, onReady }: { children: ReactNode; onReady?: () => void }) {
  const { ref, compiled } = usePrecompiled(true)
  const fired = useRef(false)
  if (compiled && !fired.current) {
    fired.current = true
    queueMicrotask(() => onReady?.())
  }
  return (
    <group ref={ref} visible={compiled}>
      {children}
    </group>
  )
}
