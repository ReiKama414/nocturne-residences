import * as THREE from 'three'

// three evaluates the full BRDF for every point and spot light on every fragment, even where the
// light's range cut-off has already driven its colour to zero. Interiors use a pool of eight short-range
// point lights, so most of the screen was paying for lights that contribute nothing. Skipping
// RE_Direct for invisible lights keeps the image identical and lets whole warps branch past them.
const chunk = THREE.ShaderChunk.lights_fragment_begin
const call = /(\n\s*)RE_Direct\( directLight,/g
if (!chunk.includes('if ( directLight.visible ) RE_Direct')) {
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(call, '$1if ( directLight.visible ) RE_Direct( directLight,')
}
