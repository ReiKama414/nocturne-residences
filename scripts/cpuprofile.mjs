// CPU self-time by function during load: node scripts/cpuprofile.mjs [url]
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:5184/?qa'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] })
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } })
const page = await ctx.newPage()
const cold = process.argv.includes('--cold')
if (!cold) { await page.goto(url); await page.waitForFunction(() => window.__store?.getState().phase === 'ready', null, { timeout: 120000 }) } // warm cache
const cdp = await ctx.newCDPSession(page)
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
await cdp.send('Profiler.start')
if (cold) await page.goto(url); else await page.reload()
await page.waitForFunction(() => window.__store?.getState().phase === 'intro', null, { timeout: 120000 })
const { profile } = await cdp.send('Profiler.stop')
const byId = new Map(profile.nodes.map((n) => [n.id, n]))
const self = new Map()
const dt = profile.timeDeltas; let total = 0
profile.samples.forEach((id, i) => { const n = byId.get(id); const f = n.callFrame; const key = `${f.functionName || '(anon)'} ${(f.url.split('/').pop() || '').split('?')[0]}:${f.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + (dt[i] || 0) / 1000); total += (dt[i] || 0) / 1000 })
const byFile = new Map()
for (const [k, v] of self) { const file = k.split(' ')[1].split(':')[0] || '(native)'; byFile.set(file, (byFile.get(file) || 0) + v) }
console.log('total ms', Math.round(total))
console.log('--- by file'); [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => console.log(Math.round(v).toString().padStart(6), k))
console.log('--- by function'); [...self].sort((a, b) => b[1] - a[1]).slice(0, 28).forEach(([k, v]) => console.log(Math.round(v).toString().padStart(6), k))
// call stacks of the heaviest functions
const parent = new Map(); profile.nodes.forEach((n) => (n.children || []).forEach((c) => parent.set(c, n.id)))
const name = (n) => `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`
const stacks = new Map()
profile.samples.forEach((id, i) => { const n = byId.get(id); const chain = []; let cur = id; for (let d = 0; d < 9 && cur; d++) { chain.push(name(byId.get(cur))); cur = parent.get(cur) } const k = chain.join(' < '); stacks.set(k, (stacks.get(k) || 0) + (dt[i] || 0) / 1000) })
console.log('--- hottest stacks'); [...stacks].sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([k, v]) => console.log(Math.round(v).toString().padStart(6), k))
await browser.close()
