import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/vfx')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto(base, { waitUntil: 'networkidle' })

const result = await page.evaluate(async () => {
  const mod = await import('/src/components/vfx/VfxLayer.tsx')
  const vfx = await import('/src/types/vfx.ts')
  const kinds = vfx.VFX_KINDS.filter((k) => k !== 'cast' && k !== 'impact')
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1220;display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:8px;overflow:auto'
  document.body.appendChild(host)
  const painted = {}
  for (const kind of kinds) {
    const cell = document.createElement('div')
    cell.style.cssText = 'position:relative;height:270px;border:1px solid #1e293b;border-radius:10px;overflow:hidden;background:linear-gradient(#132033,#0a1120)'
    const label = document.createElement('span')
    label.textContent = kind
    label.style.cssText = 'position:absolute;left:8px;top:6px;z-index:2;color:#93c5fd;font:700 12px system-ui'
    const canvas = document.createElement('canvas')
    canvas.width = 580
    canvas.height = 260
    canvas.style.cssText = 'width:100%;height:100%'
    cell.append(canvas, label)
    host.appendChild(cell)
    const ctx = canvas.getContext('2d')
    const event = vfx.makeVfxEvent(kind, kind === 'weatherShift' ? 'arena' : kind === 'catch' ? 'foe' : 'player', 11, { type: 'Dragon' })
    mod.drawEvent(ctx, event, 0.45, 580, 260)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 8) count += 1
    painted[kind] = count
  }
  return { kinds, painted }
})

await page.waitForTimeout(200)
await page.screenshot({ path: resolve(out, 'gallery.png'), fullPage: false })

console.log(JSON.stringify({ ...result, errors }, null, 2))
await browser.close()
