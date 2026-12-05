// Interaction checks not covered by capture.mjs: node scripts/interactions.mjs <url-with-?qa> <outDir>
import { chromium } from 'playwright'
import path from 'node:path'
const url = process.argv[2] || 'http://localhost:4183/?qa'
const out = process.argv[3] || 'research/rounds/final'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
const errs = []
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
page.on('pageerror', (e) => errs.push(e.message))
await page.goto(url)
await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 120000 })
const wait = (ms) => page.waitForTimeout(ms)
const st = (expr) => page.evaluate(`(() => { const s = window.__store.getState(); return ${expr} })()`)
const res = {}
// 1. drag orbit: azimuth changes
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') })
await wait(1500)
const before = await page.screenshot()
await page.mouse.move(700, 450); await page.mouse.down(); await page.mouse.move(420, 470, { steps: 20 }); await page.mouse.up()
await wait(1500)
const after = await page.screenshot()
res.dragOrbitChangedFrame = !before.equals(after)
await shot('23-after-drag')
// 2. zoom buttons
await page.getByRole('button', { name: 'Zoom in' }).click(); await wait(400)
res.zoomTick = await st('s.zoomTick.n')
// 3. reset
await page.getByRole('button', { name: /重置/ }).first().click(); await wait(2500)
res.afterReset = await st('[s.mode, s.view, s.explode, s.section].join(",")')
// 4. auto tour
await page.getByRole('button', { name: /導覽/ }).first().click(); await wait(3500)
res.tourOn = await st('s.tour')
await shot('24-tour')
await page.mouse.move(800, 400); await page.mouse.down(); await page.mouse.move(820, 400, { steps: 3 }); await page.mouse.up()
await wait(300)
res.tourStoppedByDrag = !(await st('s.tour'))
// 5. floor selector click + pin click
await page.locator('.floor-row').filter({ hasText: '05' }).first().click(); await wait(2500)
res.floorFromSelector = await st('s.floor')
await page.locator('button.pin').filter({ hasText: '05A' }).click(); await wait(2500)
res.unitFromPin = await st('s.unit')
await shot('25-pin-click')
// 6. favourite from unit panel (persists to localStorage)
await page.locator('.unit-actions button[aria-label="收藏"]').click(); await wait(200)
res.favorites = await st('s.favorites.join(",")')
res.favPersisted = await page.evaluate(() => localStorage.getItem('nocturne:fav'))
// 7. walk-through + Esc back
await page.locator('.walk-btn').click(); await wait(2500)
res.interiorMode = await st('s.mode')
await page.keyboard.press('Escape'); await wait(2000)
res.afterEsc1 = await st('s.mode')
await page.keyboard.press('Escape'); await wait(1500)
res.afterEsc2 = await st('s.mode')
// 8. booking submit (validation, then success)
await page.evaluate(() => window.__store.getState().openBooking(['05A'])); await wait(600)
await page.locator('form button[type="submit"]').click(); await wait(300)
res.validationErrors = await page.locator('.field.err').count()
await page.fill('#bk-name', 'QA Tester'); await page.fill('#bk-phone', '0912345678'); await page.fill('#bk-email', 'qa@example.test')
const d = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)
await page.fill('#bk-date', d)
await page.locator('form button[type="submit"]').click(); await wait(800)
res.bookingSuccessShown = (await page.locator('.modal .success').count()) === 1
await shot('26-booking-sent')
res.consoleErrors = errs
console.log(JSON.stringify(res, null, 2))
await browser.close()
