import * as THREE from 'three'

// Architectural selection volume: hairline champagne edges + faint gradient fill.
export function createEdgeMaterial(color = new THREE.Color('#e7c992')) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: 0 },
      uSize: { value: new THREE.Vector3(1, 1, 1) },
      uFill: { value: 0.06 },
      uTime: { value: 0 },
      uLine: { value: 0.07 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN;
      void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; uniform vec3 uSize; uniform float uFill; uniform float uTime; uniform float uLine;
      varying vec3 vP; varying vec3 vN;
      void main(){
        vec3 d = (0.5 - abs(vP)) * uSize; // distance to each pair of faces in metres
        vec3 n = abs(vN);
        float e;
        if (n.x > 0.5) e = min(d.y, d.z); else if (n.y > 0.5) e = min(d.x, d.z); else e = min(d.x, d.y);
        float line = 1.0 - smoothstep(0.0, uLine, e);
        float h = vP.y + 0.5;
        float fill = uFill * (0.35 + 0.65 * (1.0 - h)) * (n.y > 0.5 ? 0.6 : 1.0);
        float shimmer = 0.85 + 0.15 * sin(uTime * 2.2 + (vP.x + vP.z) * 6.0);
        float a = (line * 0.9 * shimmer + fill) * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  })
}
