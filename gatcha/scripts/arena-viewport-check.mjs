import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/arena-viewport')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '1366x768', width: 1366, height: 768 },
]

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const results = []

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.battle-stage', { timeout: 15000 })
  await page.waitForTimeout(900)

  const metrics = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return {
        x: Math.round(r.x), y: Math.round(r.y),
        w: Math.round(r.width), h: Math.round(r.height),
        right: Math.round(r.right), bottom: Math.round(r.bottom),
      }
    }
    const stage = document.querySelector('.battle-stage')
    const cards = document.querySelector('.move-cards')
    const overflowers = []
    for (const el of document.querySelectorAll('.battle-layout *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const overX = Math.round(r.right - window.innerWidth)
      const overY = Math.round(r.bottom - window.innerHeight)
      if (overX > 1 || overY > 1) {
        overflowers.push({
          cls: String(el.className).slice(0, 46),
          overX, overY,
        })
      }
    }
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      doc: {
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
        overX: document.documentElement.scrollWidth - window.innerWidth,
        overY: document.documentElement.scrollHeight - window.innerHeight,
      },
      field: rect('.battle-field'),
      stage: rect('.battle-stage'),
      stageScroll: stage ? { sw: stage.scrollWidth, cw: stage.clientWidth, sh: stage.scrollHeight, ch: stage.clientHeight } : null,
      moveDeck: rect('.move-deck'),
      moveCards: cards ? {
        cw: cards.clientWidth, sw: cards.scrollWidth,
        scrollable: cards.scrollWidth - cards.clientWidth,
        rows: new Set([...cards.querySelectorAll('.move-card')].map(c => Math.round(c.getBoundingClientRect().top))).size,
      } : null,
      playerArt: rect('.player-art'),
      foeArt: rect('.foe-art'),
      presence: rect('.presence-layer'),
      overflowCount: overflowers.length,
      overflowSample: overflowers.slice(0, 6),
    }
  })

  await page.screenshot({ path: resolve(out, `arena-${vp.name}.png`) })
  results.push({ name: vp.name, ...metrics, errors })
  await page.close()
}

await browser.close()
console.log(JSON.stringify(results, null, 2))
