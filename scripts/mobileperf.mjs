// Mobile approximation: phone viewport + touch + DPR 3 + CPU throttling (default 4x).
// node scripts/mobileperf.mjs [url] [cpuRate]
// The GPU cannot be throttled here, so frame rates are an upper bound for real phones.
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:4183/?qa'
const rate = +(process.argv[3] || 4)
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' })
const page = await ctx.newPage()
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate })
await page.addInitScript(() => {
  const t = (window.__t = { long: 0, longMax: 0, introLong: 0 })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { t.long += e.duration; t.longMax = Math.max(t.longMax, e.duration); if (t.intro && !t.ready && e.startTime >= t.intro) t.introLong += e.duration })).observe({ type: 'longtask', buffered: true })
  const poll = setInterval(() => { const s = window.__store?.getState(); if (!s) return; if (s.phase === 'intro' && !t.intro) t.intro = Math.round(performance.now()); if (s.phase === 'ready' && !t.ready) { t.ready = Math.round(performance.now()); clearInterval(poll) } }, 16)
  // first contentful paint of the loading screen
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') t.fcp = Math.round(e.startTime) })).observe({ type: 'paint', buffered: true })
})
await page.goto(url)
await page.waitForFunction(() => window.__t?.ready, null, { timeout: 180000 })
const t = await page.evaluate(() => window.__t)
console.log(JSON.stringify({ cpu: rate + 'x', fcp: t.fcp, intro: t.intro, ready: t.ready, longTaskMs: Math.round(t.long), longestTaskMs: Math.round(t.longMax), introLongTaskMs: Math.round(t.introLong) }))
const fps = (ms) => page.evaluate((ms) => new Promise((res) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; n++; now - t0 < ms ? requestAnimationFrame(f) : res(`${Math.round((n * 1000) / (now - t0))} fps (worst ${Math.round(worst)} ms)`) }; requestAnimationFrame(f) }), ms)
for (const [label, fn] of [['overview', 'void 0'], ['level5', '__store.getState().selectFloor(5)'], ['unit', "__store.getState().selectUnit('05B')"], ['interior', '__store.getState().enterInterior()'], ['explode', '__store.getState().reset(); __store.getState().toggleExplode()']]) {
  await page.evaluate(fn); await page.waitForTimeout(2500)
  console.log(label.padEnd(10), await fps(3000), await page.evaluate(() => 'quality ' + __store.getState().quality + ', dpr ' + __gl.getPixelRatio().toFixed(2)))
}
console.log('errors', errs.length, errs.slice(0, 3))
await browser.close()
