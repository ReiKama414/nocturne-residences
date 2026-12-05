import { Suspense, lazy } from 'react'
import { Interface } from './ui/Interface'

// The 3D scene (three, R3F, post-processing) is a separate chunk. The interface and the loading screen
// render as soon as the small entry chunk arrives, and floor geometry is already building on the workers.
const Experience = lazy(() => import('./scene/Experience').then((m) => ({ default: m.Experience })))

export function App() {
  return (
    <>
      <div className="scene">
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </div>
      <Interface />
    </>
  )
}
