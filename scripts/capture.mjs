// Visual QA harness: drives the live site through every state and captures screenshots + console + fps.
// usage: node scripts/capture.mjs <outDir> [url] [--only=a,b] [--mobile]
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] || 'research/rounds/tmp'
const url = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'http://localhost:5183/') + ''
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean)
const mobileOnly = process.argv.includes('--mobile')
fs.mkdirSync(out, { recursive: true })

const S = (fn) => `(${fn.toString()})(window.__store.getState())`
const desktop = [
  ['01-hero-night', (s) => s.reset(), 2600],
  ['02-hover-floor', (s) => s.setHoverFloor(5), 900],
  ['03-level-05', (s) => { s.setHoverFloor(null); s.selectFloor(5) }, 3200],
  ['04-unit-05B', (s) => s.selectUnit('05B'), 2800],
  ['05-unit-05A-top', (s) => { s.selectUnit('05A'); s.setView('top') }, 2800],
  ['06-interior-living', (s) => { s.selectUnit('05A'); setTimeout(() => window.__store.getState().enterInterior('living'), 1600) }, 4400],
  ['07-interior-master', (s) => s.setRoom('master'), 2600],
  ['08-section', (s) => { s.reset(); setTimeout(() => window.__store.getState().toggleSection(), 50) }, 3400],
  ['09-explode', (s) => { s.reset(); setTimeout(() => window.__store.getState().toggleExplode(), 50) }, 3400],
  ['10-top', (s) => { s.reset(); setTimeout(() => window.__store.getState().setView('top'), 50) }, 3000],
  ['11-iso', (s) => s.setView('iso'), 2600],
  ['12-dusk', (s) => { s.reset(); s.setTod('dusk') }, 3600],
  ['13-day', (s) => s.setTod('day'), 3600],
  ['14-day-level', (s) => s.selectFloor(3), 3200],
  ['15-roof', (s) => { s.setTod('night'); s.selectFloor(9) }, 3600],
  ['16-lobby', (s) => s.selectFloor(0), 3000],
  ['17-penthouse', (s) => s.selectUnit('08A'), 3000],
  ['18-compare', (s) => { ['05A', '05D', '03A'].forEach((id) => !s.compare.includes(id) && s.toggleCompare(id)); window.__store.getState().setCompareOpen(true) }, 1200],
  ['19-booking', (s) => { s.setCompareOpen(false); s.openBooking(['05A']) }, 1000],
  ['20-close-up', (s) => { s.closeBooking(); s.reset() }, 2600],
]

const run = async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-swiftshader'] })
  const logs = []
  const shoot = async (page, name) => page.screenshot({ path: path.join(out, name + '.png') })
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const ready = async (page) => {
    await page.waitForFunction(() => window.__store && window.__store.getState().phase === 'ready', null, { timeout: 120000 })
    await wait(800)
  }
  const fps = async (page, ms = 3000) =>
    page.evaluate(
      (ms) =>
        new Promise((res) => {
          let n = 0
          const t0 = performance.now()
          const f = () => {
            n++
            if (performance.now() - t0 < ms) requestAnimationFrame(f)
            else res(Math.round((n * 1000) / (performance.now() - t0)))
          }
          requestAnimationFrame(f)
        }),
      ms,
    )
  const report = { url, shots: [], fps: {}, errors: [] }

  if (!mobileOnly) {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`))
    page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message))
    const t0 = Date.now()
    await page.goto(url)
    await page.waitForTimeout(1500)
    await shoot(page, '00-loader')
    await ready(page)
    report.loadMs = Date.now() - t0
    report.gpu = await page.evaluate(() => {
      const c = document.querySelector('canvas')
      const gl = c.getContext('webgl2')
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
    })
    report.fps.overview = await fps(page)
    for (const [name, fn, ms] of desktop) {
      if (only.length && !only.some((o) => name.includes(o))) continue
      await page.evaluate(S(fn))
      await wait(ms)
      await shoot(page, name)
      report.shots.push(name)
      if (name === '03-level-05') report.fps.level = await fps(page, 2000)
      if (name === '06-interior-living') report.fps.interior = await fps(page, 2000)
    }
    // real pointer interaction: hover + click a floor in the canvas
    if (!only.length || only.includes('pointer')) {
      await page.evaluate(S((s) => s.reset()))
      await wait(2600)
      await page.mouse.move(1010, 470)
      await wait(700)
      await shoot(page, '21-pointer-hover')
      report.hoverFloor = await page.evaluate(() => window.__store.getState().hoverFloor)
      await page.mouse.click(1010, 470)
      await wait(3000)
      await shoot(page, '22-pointer-click')
      report.clickedFloor = await page.evaluate(() => window.__store.getState().floor)
    }
    await ctx.close()
  }

  // mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const mp = await m.newPage()
  mp.on('console', (x) => x.type() === 'error' && logs.push(`[mobile ${x.type()}] ${x.text()}`))
  mp.on('pageerror', (e) => logs.push('[mobile pageerror] ' + e.message))
  await mp.goto(url)
  await ready(mp)
  await wait(1500)
  await shoot(mp, 'm1-overview')
  report.fps.mobile = await fps(mp, 2000)
  await mp.evaluate(S((s) => s.selectFloor(5)))
  await wait(3000)
  await shoot(mp, 'm2-level')
  await mp.evaluate(S((s) => s.selectUnit('05A')))
  await wait(3000)
  await shoot(mp, 'm3-unit')
  await mp.evaluate(S((s) => s.enterInterior('living')))
  await wait(3500)
  await shoot(mp, 'm4-interior')
  await m.close()

  report.errors = logs
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ...report, errors: logs.slice(0, 30) }, null, 2))
  await browser.close()
}
run().catch((e) => {
  console.error(e)
  process.exit(1)
})
