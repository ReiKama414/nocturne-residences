import type * as THREE from 'three'
import type { LightSpot } from './buildFloor'

// Mutable scene registry shared between render-loop systems (no React re-renders).
export const registry = {
  floorGroups: [] as (THREE.Group | undefined)[],
  floorOffsets: [] as number[],
  floorLights: [] as LightSpot[][],
  progress: 0,
  tourFloor: null as number | null,
  night: 1, // 0 day → 1 night, smoothed
  tod: 2, // 0 day, 1 dusk, 2 night, smoothed
  azimuth: 0,
  /**
   * LOD distance scale for the current viewport: 1 for the 900 px tall, 32° reference view. Smaller
   * screens and wider lenses make objects smaller on screen, so they switch to lower detail sooner.
   */
  lodScale: 1,
  /** set by anything that moves a shadow caster; the shadow map is only re-rendered when true */
  shadowDirty: true,
}
