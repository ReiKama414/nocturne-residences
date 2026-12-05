// Stress QA: rapid, overlapping state changes mid-transition, then checks that the scene settles into a
// consistent state. node scripts/stress.mjs [url]
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:4183/?qa'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await page.goto(url)
// act during the intro too: skip it with a wheel event as soon as it starts
await page.waitForFunction(() => window.__store?.getState().phase === 'intro', null, { timeout: 180000 })
await page.mouse.move(800, 450); await page.mouse.wheel(0, 120)
await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 30000 })
// frame-time watcher
await page.evaluate(() => { window.__hitch = []; let last = performance.now(); const f = () => { const n = performance.now(); if (n - last > 120) window.__hitch.push((window.__step || '?') + ':' + Math.round(n - last) + (window.__store.getState().quality === 'low' ? '(low)' : '')); last = n; requestAnimationFrame(f) }; requestAnimationFrame(f) })
const S = (code) => page.evaluate(code)
const wait = (ms) => page.waitForTimeout(ms)
const seqs = [
  ['floor hop', async () => { for (const f of [5, 2, 7, 1, 8, 3]) { await S(`__store.getState().selectFloor(${f})`); await wait(120) } }],
  ['explode during floor', async () => { await S('__store.getState().selectFloor(4)'); await wait(200); await S('__store.getState().toggleExplode()'); await wait(150); await S('__store.getState().toggleSection()'); await wait(150); await S('__store.getState().toggleExplode()') }],
  ['tod flicker', async () => { for (const t of ['day', 'dusk', 'night', 'day', 'night', 'dusk']) { await S(`__store.getState().setTod('${t}')`); await wait(90) } }],
  ['unit then interior mid-move', async () => { await S("__store.getState().selectUnit('03B')"); await wait(250); await S('__store.getState().enterInterior()'); await wait(300); for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await wait(80) } }],
  ['view presets', async () => { for (const v of ['top', 'front', 'iso', 'free', 'top']) { await S(`__store.getState().setView('${v}')`); await wait(110) } }],
  ['reset spam', async () => { for (let i = 0; i < 5; i++) { await S('__store.getState().selectFloor(6)'); await wait(60); await S('__store.getState().reset()'); await wait(60) } }],
  ['drag while tour', async () => { await S('__store.getState().setTour(true)'); await wait(800); await page.mouse.move(700, 450); await page.mouse.down(); await page.mouse.move(900, 420, { steps: 8 }); await page.mouse.up() }],
]
for (const [name, fn] of seqs) { await S(`window.__step = ${JSON.stringify(name)}`); await fn() }
await S(`window.__step = 'settle'`)
// settle into a known state and verify it
await S("__store.getState().reset(); __store.getState().setTod('night'); __store.getState().selectFloor(3)")
await wait(4500)
const state = await page.evaluate(() => {
  const s = __store.getState(), r = __registry, c = __cam.position
  const floors = r.floorGroups.map((g, i) => (g ? (g.visible ? 'v' : '-') : '?')).join('')
  const offs = r.floorOffsets.map((o) => o.toFixed(1)).join(',')
  return { mode: s.mode, floor: s.floor, explode: s.explode, section: s.section, tour: s.tour, floors, offs, cam: [c.x, c.y, c.z].map((v) => +v.toFixed(1)), camOk: [c.x, c.y, c.z].every(Number.isFinite), quality: s.quality }
})
// shadow renders at rest should be zero
await page.evaluate(() => { const sm = __gl.shadowMap; const r = sm.render.bind(sm); window.__sc = 0; sm.render = (...a) => { if (sm.needsUpdate) window.__sc++; return r(...a) } })
await wait(1500)
const shadowAtRest = await page.evaluate(() => window.__sc)
const hitches = await page.evaluate(() => window.__hitch)
const expectFloors = 'vvvv------' // floors 0..3 visible, 4..9 dissolved away above level 3
console.log(JSON.stringify({ ...state, floorsOk: state.floors === expectFloors, shadowAtRest, hitches, errors: errs }, null, 1))
await browser.close()
