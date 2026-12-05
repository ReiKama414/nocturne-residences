import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FLOOR_META, ROOM_LABEL, STATUS_LABEL, UNITS, formatPrice, unitById, unitsOnFloor, floorLabel, type Unit,
} from '../data/building'
import { useStore, type ViewPreset, type TimeOfDay } from '../state/store'
import { registry } from '../scene/registry'
import * as I from './icons'
import { PlanSVG } from './PlanSVG'
import { Booking } from './Booking'

const available = UNITS.filter((u) => u.status === 'available')
const minPrice = Math.min(...UNITS.map((u) => u.price))

// ---------------------------------------------------------------------------------------------------
function Header() {
  const favorites = useStore((s) => s.favorites)
  const compare = useStore((s) => s.compare)
  const mode = useStore((s) => s.mode)
  const floor = useStore((s) => s.floor)
  const section = useStore((s) => s.section)
  const view = useStore((s) => s.view)
  const st = useStore.getState
  const nav: { en: string; zh: string; on: boolean; go: () => void }[] = [
    { en: 'Residences', zh: '住宅', on: (mode === 'level' || mode === 'unit') && floor !== null && floor >= 1 && floor <= 8, go: () => st().selectFloor(5) },
    { en: 'Architecture', zh: '建築', on: section, go: () => { st().reset(); setTimeout(() => st().toggleSection(), 30) } },
    { en: 'Amenities', zh: '設施', on: floor === 9 || floor === 0, go: () => st().selectFloor(9) },
    { en: 'Neighbourhood', zh: '周邊', on: mode === 'overview' && view === 'top', go: () => { st().reset(); setTimeout(() => st().setView('top'), 30) } },
  ]
  return (
    <header className="header">
      <button className="brand" onClick={() => st().reset()} aria-label="Nocturne Residences — home">
        <I.Mark className="brand-mark" />
        <div style={{ textAlign: 'left' }}>
          <div className="brand-word">NOCTURNE</div>
          <div className="brand-sub">Residences · 信義 夜曲</div>
        </div>
      </button>
      <nav className="nav">
        {nav.map((n) => (
          <button key={n.en} className={n.on ? 'on' : ''} onClick={n.go}>
            {n.en}
            <span className="zh">{n.zh}</span>
          </button>
        ))}
      </nav>
      <div className="actions">
        <button className="icon-count" onClick={() => st().setFavoritesOpen(!st().favoritesOpen)} aria-label="收藏">
          <I.Heart />
          <span className="lbl">收藏</span>
          <b>{favorites.length}</b>
        </button>
        <button className="icon-count" onClick={() => st().setCompareOpen(!st().compareOpen)} aria-label="比較">
          <I.Compare />
          <span className="lbl">比較</span>
          <b>{compare.length}</b>
        </button>
        <button className="btn-outline" onClick={() => st().openBooking()}>
          預約賞屋
        </button>
      </div>
    </header>
  )
}

