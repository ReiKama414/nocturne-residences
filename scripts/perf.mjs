// Frame-time probe per state: node scripts/perf.mjs [url]
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:5183/'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
await page.goto(url + (url.includes('?') ? '&' : '?') + 'qa')
await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 120000 })
const fps = (ms) => page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < ms ? requestAnimationFrame(f) : res(Math.round((n * 1000) / (performance.now() - t0))) }; requestAnimationFrame(f) }), ms)
const step = async (label, fn) => { await page.evaluate(fn); const a = await fps(1000); const b = await fps(1000); const c = await fps(2000); console.log(label.padEnd(14), a, b, c) }
await step('overview', 'void 0')
await step('level5', '__store.getState().selectFloor(5)')
await step('level5-idle', 'void 0')
await step('level2', '__store.getState().selectFloor(2)')
await step('unit', "__store.getState().selectUnit('05B')")
await step('reset', '__store.getState().reset()')
await step('explode', '__store.getState().toggleExplode()')
await step('section', '__store.getState().toggleSection()')
await browser.close()
