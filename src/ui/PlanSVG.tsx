import { ROOM_LABEL, toWorld, type Unit } from '../data/building'

/** Architectural plan drawn from the same data the 3D interior is generated from. World-oriented: avenue at the bottom. */
export function PlanSVG({ unit, activeRoom, onRoom }: { unit: Unit; activeRoom?: string | null; onRoom?: (id: string) => void }) {
  const { rect, template, frame } = unit
  const pad = 1.1
  const w = rect.x1 - rect.x0 + pad * 2
  const h = rect.z1 - rect.z0 + pad * 2
  const X = (x: number) => x - rect.x0 + pad
  const Y = (z: number) => z - rect.z0 + pad
  const rooms = template.rooms.map((r) => {
    const [u0, u1, v0, v1] = r.r
    const [ax, az] = toWorld(frame, u0, v0)
    const [bx, bz] = toWorld(frame, u1, v1)
    return { r, x: Math.min(ax, bx), z: Math.min(az, bz), w: Math.abs(bx - ax), d: Math.abs(bz - az) }
  })
  // facade edge (v = 0) and side facade (u = 0)
  const [f0x, f0z] = toWorld(frame, 0, 0)
  const [f1x, f1z] = toWorld(frame, template.w, 0)
  const [s1x, s1z] = toWorld(frame, 0, template.d)
  const facadeFront = frame.vz < 0 // front units: facade at max z
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-label={`${unit.id} floor plan`}>
      <defs>
        <pattern id="hatch" width="0.4" height="0.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="0.4" stroke="rgba(207,178,132,0.18)" strokeWidth="0.06" />
        </pattern>
      </defs>
      {rooms.map(({ r, x, z, w: rw, d }) => {
        const active = activeRoom === r.id
        const wet = r.type === 'bath' || r.type === 'ensuite' || r.type === 'powder'
        return (
          <g key={r.id} onClick={() => onRoom?.(r.id)} style={{ cursor: onRoom ? 'pointer' : 'default' }}>
            <rect
              x={X(x)}
              y={Y(z)}
              width={rw}
              height={d}
              fill={active ? 'rgba(207,178,132,0.2)' : wet ? 'url(#hatch)' : 'rgba(239,231,218,0.03)'}
              stroke="rgba(239,231,218,0.55)"
              strokeWidth={0.07}
            />
            {rw > 1.6 && d > 1.4 && (
              <>
                <text x={X(x) + rw / 2} y={Y(z) + d / 2 - 0.05} textAnchor="middle" fontSize={Math.min(0.62, rw / 4.4)} fill="rgba(239,231,218,0.86)" fontFamily="var(--sans)" letterSpacing="0.05">
                  {ROOM_LABEL[r.type]}
                </text>
                <text x={X(x) + rw / 2} y={Y(z) + d / 2 + 0.62} textAnchor="middle" fontSize={0.42} fill="rgba(239,231,218,0.42)" fontFamily="var(--sans)">
                  {(rw * d).toFixed(1)} m²
                </text>
              </>
            )}
          </g>
        )
      })}
      <rect x={X(rect.x0)} y={Y(rect.z0)} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} fill="none" stroke="rgba(239,231,218,0.9)" strokeWidth={0.2} />
      <line x1={X(f0x)} y1={Y(f0z)} x2={X(f1x)} y2={Y(f1z)} stroke="#cfb284" strokeWidth={0.32} />
      <line x1={X(f0x)} y1={Y(f0z)} x2={X(s1x)} y2={Y(s1z)} stroke="#cfb284" strokeWidth={0.32} />
      <text x={w / 2} y={facadeFront ? h - 0.25 : 0.72} textAnchor="middle" fontSize={0.42} fill="rgba(207,178,132,0.8)" letterSpacing="0.3" fontFamily="var(--sans)">
        {facadeFront ? 'AVENUE  ·  大道景觀' : 'GARDEN  ·  中庭景觀'}
      </text>
    </svg>
  )
}
