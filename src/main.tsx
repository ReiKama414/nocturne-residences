import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/300.css'
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/300-italic.css'
import '@fontsource/cormorant-garamond/400-italic.css'
import '@fontsource/jost/300.css'
import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import './styles/global.css'
import { App } from './App'
import { useStore } from './state/store'
import { prefetchFloors } from './lib/atelier'
import { FLOOR_COUNT } from './data/building'

// start building floor geometry on the worker pool right away, in parallel with the 3D chunk download
prefetchFloors(FLOOR_COUNT)

// QA hook: lets the Playwright review harness drive the scene deterministically.
if (import.meta.env.DEV || new URLSearchParams(location.search).has('qa')) {
  ;(window as unknown as { __store: typeof useStore }).__store = useStore
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
