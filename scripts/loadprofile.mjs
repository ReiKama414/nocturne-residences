// Load timeline probe: node scripts/loadprofile.mjs [url] [runs]
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:5183/?qa'
const runs = +(process.argv[3] || 2)
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
for (let r = 0; r < runs; r++) {
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
  await page.addInitScript(() => {
    const t = (window.__t = { progress: [] })
    window.addEventListener('nocturne:progress', (e) => t.progress.push([Math.round(performance.now()), e.detail]))
    // long tasks block input and animation; sum them
    t.long = 0; t.longMax = 0; t.introLong = 0
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { t.long += e.duration; t.longMax = Math.max(t.longMax, e.duration); if (t.intro && !t.ready && e.startTime >= t.intro) t.introLong += e.duration })).observe({ type: 'longtask', buffered: true }) } catch {}
    const poll = setInterval(() => {
      const s = window.__store?.getState()
      if (!s) return
      if (s.phase === 'intro' && !t.intro) t.intro = Math.round(performance.now())
      if (s.phase === 'ready' && !t.ready) { t.ready = Math.round(performance.now()); clearInterval(poll) }
    }, 16)
  })
  await page.goto(url)
  await page.waitForFunction(() => window.__t?.ready, null, { timeout: 120000 })
  const t = await page.evaluate(() => window.__t)
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) } })
  console.log(JSON.stringify({ run: r, ...nav, firstProgress: t.progress[0]?.[0], lastProgress: t.progress.at(-1)?.[0], intro: t.intro, ready: t.ready, longTaskMs: Math.round(t.long), longestTaskMs: Math.round(t.longMax), introLongTaskMs: Math.round(t.introLong) }))
  await page.close()
}
await browser.close()