// ---------------------------------------------------------------------------------------------------
function Hero() {
  const selectFloor = useStore((s) => s.selectFloor)
  const setTour = useStore((s) => s.setTour)
  const tour = useStore((s) => s.tour)
  return (
    <section className="hero">
      <div className="eyebrow fade-in">現正預約 · 2027 夏 落成</div>
      <h1 className="slide-in d1">
        Live in the
        <br />
        <em>quiet hours.</em>
      </h1>
      <p className="slide-in d2">
        夜曲 — 信義計畫區林蔭大道上的八層石材住宅。三十戶私人居所，每一戶都向城市的夜色敞開。
      </p>
      <div className="hero-cta slide-in d3">
        <button className="btn-gold" onClick={() => selectFloor(5)}>
          探索住宅 <I.ArrowUR />
        </button>
        <button className="btn-ghost" onClick={() => setTour(!tour)}>
          {tour ? <I.Pause /> : <I.Play />} {tour ? '暫停導覽' : '建築導覽'}
        </button>
      </div>
      <div className="hero-stats slide-in d4">
        <div>
          <span className="num">{UNITS.length}</span>
          <span className="caps">Residences 戶</span>
        </div>
        <div>
          <span className="num">08</span>
          <span className="caps">Storeys 層</span>
        </div>
        <div>
          <span className="num">
            {(minPrice / 10000).toFixed(2)}
            <small>億起</small>
          </span>
          <span className="caps">Priced from</span>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
function FloorSelector() {
  const floor = useStore((s) => s.floor)
  const hoverFloor = useStore((s) => s.hoverFloor)
  const mode = useStore((s) => s.mode)
  const selectFloor = useStore((s) => s.selectFloor)
  const setHoverFloor = useStore((s) => s.setHoverFloor)
  const [tourF, setTourF] = useState<number | null>(null)
  useEffect(() => {
    const id = setInterval(() => setTourF(registry.tourFloor), 200)
    return () => clearInterval(id)
  }, [])
  return (
    <aside className="floors fade-in" aria-label="樓層選擇">
      <div className="floors-head">
        <span className="caps">Select a floor · 選擇樓層</span>
        <span className="num">{available.length} 戶</span>
      </div>
      <div className="floor-list">
        {FLOOR_META.map((f) => {
          const units = f.i >= 1 && f.i <= 8 ? unitsOnFloor(f.i) : []
          const on = floor === f.i && mode !== 'overview'
          const hov = hoverFloor === f.i || tourF === f.i
          return (
            <button
              key={f.i}
              className={`floor-row ${on ? 'on' : ''} ${hov ? 'hover' : ''}`}
              onClick={() => (on && mode === 'level' ? selectFloor(null) : selectFloor(f.i))}
              onPointerEnter={() => setHoverFloor(f.i)}
              onPointerLeave={() => setHoverFloor(null)}
            >
              <span className="num">{floorLabel(f.i)}</span>
              <span className="fname">
                {f.name}
                <small>{f.en}</small>
              </span>
              {units.length ? (
                <span className="dots" aria-label={`${units.filter((u) => u.status === 'available').length} available`}>
                  {units.map((u) => (
                    <i key={u.id} className={`dot ${u.status}`} />
                  ))}
                </span>
              ) : (
                <span className="amenity-tag">{f.i === 9 ? 'Pool · Lounge' : 'Concierge'}</span>
              )}
            </button>
          )
        })}
      </div>
      <div className="floors-foot">
        <div className="legend">
          <span><i className="dot available" />可預約</span>
          <span><i className="dot reserved" />保留</span>
          <span><i className="dot sold" />已售</span>
        </div>
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------------------------------------------
const AMENITIES: Record<number, { title: string; en: string; lines: [string, string][] ; copy: string }> = {
  9: {
    title: '空中花園', en: 'Sky Garden', copy: '頂樓 33 公尺高空的私人俱樂部：無邊際泳池面向林蔭大道，橄欖樹與芒草圍塑出寧靜的城市綠洲。',
    lines: [['無邊際泳池', '11 × 7 m'], ['Sky Lounge 酒吧', '85 m²'], ['戶外壁爐沙發區', 'Pergola'], ['空中餐廳', '10 席']],
  },
  0: {
    title: '迎賓大廳', en: 'Grand Lobby', copy: '挑高 5.4 公尺的石材大廳，24 小時禮賓服務，雙電梯直達各戶廊道。',
    lines: [['挑高', '5.4 m'], ['禮賓服務', '24 / 7'], ['住戶交誼廳', '62 m²'], ['藝術牆', 'Commissioned']],
  },
}

function LevelPanel() {
  const floor = useStore((s) => s.floor)!
  const hoverUnit = useStore((s) => s.hoverUnit)
  const selectUnit = useStore((s) => s.selectUnit)
  const selectFloor = useStore((s) => s.selectFloor)
  const setHoverUnit = useStore((s) => s.setHoverUnit)
  const units = unitsOnFloor(floor)
  const am = AMENITIES[floor]
  const sizes = units.map((u) => u.areaM2)
  return (
    <section className="side" key={floor}>
      <button className="btn-ghost slide-in" onClick={() => selectFloor(null)}>
        <I.ArrowL /> 全棟 Whole building
      </button>
      <div className="eyebrow slide-in d1" style={{ marginTop: 10 }}>
        {am ? am.en : `Level ${floorLabel(floor)} · ${units.length} Residences`}
      </div>
      <h2 className="level-title slide-in d1">
        {am ? (
          am.title
        ) : (
          <>
            Level <em>{floorLabel(floor)}</em>
          </>
        )}
      </h2>
      <div className="level-sub slide-in d2">
        {am ? am.copy : `${units.length} 戶私人住宅 · ${Math.min(...sizes)}–${Math.max(...sizes)} m²。選擇一戶以查看格局與細節。`}
      </div>
      <div className="side-scroll slide-in d3">
        {am ? (
          <div className="amenity-copy">
            <ul>
              {am.lines.map(([k, val]) => (
                <li key={k}>
                  <span>{k}</span>
                  <span className="num" style={{ color: 'var(--champ-2)' }}>{val}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="unit-list">
            {units.map((u) => (
              <button
                key={u.id}
                className={`unit-row ${hoverUnit === u.id ? 'hover' : ''} ${u.status === 'sold' ? 'is-sold' : ''}`}
                onClick={() => selectUnit(u.id)}
                onPointerEnter={() => setHoverUnit(u.id)}
                onPointerLeave={() => setHoverUnit(null)}
              >
                <span className="code">{u.id.replace(/^0/, '')}</span>
                <span>
                  <span className="uname">{u.template.name}</span>
                  <span className="umeta" style={{ display: 'block' }}>
                    {u.areaM2} m² · {u.ping} 坪 · {u.template.beds} 房 {u.template.baths} 衛
                  </span>
                </span>
                <span className="uprice">
                  <span className="num">{u.status === 'sold' ? '已售出' : formatPrice(u.price)}</span>
                  <span className={`status ${u.status}`}>{STATUS_LABEL[u.status]}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
function UnitPanel({ unit }: { unit: Unit }) {
  const favorites = useStore((s) => s.favorites)
  const compare = useStore((s) => s.compare)
  const st = useStore.getState
  const fav = favorites.includes(unit.id)
  const cmp = compare.includes(unit.id)
  const t = unit.template
  return (
    <section className="side" key={unit.id}>
      <button className="btn-ghost slide-in" onClick={() => st().selectUnit(null)}>
        <I.ArrowL /> Level {floorLabel(unit.floor)}
      </button>
      <div className="side-scroll">
        <div className="unit-panel slide-in d1">
          <div className="top">
            <div className="eyebrow plain">Residence {unit.id}</div>
            <span className={`status ${unit.status}`} style={{ marginTop: 0 }}>
              {STATUS_LABEL[unit.status]}
            </span>
          </div>
          <h2>
            {t.name.split(' ').length > 1 ? (
              <>
                {t.name.split(' ')[0]} <em>{t.name.split(' ').slice(1).join(' ')}</em>
              </>
            ) : (
              <em>{t.name}</em>
            )}
          </h2>
          <div className="tagline">
            {t.zh} · {t.beds} 房 {t.baths} 衛 · {unit.aspect}
          </div>
          <div className="plan">
            <PlanSVG unit={unit} onRoom={(r) => st().enterInterior(r)} />
            <span className="plan-cap">點選房間進入室內</span>
          </div>
          <div className="specs">
            <div>
              <div className="caps">室內面積 Interior</div>
              <div className="val">
                <span className="num">{unit.areaM2}</span> m²
              </div>
            </div>
            <div>
              <div className="caps">權狀坪數</div>
              <div className="val">
                <span className="num">{unit.ping}</span> 坪
              </div>
            </div>
            <div>
              <div className="caps">景觀 View</div>
              <div className="val">{unit.view}</div>
            </div>
            <div>
              <div className="caps">{unit.terrace ? '露台 Terrace' : '單價'}</div>
              <div className="val">{unit.terrace ? `${unit.terrace} m²` : `${Math.round(unit.price / unit.ping)} 萬/坪`}</div>
            </div>
          </div>
          <div className="price-row">
            <span className="num">
              {unit.status === 'sold' ? (
                '已售出'
              ) : (
                <>
                  <small>總價</small>
                  {formatPrice(unit.price).replace('NT$ ', 'NT$ ')}
                </>
              )}
            </span>
          </div>
          <div className="unit-actions">
            <button className="btn-gold" onClick={() => st().openBooking([unit.id])}>
              <I.Phone /> {unit.status === 'sold' ? '詢問相似戶型' : '預約賞屋'}
            </button>
            <button className={`icon-btn ${fav ? 'on' : ''}`} onClick={() => st().toggleFavorite(unit.id)} aria-label="收藏" title="收藏">
              {fav ? <I.HeartFill /> : <I.Heart />}
            </button>
            <button className={`icon-btn ${cmp ? 'on' : ''}`} onClick={() => st().toggleCompare(unit.id)} aria-label="加入比較" title="加入比較">
              <I.Compare />
            </button>
          </div>
          <button className="walk-btn" onClick={() => st().enterInterior('living')}>
            <I.Enter /> 進入室內 · Walk-through
          </button>
          <div className="note">價格與面積僅供參考，實際以買賣契約為準。</div>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
function InteriorHUD({ unit }: { unit: Unit }) {
  const room = useStore((s) => s.room)
  const st = useStore.getState
  const rooms = unit.template.rooms.filter((r) => !['storage', 'walkin', 'powder'].includes(r.type))
  const current = unit.template.rooms.find((r) => r.id === room)
  return (
    <>
      <div className="interior-top fade-in">
        <button className="btn-ghost" onClick={() => st().exitInterior()}>
          <I.ArrowL /> 離開室內 · Exit
        </button>
        <div className="eyebrow" style={{ marginTop: 10 }}>
          Residence {unit.id} · {unit.template.name}
        </div>
        <h3>
          <em>{current ? ROOM_LABEL[current.type] : ''}</em>
        </h3>
      </div>
      <nav className="rooms fade-in" aria-label="房間">
        {rooms.map((r) => (
          <button key={r.id} className={room === r.id ? 'on' : ''} onClick={() => st().setRoom(r.id)}>
            {ROOM_LABEL[r.type]}
          </button>
        ))}
      </nav>
      <div className="drag-hint">
        <I.Drag360 />
        拖曳環視 · Drag to look around
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
function Toolbar() {
  const view = useStore((s) => s.view)
  const section = useStore((s) => s.section)
  const explode = useStore((s) => s.explode)
  const tod = useStore((s) => s.tod)
  const tour = useStore((s) => s.tour)
  const mode = useStore((s) => s.mode)
  const st = useStore.getState
  const interior = mode === 'interior'
  const views: [ViewPreset, string, (p: object) => React.ReactElement][] = [
    ['free', '自由', I.Orbit],
    ['iso', '等角', I.Iso],
    ['front', '正視', I.Front],
    ['top', '俯視', I.Top],
  ]
  const tods: [TimeOfDay, string, (p: object) => React.ReactElement][] = [
    ['day', '白天', I.Sun],
    ['dusk', '黃昏', I.Dusk],
    ['night', '夜晚', I.Moon],
  ]
  return (
    <div className="toolbar fade-in" role="toolbar" aria-label="場景控制">
      <div className="tgroup">
        <span className="tlabel">View</span>
        {views.map(([k, label, Icon]) => (
          <button key={k} className={`tbtn ${view === k && !interior ? 'on' : ''}`} disabled={interior} onClick={() => st().setView(k)} title={label}>
            <Icon />
            <span className="t-text">{label}</span>
          </button>
        ))}
      </div>
      <div className="tgroup">
        <span className="tlabel">Model</span>
        <button className={`tbtn ${section ? 'on' : ''}`} disabled={interior} onClick={() => st().toggleSection()} title="剖面">
          <I.Section />
          <span className="t-text">剖面</span>
        </button>
        <button className={`tbtn ${explode ? 'on' : ''}`} disabled={interior} onClick={() => st().toggleExplode()} title="爆炸圖">
          <I.Explode />
          <span className="t-text">爆炸圖</span>
        </button>
      </div>
      <div className="tgroup">
        <span className="tlabel">Light</span>
        {tods.map(([k, label, Icon]) => (
          <button key={k} className={`tbtn ${tod === k ? 'on' : ''}`} onClick={() => st().setTod(k)} title={label}>
            <Icon />
            <span className="t-text">{label}</span>
          </button>
        ))}
      </div>
      <div className="tgroup">
        <button className={`tbtn ${tour ? 'on' : ''}`} disabled={interior} onClick={() => st().setTour(!tour)} title="自動導覽">
          {tour ? <I.Pause /> : <I.Play />}
          <span className="t-text">導覽</span>
        </button>
        <button className="tbtn" onClick={() => st().reset()} title="重置視角">
          <I.Reset />
          <span className="t-text">重置</span>
        </button>
      </div>
    </div>
  )
}

function Corner() {
  const ref = useRef<SVGSVGElement>(null)
  const zoom = useStore((s) => s.zoom)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (ref.current) ref.current.style.transform = `rotate(${(registry.azimuth * 180) / Math.PI}deg)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="corner fade-in">
      <div className="compass" title="North">
        <I.CompassIcon ref={ref} />
      </div>
      <button onClick={() => zoom(-1)} aria-label="Zoom in">
        <I.Plus />
      </button>
      <button onClick={() => zoom(1)} aria-label="Zoom out">
        <I.Minus />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
function ComparePanel() {
  const compare = useStore((s) => s.compare)
  const st = useStore.getState
  const units = compare.map((id) => unitById(id)!).filter(Boolean)
  const rows: [string, (u: Unit) => string, ((u: Unit) => number) | null, 'max' | 'min' | null][] = [
    ['樓層', (u) => `Level ${floorLabel(u.floor)}`, null, null],
    ['戶型', (u) => `${u.template.name} · ${u.template.zh}`, null, null],
    ['室內面積', (u) => `${u.areaM2} m²`, (u) => u.areaM2, 'max'],
    ['權狀坪數', (u) => `${u.ping} 坪`, (u) => u.ping, 'max'],
    ['格局', (u) => `${u.template.beds} 房 ${u.template.baths} 衛`, (u) => u.template.beds, 'max'],
    ['座向', (u) => u.aspect, null, null],
    ['景觀', (u) => u.view, null, null],
    ['總價', (u) => (u.status === 'sold' ? '—' : formatPrice(u.price)), (u) => (u.status === 'sold' ? Infinity : u.price), 'min'],
    ['單價', (u) => `${Math.round(u.price / u.ping)} 萬/坪`, (u) => u.price / u.ping, 'min'],
    ['狀態', (u) => STATUS_LABEL[u.status], null, null],
  ]
  return (
    <div className="drawer" role="dialog" aria-label="戶型比較">
      <div className="drawer-head">
        <div>
          <div className="eyebrow">Compare · 戶型比較</div>
          <h4>並排比較 {units.length} 戶</h4>
        </div>
        <button className="btn-ghost" onClick={() => st().setCompareOpen(false)}>
          <I.Close /> 關閉
        </button>
      </div>
      {units.length === 0 ? (
        <div className="empty">尚未加入比較的戶型。於戶型資訊面板點選「比較」圖示即可加入（最多 3 戶）。</div>
      ) : (
        <div className="cmp" style={{ ['--n' as string]: units.length }}>
          <div className="k col-head" />
          {units.map((u) => (
            <div key={u.id} className="col-head">
              <button className="num" style={{ fontSize: 28, marginLeft: 0 }} onClick={() => { st().selectUnit(u.id); st().setCompareOpen(false) }}>
                {u.id}
              </button>
              <button onClick={() => st().toggleCompare(u.id)}>移除</button>
            </div>
          ))}
          {rows.map(([k, fmt, val, best]) => {
            const vals = val ? units.map(val) : []
            const target = best === 'max' ? Math.max(...vals) : best === 'min' ? Math.min(...vals) : null
            return [
              <div key={k} className="k">{k}</div>,
              ...units.map((u, i) => (
                <div key={k + u.id} className={target !== null && units.length > 1 && vals[i] === target ? 'best' : ''}>
                  {fmt(u)}
                </div>
              )),
            ]
          })}
        </div>
      )}
    </div>
  )
}

function FavoritesPanel() {
  const favorites = useStore((s) => s.favorites)
  const st = useStore.getState
  return (
    <div className="drawer" role="dialog" aria-label="收藏">
      <div className="drawer-head">
        <div>
          <div className="eyebrow">Saved · 我的收藏</div>
          <h4>{favorites.length} 戶已收藏</h4>
        </div>
        <div style={{ display: 'flex', gap: 22 }}>
          {favorites.length > 0 && (
            <button className="btn-ghost" onClick={() => st().openBooking(favorites)}>
              <I.Phone /> 預約全部
            </button>
          )}
          <button className="btn-ghost" onClick={() => st().setFavoritesOpen(false)}>
            <I.Close /> 關閉
          </button>
        </div>
      </div>
      {favorites.length === 0 ? (
        <div className="empty">尚無收藏。於戶型資訊面板點選愛心圖示即可收藏。</div>
      ) : (
        <div className="fav-list">
          {favorites.map((id) => {
            const u = unitById(id)!
            return (
              <button key={id} className="fav-item" onClick={() => { st().selectUnit(id); st().setFavoritesOpen(false) }}>
                <span className="num">{id}</span>
                <div className="umeta" style={{ marginTop: 4, fontSize: 12, color: 'var(--muted)' }}>
                  {u.template.name} · {u.areaM2} m² · {u.status === 'sold' ? '已售出' : formatPrice(u.price)}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
function Loader() {
  // The loading screen is static markup in index.html (#boot) so it paints before any script loads.
  // This component only drives its progress bar and fades it out when the scene is ready.
  const phase = useStore((s) => s.phase)
  useEffect(() => {
    const el = document.getElementById('boot')
    if (!el) return
    const bar = el.querySelector<HTMLElement>('.bar i')
    const pct = el.querySelector<HTMLElement>('.caps span')
    const on = (e: Event) => {
      const p = Math.round((e as CustomEvent<number>).detail * 100)
      if (bar) bar.style.width = `${p}%`
      if (pct) pct.textContent = String(p)
    }
    window.addEventListener('nocturne:progress', on)
    return () => window.removeEventListener('nocturne:progress', on)
  }, [])
  useEffect(() => {
    const el = document.getElementById('boot')
    if (!el || phase === 'loading') return
    el.classList.add('done')
    el.setAttribute('aria-hidden', 'true')
    const t = setTimeout(() => el.remove(), 1400)
    return () => clearTimeout(t)
  }, [phase])
  return null
}

function Toast() {
  const favorites = useStore((s) => s.favorites)
  const compare = useStore((s) => s.compare)
  const [msg, setMsg] = useState<string | null>(null)
  const first = useRef(true)
  const prev = useRef({ f: favorites.length, c: compare.length })
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const f = favorites.length - prev.current.f
    const c = compare.length - prev.current.c
    prev.current = { f: favorites.length, c: compare.length }
    if (f) setMsg(f > 0 ? '已加入收藏' : '已移除收藏')
    else if (c) setMsg(c > 0 ? `已加入比較（${compare.length}/3）` : '已移出比較')
    const t = setTimeout(() => setMsg(null), 1800)
    return () => clearTimeout(t)
  }, [favorites, compare])
  return msg ? <div className="toast">{msg}</div> : null
}

// ---------------------------------------------------------------------------------------------------
export function Interface() {
  const phase = useStore((s) => s.phase)
  const mode = useStore((s) => s.mode)
  const unitId = useStore((s) => s.unit)
  const explode = useStore((s) => s.explode)
  const compareOpen = useStore((s) => s.compareOpen)
  const favoritesOpen = useStore((s) => s.favoritesOpen)
  const booking = useStore((s) => s.booking.open)
  const unit = useMemo(() => unitById(unitId), [unitId])
  const ready = phase !== 'loading'

  // keyboard: Esc steps back
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const s = useStore.getState()
      if (s.booking.open) return s.closeBooking()
      if (s.compareOpen || s.favoritesOpen) return s.setCompareOpen(false)
      if (s.mode === 'interior') return s.exitInterior()
      if (s.mode === 'unit') return s.selectUnit(null)
      if (s.mode === 'level') return s.selectFloor(null)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  return (
    <>
      <Loader />
      {ready && (
        <div className="ui">
          <div className="scrim-top" />
          <div className="scrim-bottom" />
          {(mode === 'overview' && !explode) || mode === 'level' || mode === 'unit' ? <div className="scrim-left" /> : null}
          <Header />
          {mode === 'overview' && !explode && <Hero />}
          {mode !== 'interior' && <FloorSelector />}
          {mode === 'level' && <LevelPanel />}
          {mode === 'unit' && unit && <UnitPanel unit={unit} />}
          {mode === 'interior' && unit && <InteriorHUD unit={unit} />}
          <Toolbar />
          {mode !== 'interior' && <Corner />}
          {mode === 'overview' && <div className="hint">Drag 旋轉 · Scroll 縮放 · Click 樓層</div>}
          {compareOpen && <ComparePanel />}
          {favoritesOpen && <FavoritesPanel />}
          <Toast />
        </div>
      )}
      {booking && <Booking />}
    </>
  )
}
