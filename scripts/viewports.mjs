// Layout QA across viewports and live resizing: node scripts/viewports.mjs [url] [outDir]
// For each viewport: screenshots of overview and level, overlap check between the main UI regions,
// elements pushed off-screen, horizontal overflow, and the canvas matching the viewport.
import { chromium } from 'playwright'
import fs from 'node:fs'
const url = process.argv[2] || 'http://localhost:4183/?qa'
const out = process.argv[3] || 'research/rounds/qa'
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const VIEWS = [
  ['tablet-portrait', { width: 768, height: 1024, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['tablet-landscape', { width: 1024, height: 768, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['laptop-1280', { width: 1280, height: 720 }],
  ['desktop-1440p', { width: 2560, height: 1440 }],
  ['phone-small', { width: 360, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['phone-landscape', { width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
]
const audit = () => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 }
  const W = innerWidth, H = innerHeight
  const issues = []
  // interactive controls must be on-screen and not covered by another element at their centre
  const ctrls = [...document.querySelectorAll('button, a, [role=button], input, select, textarea')].filter(vis)
  let covered = 0, off = 0
  for (const el of ctrls) {
    const r = el.getBoundingClientRect()
    if (r.right < 1 || r.bottom < 1 || r.left > W - 1 || r.top > H - 1) continue // fully off-screen: likely in a scroller
    const inScroller = (() => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/(auto|scroll)/.test(o.overflowX + o.overflowY)) return true } return false })()
    if (!inScroller && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) { off++; issues.push('partly off-screen: ' + (el.textContent || el.getAttribute('aria-label') || el.className).trim().slice(0, 30)) }
    const cx = Math.min(W - 1, Math.max(0, (r.left + r.right) / 2)), cy = Math.min(H - 1, Math.max(0, (r.top + r.bottom) / 2))
    const top = document.elementFromPoint(cx, cy)
    if (top && top !== el && !el.contains(top) && !top.contains(el) && !inScroller) { covered++; issues.push('covered: ' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + ' by ' + (top.className || top.tagName).toString().slice(0, 30)) }
  }
  const canvas = document.querySelector('canvas')
  const cr = canvas?.getBoundingClientRect()
  return { controls: ctrls.length, covered, off, hOverflow: document.documentElement.scrollWidth > W + 1, canvas: cr ? `${Math.round(cr.width)}x${Math.round(cr.height)}` : 'none', vp: `${W}x${H}`, issues: [...new Set(issues)].slice(0, 8) }
})
let page
const results = {}
for (const [name, opts] of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: opts.width, height: opts.height }, ...opts })
  page = await ctx.newPage()
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await page.goto(url)
  await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 180000 })
  await page.waitForTimeout(1200)
  const a = await audit(); await page.screenshot({ path: `${out}/vp-${name}-overview.png` })
  await page.evaluate(() => __store.getState().selectFloor(5)); await page.waitForTimeout(2600)
  const b = await audit(); await page.screenshot({ path: `${out}/vp-${name}-level.png` })
  await page.evaluate(() => __store.getState().selectUnit('05A')); await page.waitForTimeout(2600)
  const c = await audit(); await page.screenshot({ path: `${out}/vp-${name}-unit.png` })
  results[name] = { overview: a, level: b, unit: c, errors: errs }
  console.log(name, JSON.stringify({ o: [a.covered, a.off, a.hOverflow, a.canvas], l: [b.covered, b.off, b.hOverflow], u: [c.covered, c.off, c.hOverflow], errs: errs.length }), [...a.issues, ...b.issues, ...c.issues].slice(0, 6).join(' | '))
  await ctx.close()
}
// live resize: desktop -> phone -> desktop, the canvas and camera must follow
{
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } })
  page = await ctx.newPage()
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await page.goto(url)
  await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 180000 })
  const seq = [[390, 844], [1024, 768], [1600, 900]]
  const r = []
  for (const [w, h] of seq) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(1500)
    const s = await page.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { css: `${Math.round(r.width)}x${Math.round(r.height)}`, aspect: (__cam.aspect).toFixed(3), want: (innerWidth / innerHeight).toFixed(3), fov: __cam.fov } })
    r.push({ w, h, ...s }); await page.screenshot({ path: `${out}/resize-${w}x${h}.png` })
  }
  results.resize = { steps: r, errors: errs }
  console.log('resize', JSON.stringify(r), 'errors', errs.length)
  await ctx.close()
}
fs.writeFileSync(`${out}/viewports.json`, JSON.stringify(results, null, 1))
await browser.close()
