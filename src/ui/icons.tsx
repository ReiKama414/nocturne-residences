import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, viewBox: '0 0 24 24' }

export const Mark = (p: P) => (
  <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth={1} {...p}>
    <rect x="3.5" y="3.5" width="33" height="33" />
    <path d="M12 29V11l16 18V11" />
    <path d="M27 6.5a6 6 0 1 0 6.5 6.5 4.6 4.6 0 0 1-6.5-6.5z" strokeWidth={0.9} />
  </svg>
)
export const Heart = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z" />
  </svg>
)
export const HeartFill = (p: P) => (
  <svg {...base} {...p}>
    <path fill="currentColor" d="M12 20s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z" />
  </svg>
)
export const Compare = (p: P) => (
  <svg {...base} {...p}>
    <rect x="3.5" y="5" width="7" height="14" />
    <rect x="13.5" y="5" width="7" height="14" />
    <path d="M7 9h0M17 9h0" />
  </svg>
)
export const ArrowUR = (p: P) => (
  <svg {...base} {...p}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
)
export const ArrowL = (p: P) => (
  <svg {...base} {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
)
export const Phone = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6.5 4h3l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7L16 13l4 1.5v3A2.5 2.5 0 0 1 17.5 20 14 14 0 0 1 4 6.5 2.5 2.5 0 0 1 6.5 4z" />
  </svg>
)
export const Play = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 5.5v13l10.5-6.5z" />
  </svg>
)
export const Pause = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8.5 5.5v13M15.5 5.5v13" />
  </svg>
)
export const Reset = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
    <path d="M4.5 4.5v3.7h3.7" />
  </svg>
)
export const Plus = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
export const Minus = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 12h14" />
  </svg>
)
export const Sun = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="3.6" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </svg>
)
export const Dusk = (p: P) => (
  <svg {...base} {...p}>
    <path d="M7 16a5 5 0 0 1 10 0" />
    <path d="M3 16h18M6 19.5h12M12 6.5v2.5M5.2 9.2l1.6 1.6M18.8 9.2l-1.6 1.6" />
  </svg>
)
export const Moon = (p: P) => (
  <svg {...base} {...p}>
    <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />
  </svg>
)
export const Section = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 20V8l7-4 7 4v12z" />
    <path d="M12 2.5v19" strokeDasharray="2 2" />
    <path d="M5 12h7M5 16h7" />
  </svg>
)
export const Explode = (p: P) => (
  <svg {...base} {...p}>
    <path d="M4 7.5 12 4l8 3.5-8 3.5z" />
    <path d="M4 12.5 12 16l8-3.5" opacity={0.75} />
    <path d="M4 17 12 20.5 20 17" opacity={0.5} />
  </svg>
)
export const Orbit = (p: P) => (
  <svg {...base} {...p}>
    <ellipse cx="12" cy="12" rx="9" ry="3.8" />
    <path d="M12 5v14" />
    <path d="M18.5 9.2 21 8.4" />
  </svg>
)
export const Iso = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8z" />
    <path d="M4.5 7.8 12 12l7.5-4.2M12 12v8.5" />
  </svg>
)
export const Front = (p: P) => (
  <svg {...base} {...p}>
    <rect x="6" y="3.5" width="12" height="17" />
    <path d="M6 8h12M6 12.5h12M6 17h12M12 3.5v17" opacity={0.7} />
  </svg>
)
export const Top = (p: P) => (
  <svg {...base} {...p}>
    <rect x="4" y="4" width="16" height="16" />
    <path d="M4 11h9v9M13 4v7" />
  </svg>
)
export const Close = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)
export const Enter = (p: P) => (
  <svg {...base} {...p}>
    <path d="M14 4h5v16h-5" />
    <path d="M4 12h11M11 8l4 4-4 4" />
  </svg>
)
export const Drag360 = (p: P) => (
  <svg {...base} {...p}>
    <ellipse cx="12" cy="12" rx="9.5" ry="4" />
    <path d="M18 15.3 21 14.6 20 17.5" />
    <circle cx="12" cy="12" r="1.4" />
  </svg>
)
export const CompassIcon = (p: P) => (
  <svg viewBox="0 0 26 26" fill="none" stroke="currentColor" {...p}>
    <circle cx="13" cy="13" r="11.5" strokeWidth={0.8} opacity={0.5} />
    <path d="M13 3.5 15.4 13H10.6z" fill="#cfb284" stroke="none" />
    <path d="M13 22.5 10.6 13h4.8z" fill="currentColor" stroke="none" opacity={0.35} />
    <text x="13" y="2.6" fontSize="3.4" textAnchor="middle" fill="#cfb284" stroke="none" fontFamily="Jost">N</text>
  </svg>
)
