# Nocturne Residences · 夜曲

**English** · [繁體中文](./README.zh-TW.md)

> An interactive **3D stone residence** on a Xinyi boulevard: explore floors, units, interiors, and booking in the browser.

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default. Full text: [LICENSE](./LICENSE).

<p align="center">
  <img src="./docs/hero.png" alt="Nocturne Residences night hero view of the stone tower" width="920" />
</p>

<p align="center">
  <a href="https://reikama414.github.io/nocturne-residences/">Live demo</a>
  ·
  <a href="https://github.com/ReiKama414/nocturne-residences">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license--rights">License</a>
</p>

---

## Why

Luxury residential sites often stop at still renders. Nocturne is a living model: dissolve floors, open a unit, walk rooms, compare plans, and request a viewing without leaving the page.

---

## Highlights

- **Eight residential levels** — Stone piers, bronze fins, staggered balconies, lobby library, and a set-back penthouse
- **Thirty furnished units** — Seven plan types from Étude to Clair de Lune, with pins, plans, and status
- **Section · explode · tour** — Cut the tower, pull floors apart, or run an auto camera tour
- **Day · dusk · night** — Interpolated lighting over a procedural city avenue
- **Compare · favourites · booking** — Local-only shortlist and a front-end booking form

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 · TypeScript · Vite |
| 3D | Three.js · React Three Fiber · Drei · Postprocessing |
| Motion | GSAP · camera-controls |
| State | Zustand |
| Fonts | Cormorant Garamond · Jost |

---

## Quick start

```bash
npm install
npm run dev
```

Vite serves port **5183**. No backend.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server, port 5183 |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | Typecheck only |

---

## Usage

| Action | Behavior |
| --- | --- |
| Hover / click floors | Highlight a level, then dissolve floors above |
| Unit pin | Focus a residence, show plan and details |
| Enter room | Walk-through from fixed room viewpoints |
| Section / explode | Cut or separate floors |
| View presets | Free · iso · front · top |
| Time of day | Day · dusk · night |
| Tour | Auto orbit; any drag stops it |
| Compare / favourites | Up to three units; favourites persist in `localStorage` |
| Booking | Client-side validation and confirmation only |
| Esc | Step back: interior → unit → level → overview |

---

## Project structure

```
nocturne-residences/
├── docs/                  # README screenshots
├── public/
├── scripts/               # Local QA / capture helpers (not required to run)
├── src/
│   ├── data/              # Massing, plans, units, prices
│   ├── lib/               # Materials, textures, builders, shader patches
│   ├── scene/             # Building, city, camera, atmosphere
│   ├── state/             # Zustand store
│   ├── ui/                # Chrome, plan SVG, booking
│   ├── workers/           # Texture and floor geometry workers
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| Path | Role |
| --- | --- |
| `src/data/building.ts` | Floors, templates, units, pricing |
| `src/scene/Building.tsx` | Tower massing and interiors |
| `src/scene/City.tsx` | Instanced avenue and traffic |
| `src/ui/Interface.tsx` | Hero, floor strip, panels |
| `src/workers/atelier.worker.ts` | Off-main-thread texture / geometry |

---

## Notes

- Booking has no server or CRM; it only validates and confirms in the browser
- Interior walk-through uses fixed room cameras, not free first-person locomotion
- `scripts/` are local Playwright capture tools; they need Playwright installed and are not part of the site build

---

## Links

| | |
| --- | --- |
| Live demo | [GitHub Pages](https://reikama414.github.io/nocturne-residences/) |
| Repository | [nocturne-residences](https://github.com/ReiKama414/nocturne-residences) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License / Rights

**This project is released under the MIT License**, an explicit exception to an all-rights-reserved default.

Copyright (c) 2026 ReiKama414.

- [GitHub](https://github.com/ReiKama414/nocturne-residences)
- [Portfolio](https://reikama414.vercel.app/)
- [Full license text](./LICENSE)

---

<sub>Nocturne Residences · 夜曲 · interactive 3D residence · ReiKama414 · MIT License</sub>
